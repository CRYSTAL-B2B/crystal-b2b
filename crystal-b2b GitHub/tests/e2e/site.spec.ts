import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const viewports = [
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
] as const;

test("основная страница загружается без runtime-ошибок", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Маркетинг – это управляемая инвестиция в рост прибыли");
  await expect(page.locator(".scroll-scene[data-motion-ready='true']")).toHaveCount(2);
  await expect(page.getByRole("heading", { name: "Давайте определим курс." })).toBeVisible();
  expect(errors).toEqual([]);
});

test("верхняя навигация использует имя, системный grotesk и обычные дефисы", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const header = page.locator(".site-header");
  await expect(page.getByRole("link", { name: /Даниил Чекулаев - в начало страницы/ })).toBeVisible();
  await expect(header).toHaveAttribute("data-scrolled", "false");

  const desktopNavSize = await page.locator(".desktop-nav").evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).fontSize),
  );
  expect(desktopNavSize).toBeGreaterThanOrEqual(15);

  // Проверяем цвет всех подписей, а не их количество: полей в форме
  // прибавляется, и жёсткий список ломался бы от каждого нового.
  const formLabelColors = await page.locator(".contact-form .form-field:not(.honeypot) label").evaluateAll(
    (labels) => labels.map((label) => getComputedStyle(label).color),
  );
  expect(formLabelColors.length).toBeGreaterThanOrEqual(3);
  expect([...new Set(formLabelColors)]).toEqual(["rgb(255, 255, 255)"]);

  const visibleText = await page.locator("body").innerText();
  expect(visibleText.replace("Маркетинг — это", "Маркетинг это")).not.toMatch(/[\u2014\u2192]/);
  expect(await page.title()).not.toMatch(/\u2014/);

  await page.evaluate(() => window.scrollTo({ top: 64, behavior: "instant" }));
  await expect(header).toHaveAttribute("data-scrolled", "true");
});

test("на desktop колёсико прокручивает страницу плавно с инерцией", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("data-smooth-scroll", "inertial");

  await page.mouse.wheel(0, 800);
  await page.waitForTimeout(50);
  const earlyPosition = await page.evaluate(() => window.scrollY);
  await page.waitForTimeout(250);
  const settledPosition = await page.evaluate(() => window.scrollY);

  expect(earlyPosition).toBeGreaterThan(0);
  expect(settledPosition).toBeGreaterThan(earlyPosition);
});

test("инерция колеса доходит до цели, останавливается и не спорит с полосой прокрутки", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  // До подгонки первого экрана его высота ещё меняется, и цель сдвигается.
  await expect(page.locator(".hero")).toHaveAttribute("data-fitted", "true");
  await page.mouse.move(600, 500);
  const scrollY = () => page.evaluate(() => Math.round(window.scrollY));

  await page.mouse.wheel(0, 800);
  await expect.poll(scrollY).toBe(800);

  // Перенос ползунка: посреди инерции страницу двигает не колесо.
  await page.mouse.wheel(0, 1200);
  await page.waitForTimeout(60);
  await page.evaluate(() => window.scrollTo({ top: 3000, behavior: "instant" }));
  await page.waitForTimeout(700);
  expect(await scrollY()).toBe(3000);

  // Оба края достижимы полностью.
  const bottom = await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
  await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), bottom - 500);
  await page.waitForTimeout(100);
  await page.mouse.wheel(0, 5000);
  await expect.poll(scrollY).toBe(bottom);
  await page.evaluate(() => window.scrollTo({ top: 500, behavior: "instant" }));
  await page.waitForTimeout(100);
  await page.mouse.wheel(0, -5000);
  await expect.poll(scrollY).toBe(0);
});

test("на телефоне переход из меню не прячет подпись раздела под шапку", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  for (const id of ["results", "offer", "cases", "experience"]) {
    await page.getByRole("button", { name: "Меню" }).click();
    await page.locator(`#mobile-menu a[href="/#${id}"]`).click();
    await expect.poll(() => page.evaluate((name) => {
      const label = document.querySelector(`#${name} .section-label`)!.getBoundingClientRect();
      const header = document.querySelector(".site-header")!.getBoundingClientRect();
      return label.top - header.bottom >= 8 && label.top < 200;
    }, id)).toBe(true);
  }
});

test("инерционная прокрутка не включается на mobile", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator("html")).not.toHaveAttribute("data-smooth-scroll");
});

