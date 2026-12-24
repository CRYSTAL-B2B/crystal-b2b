/**
 * Снимки демо BI-Dashboard для экрана «Посмотрите, как это работает».
 *
 * Снимается та же страница, что открывается по кнопке «Посмотреть интерфейс»
 * (public/demo/bi-dashboard), поэтому картинка и живая вёрстка не расходятся.
 * Для телефона - отдельный снимок узкой вёрстки: широкий экран, сжатый до
 * 360 px, не прочитать.
 *
 * Запуск: node scripts/build-product-shots.mjs [адрес стенда]
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const base = process.argv[2] ?? "http://127.0.0.1:3011";
const target = path.join(path.dirname(fileURLToPath(import.meta.url)), "../public/demo/bi-dashboard");
const shots = [
  { name: "preview-desktop", width: 1440, height: 860, scale: 1.5, clip: { x: 0, y: 0, width: 1440, height: 760 } },
  { name: "preview-mobile", width: 430, height: 1200, scale: 2, clip: { x: 0, y: 452, width: 430, height: 630 } },
];

const temp = mkdtempSync(path.join(tmpdir(), "product-shots-"));
const browser = await chromium.launch();
try {
  for (const { name, width, height, scale, clip } of shots) {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale });
    await page.goto(`${base}/demo/bi-dashboard/index.html`, { waitUntil: "networkidle" });
    // Плавающая кнопка чата закрывает на узком экране одну из карточек.
    await page.getByText("Спросить у ИИ").evaluate((element) => {
      (element.closest("button") ?? element).style.visibility = "hidden";
    });
    const png = path.join(temp, `${name}.png`);
    await page.screenshot({ path: png, clip });
    execFileSync("ffmpeg", ["-y", "-v", "error", "-i", png, "-c:v", "libwebp", "-quality", "82", "-compression_level", "6", path.join(target, `${name}.webp`)]);
    await page.close();
  }
} finally {
  await browser.close();
  rmSync(temp, { recursive: true, force: true });
}