test("desktop Hero сдвинут вправо без рассинхронизации poster и video", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const heroOffset = await page.locator(".hero-media").evaluate((element) =>
    getComputedStyle(element).getPropertyValue("--hero-media-offset-x").trim(),
  );
  expect(heroOffset).toBe("8px");
});

test("выбранные animation overlays отключены", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.locator(".flow-visual")).toHaveCSS("display", "none");
  await expect(page.locator(".system-processes-map")).toHaveCSS("display", "none");
});

test("утверждённые ролики усиливают desktop-сцены", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const heroVideo = page.locator("video.hero-video");
  await expect(heroVideo).toHaveAttribute("src", "/media/video/01-hero.mp4");
  await expect(heroVideo).toHaveAttribute("data-ready", "true");

  for (const [scene, video, source] of [
    [".flow-scene", ".flow-video", "/media/video/03-control-flow.mp4"],
  ] as const) {
    await page.locator(scene).scrollIntoViewIfNeeded();
    await expect(page.locator(video)).toHaveAttribute("src", source);
    await expect(page.locator(video)).toHaveAttribute("data-ready", "true");
  }
});

test("на mobile утверждённые ролики работают по тому же принципу", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "networkidle" });

  const heroVideo = page.locator("video.hero-video");
  await expect(heroVideo).toHaveAttribute("src", "/media/video/01-hero.mp4");
  await expect(heroVideo).toHaveAttribute("data-ready", "true");

  for (const [scene, video, source] of [
    [".flow-scene", ".flow-video", "/media/video/03-control-flow.mp4"],
  ] as const) {
    await page.locator(scene).scrollIntoViewIfNeeded();
    await expect(page.locator(video)).toHaveAttribute("src", source);
    await expect(page.locator(video)).toHaveAttribute("data-ready", "true");
  }

  await context.close();
});

test("Control the Flow: видео и строки стоят, слова загораются и гаснут обратно", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  // Высоту сцены задаёт скрипт движения. Прокрутка до его готовности попадала
  // в начало сцены, и состояние не наступало - тест падал через раз.
  await expect(page.locator(".scroll-scene[data-motion-ready='true']")).toHaveCount(2);

  const seek = async (progress: number) => {
    await page.locator(".flow-scene").evaluate((element, value) => {
      const top = element.getBoundingClientRect().top + window.scrollY;
      const distance = Math.max(element.clientHeight - window.innerHeight, 0);
      window.scrollTo({ top: top + distance * Number(value), behavior: "instant" });
    }, progress);
    await page.waitForTimeout(300);
  };

  await seek(0.12);
  await expect(page.locator(".flow-video-media")).toHaveCSS("transform", "none");
  const lastWord = page.locator(".flow-thesis .lit-word").last();
  const dimmed = await lastWord.evaluate((element) => getComputedStyle(element).color);
  const top = await page.locator(".flow-thesis").boundingBox();

  await seek(1);
  await expect(page.locator(".flow-video-media")).toHaveCSS("transform", "none");
  await expect(lastWord).toHaveCSS("color", "rgb(241, 182, 93)");
  // Загорается цвет, а не положение: строки обязаны стоять на месте.
  expect((await page.locator(".flow-thesis").boundingBox())!.y).toBeCloseTo(top!.y, 0);

  // Обратная прокрутка гасит слова снова.
  await seek(0.12);
  await expect.poll(() => lastWord.evaluate((element) => getComputedStyle(element).color)).toBe(dimmed);
  expect(dimmed).not.toBe("rgb(241, 182, 93)");
});

test("все пользовательские подписи в абзацах переведены на русский", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  const paragraphText = (await page.locator("p").allInnerTexts()).join("\n");
  expect(paragraphText).toContain("Не обязательно закупать больше трафика.");
  expect(paragraphText).not.toMatch(/Control the Flow|Economic thesis|Scroll to explore|SIX LAYERS|STABLE SIGNAL|GROWTH/i);
});

for (const viewport of viewports) {
  test(`${viewport.width}×${viewport.height}: нет горизонтального переполнения`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/", { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() =>
      document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test("визуал System - Processes остаётся закреплённым при прокрутке списка", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const sticky = page.locator(".system-processes-sticky");
  await expect(page.locator(".system-processes-item")).toHaveCount(8);
  await expect(sticky).toHaveCSS("position", "sticky");

  // Доли пути, а не пиксели: длина списка меняется вместе с плотностью вёрстки.
  const sampleAt = async (share: number) => {
    await page.locator(".system-processes-list").evaluate((list, value) => {
      const visual = document.querySelector<HTMLElement>(".system-processes-sticky")!;
      const listTop = list.getBoundingClientRect().top + window.scrollY;
      const travel = list.clientHeight - visual.offsetHeight;
      window.scrollTo({ top: listTop - parseFloat(getComputedStyle(visual).top) + travel * Number(value), behavior: "instant" });
    }, share);
    await page.waitForTimeout(250);
    return sticky.evaluate((element) => element.getBoundingClientRect().top);
  };

  const first = await sampleAt(0.05);
  const second = await sampleAt(0.95);
  expect(Math.abs(first - second)).toBeLessThan(2);
});

test("System - Processes переводит систему в связанные процессы по мере прокрутки", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  const section = page.locator(".process-scene");
  await expect(section.locator(".system-processes-map path")).toHaveCount(8);
  await expect(section.locator(".system-processes-node")).toHaveCount(8);

  await page.locator(".system-processes-item").last().evaluate((element) => {
    element.scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.waitForTimeout(350);
  await expect(section).toHaveAttribute("data-system-state", "connected");
  await expect(section.locator(".system-processes-map path[data-complete='true']")).toHaveCount(8);
});

test("Flow и Lighthouse меняют видимое состояние", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });
  // Высоту сцены задаёт скрипт движения. Прокрутка до его готовности попадала
  // в начало сцены, и состояние не наступало - тест падал через раз.
  await expect(page.locator(".scroll-scene[data-motion-ready='true']")).toHaveCount(2);

  const seek = async (selector: string, progress: number) => {
    await page.locator(selector).evaluate((element, value) => {
      const top = element.getBoundingClientRect().top + window.scrollY;
      const distance = Math.max(element.clientHeight - window.innerHeight, 0);
      window.scrollTo({ top: top + distance * Number(value), behavior: "instant" });
    }, progress);
    await page.waitForTimeout(500);
  };

  await seek(".flow-scene", 0.3);
  await expect(page.locator(".flow-scene")).toHaveAttribute("data-flow-state", "output");
  await expect(page.locator(".flow-route")).toHaveCount(4);

  await seek(".lighthouse-scene", 0.62);
  await expect(page.locator(".lighthouse-scene")).toHaveAttribute("data-lighthouse-state", "course");
  await expect(page.locator(".beacon-course-line")).toHaveCount(1);
});

test("reduced motion показывает полное статическое состояние", async ({ browser }) => {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
  });
  const page = await context.newPage();
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.locator(".scroll-scene[data-motion-ready='true']")).toHaveCount(0);
  // Без движения весь тезис горит сразу, а экран продукта стоит ровно.
  await expect(page.locator(".flow-thesis .lit-word").last()).toHaveCSS("color", "rgb(241, 182, 93)");
  await expect(page.locator(".product-frame")).toHaveCSS("transform", "none");
  await expect(page.locator(".beacon-static-summary")).toBeVisible();
  await expect(page.locator("video[src]")).toHaveCount(0);
  await context.close();
});

test("переход с /faq по ссылке навигации приводит к нужной секции главной", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "networkidle" });
  await page.getByRole("link", { name: "Кейсы" }).click();
  await expect(page).toHaveURL(/\/#cases$/);
  await expect(page.locator("#cases")).toBeInViewport();
});

test("мобильное меню закрывается по Escape с возвратом фокуса", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });
  const menuButton = page.getByRole("button", { name: "Меню" });
  await menuButton.click();
  await expect(page.getByRole("navigation", { name: "Мобильная навигация" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("navigation", { name: "Мобильная навигация" })).toBeHidden();
  await expect(menuButton).toBeFocused();
});

test("кнопка mobile-меню закреплена у правого края header", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });

  const rightInset = await page.getByRole("button", { name: "Меню" }).evaluate((element) =>
    window.innerWidth - element.getBoundingClientRect().right,
  );
  expect(rightInset).toBeCloseTo(16, 0);
});

test("типографика зафиксирована: переключателя нет, шкала применяется", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });

  // Переключатель шкал убран: это был инструмент дизайнера, а его плавающая
  // панель перекрывала контент в правом нижнем углу.
  await expect(page.locator(".typography-switcher")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute("data-typography");

  // Токены шкалы всё ещё разрешаются - после удаления переопределений
  // базовый :root остаётся единственным источником значений.
  const heroSize = await page.locator(".hero h1").evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).fontSize),
  );
  expect(heroSize).toBeGreaterThan(40);
});

test("форма валидирует поля и честно сообщает об отсутствующем delivery endpoint", async ({ page }) => {
  await page.goto("/#contact", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Обсудить задачу" }).last().click();
  await expect(page.getByText("Проверьте обязательные поля.")).toBeVisible();

  await page.getByLabel(/^Имя/).fill("Анна");
  await page.getByLabel(/^Номер телефона/).fill("+7 999 123-45-67");
  await page.getByLabel("Задача").fill("Нужна CRM-стратегия");
  await expect(page.locator('input[name="cf-turnstile-response"]')).not.toHaveValue("", { timeout: 15_000 });
  await page.getByRole("button", { name: "Обсудить задачу" }).last().click();
  await expect(page.getByText("Канал отправки ещё настраивается. Пожалуйста, попробуйте позже.")).toBeVisible();
  await expect(page.getByLabel(/^Имя/)).toHaveValue("Анна");
});

for (const route of ["/", "/faq"] as const) {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ] as const) {
    test(`${route === "/" ? "главная" : route}, ${viewport.name}: нет серьёзных WCAG-нарушений`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(route, { waitUntil: "networkidle" });

      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      const blockingViolations = results.violations.filter(
        ({ impact }) => impact === "critical" || impact === "serious",
      );

      expect(
        blockingViolations.map(({ id, nodes }) => ({
          id,
          nodes: nodes.map(({ failureSummary, target }) => ({ failureSummary, target })),
        })),
      ).toEqual([]);
    });
  }
}

test("числа результатов читаются как рост, а не как диапазон", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "networkidle" });

  const values = (await page.locator(".metric-value").allInnerTexts()).map((text) => text.replace(/\s+/g, " "));
  expect(values).toEqual(expect.arrayContaining(["с 24 до 1", "с 60 до 200", "с 4 000 до 2 300 ₽"]));
  const pageText = await page.locator("main").innerText();
  expect(pageText).not.toMatch(/60 - 200|24 - 1|4 000 - 2 300/);
});

test("у каждого формата есть цена и своя кнопка с готовой темой заявки", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/", { waitUntil: "networkidle" });

  await expect(page.locator(".offer-price")).toHaveText(["50 000 ₽", "от 150 000 ₽", "от 300 000 ₽"]);
  for (const [cta, task] of [
    ["Заказать аудит", "Нужен аудит системы."],
    ["Обсудить автоматизацию", "Нужна автоматизация процесса."],
    ["Обсудить сервис", "Нужен сервис под ключ."],
  ] as const) {
    await page.getByRole("button", { name: cta }).click();
    await expect(page.locator("#lead-task")).toHaveValue(task);
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).not.toHaveAttribute("data-modal-open", "true");
  }
});

test("в FAQ и в карточке формата одна цена аудита", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "networkidle" });
  await expect(page.locator("main")).toContainText("Аудит системы - 50 000 ₽");
});

test("на телефоне кнопка заявки появляется в шапке после начала прокрутки", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/", { waitUntil: "networkidle" });
  const button = page.locator(".header-contact-compact");
  await expect(button).toBeHidden();

  await page.evaluate(() => window.scrollTo({ top: 900, behavior: "instant" }));
  await expect(button).toBeVisible();
  // Самый узкий экран: имя, кнопка и меню не должны наезжать друг на друга.
  const [mark, cta, menu] = await Promise.all(
    [".site-mark", ".header-contact-compact", ".menu-toggle"].map((selector) => page.locator(selector).boundingBox()),
  );
  const markText = await page.locator(".site-mark > span").evaluate((element) => element.getBoundingClientRect().right);
  expect(markText).toBeLessThanOrEqual(cta!.x);
  expect(mark!.x).toBeGreaterThanOrEqual(0);
  expect(cta!.x + cta!.width).toBeLessThanOrEqual(menu!.x);

  await button.click();
  await expect(page.locator("body")).toHaveAttribute("data-modal-open", "true");
});

test("первый экран не прыгает, когда шрифт приходит поздно", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route(/\.woff2/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 900));
    await route.continue();
  });
  await page.addInitScript(() => {
    const store = window as typeof window & { layoutShift: number };
    store.layoutShift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries() as Array<PerformanceEntry & { value: number; hadRecentInput: boolean }>) {
        if (!entry.hadRecentInput) store.layoutShift += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto("/", { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);

  // Порог «хорошо» у Core Web Vitals - 0,1; до правки здесь было 0,1275.
  expect(await page.evaluate(() => (window as typeof window & { layoutShift: number }).layoutShift)).toBeLessThan(0.05);
});

test("номера разделов идут подряд", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const labels = await page.locator("main .section-label > span").allInnerTexts();
  expect(labels.map(Number)).toEqual(labels.map((_, index) => index + 1));
});

test("продукт и кейсы идут сразу за форматами, вопросы - прямо перед формой", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  const order = await page.locator("main > section").evaluateAll((sections) =>
    sections.map((section) => section.id || section.classList[section.classList.length - 1]),
  );
  const offer = order.indexOf("offer");
  expect(order.slice(offer, offer + 4)).toEqual(["offer", "product", "cases", "flow-scene"]);
  expect(order.slice(-2)).toEqual(["faq", "contact"]);
});

for (const viewport of [
  { width: 1440, height: 900, image: "preview-desktop.webp" },
  { width: 390, height: 844, image: "preview-mobile.webp" },
] as const) {
  test(`экран продукта выпрямляется и открывает живой интерфейс ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/", { waitUntil: "networkidle" });
    const frame = page.locator(".product-frame");
    const seek = async (lift: number) => {
      await page.locator(".product-stage").evaluate((element, value) => {
        window.scrollTo({ top: element.getBoundingClientRect().top + scrollY - innerHeight * Number(value), behavior: "instant" });
      }, lift);
      await page.waitForTimeout(900);
    };
    const tilt = () => frame.evaluate((element) => {
      const matrix = new DOMMatrixReadOnly(getComputedStyle(element).transform);
      return Math.round((Math.atan2(matrix.m23, matrix.m22) * 180) / Math.PI);
    });

    await seek(0.9);
    expect(await tilt()).toBeGreaterThan(15);
    await seek(0.12);
    await expect.poll(tilt).toBe(0);
    await expect(frame.locator("img")).toHaveJSProperty("complete", true);
    expect(await frame.locator("img").evaluate((image: HTMLImageElement) => image.currentSrc)).toContain(viewport.image);
    await seek(0.9);
    expect(await tilt()).toBeGreaterThan(15);

    await expect(page.locator(".product-footer")).toContainText("демонстрационные данные");
    await page.locator("#product").getByRole("button", { name: "Посмотреть интерфейс" }).click();
    await expect(page.locator("iframe.artifact-page")).toHaveAttribute("src", "/demo/bi-dashboard/index.html");
  });
}

test("вопросы на главной совпадают со страницей FAQ и открываются с клавиатуры", async ({ page }) => {
  await page.goto("/faq", { waitUntil: "networkidle" });
  const full = await page.locator(".faq-section .case-title b").allInnerTexts();

  await page.goto("/", { waitUntil: "networkidle" });
  const questions = page.locator("#faq summary");
  await expect(questions).toHaveCount(4);
  for (const question of await questions.allInnerTexts()) expect(full).toContain(question.trim());
  await expect(page.locator('script[type="application/ld+json"]')).toHaveCount(1);

  await questions.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#faq details").nth(1)).toContainText("Аудит системы - 50 000 ₽");
  await expect(page.locator("#faq details").nth(1)).toHaveAttribute("open", "");
});

for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }] as const) test(`список процессов не дёргает страницу, когда меняется активный пункт ${viewport.width}`, async ({ page }) => {
  await page.setViewportSize(viewport);
  await page.goto("/", { waitUntil: "networkidle" });
  const items = page.locator(".system-processes-item");
  const heights = () => items.evaluateAll((list) => list.map((item) => Math.round(item.getBoundingClientRect().height)));
  const before = await heights();

  for (const index of [1, 3, 6]) {
    await items.nth(index).evaluate((item) => {
      const rect = item.getBoundingClientRect();
      window.scrollTo({ top: rect.top + scrollY - innerHeight * 0.48 + rect.height / 2, behavior: "instant" });
    });
    await expect(items.nth(index)).toHaveAttribute("data-active", "true");
    await page.waitForTimeout(600);
    expect(await heights()).toEqual(before);
  }
});
