"use client";

import { useEffect } from "react";

const DESKTOP_MEDIA = "(min-width: 961px)";
const REDUCED_MOTION_MEDIA = "(prefers-reduced-motion: reduce)";
/** Доля оставшегося пути за один кадр при 60 кадрах в секунду. */
const EASING = 0.12;
const FRAME_MS = 1000 / 60;
/** Ближе этого расстояния встаём ровно на цель. */
const SNAP_PX = 0.5;
/** Больше шести кадров (0,1 с) за один шаг не навёрстываем: был бы рывок к цели. */
const MAX_FRAMES_PER_STEP = 6;
/** Чужой сдвиг больше этого - переход или полоса прокрутки, меньше - поправка
 *  браузера на изменившуюся высоту блоков выше экрана. */
const EXTERNAL_JUMP_PX = 60;

function normaliseWheelDelta(event: WheelEvent) {
  if (event.deltaMode === 1) return event.deltaY * 16;
  if (event.deltaMode === 2) return event.deltaY * window.innerHeight;
  return event.deltaY;
}

function keepsItsOwnScroll(target: EventTarget | null, deltaY: number) {
  if (!(target instanceof Element)) return false;

  if (target.closest("input, textarea, select, [contenteditable='true'], [data-native-scroll]")) {
    return true;
  }

  for (let element: Element | null = target; element && element !== document.body; element = element.parentElement) {
    const style = window.getComputedStyle(element);
    const canOverflow = /auto|scroll|overlay/.test(style.overflowY);
    const hasOverflow = element.scrollHeight > element.clientHeight;

    if (!canOverflow || !hasOverflow) continue;

    const canScrollUp = deltaY < 0 && element.scrollTop > 0;
    const canScrollDown = deltaY > 0 && element.scrollTop + element.clientHeight < element.scrollHeight;
    if (canScrollUp || canScrollDown) return true;
  }

  return false;
}

export function DesktopSmoothScroll() {
  useEffect(() => {
    const desktopQuery = window.matchMedia(DESKTOP_MEDIA);
    const reducedMotionQuery = window.matchMedia(REDUCED_MOTION_MEDIA);
    let animationFrame: number | null = null;
    let targetScroll = window.scrollY;
    // Точное положение ведём сами. Браузер округляет прокрутку до пикселя, и
    // шаги меньше половины пикселя терялись: страница вставала в 4-8 px от
    // цели, а цикл крутился дальше и тянул её обратно, если взяться за полосу
    // прокрутки.
    let position = targetScroll;
    let appliedScroll = targetScroll;
    let lastFrameTime = 0;
    let enabled = false;

    const cancelAnimation = () => {
      if (animationFrame !== null) {
        window.cancelAnimationFrame(animationFrame);
        animationFrame = null;
      }
      targetScroll = window.scrollY;
    };

    const maxScroll = () => Math.max(document.documentElement.scrollHeight - window.innerHeight, 0);

    const applyScroll = (top: number) => {
      window.scrollTo({ top, behavior: "instant" });
      appliedScroll = window.scrollY;
    };

    const render = (time: number) => {
      const externalShift = window.scrollY - appliedScroll;
      // Полоса прокрутки, клавиатура, переход по якорю: уступаем им страницу.
      if (Math.abs(externalShift) > EXTERNAL_JUMP_PX) {
        cancelAnimation();
        return;
      }
      // Мелкий сдвиг принимаем и едем дальше: иначе инерция обрывалась бы.
      position += externalShift;
      targetScroll = Math.min(Math.max(targetScroll + externalShift, 0), maxScroll());

      const distance = targetScroll - position;
      if (Math.abs(distance) < SNAP_PX) {
        applyScroll(targetScroll);
        animationFrame = null;
        return;
      }

      // Шаг считается от времени кадра: на экране 120 Гц и на слабой машине
      // прокрутка идёт с одной скоростью.
      const frames = Math.min(Math.max(time - lastFrameTime, 1) / FRAME_MS, MAX_FRAMES_PER_STEP);
      lastFrameTime = time;
      position += distance * (1 - (1 - EASING) ** frames);
      applyScroll(position);
      animationFrame = window.requestAnimationFrame(render);
    };

    const onWheel = (event: WheelEvent) => {
      if (
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.deltaY === 0 ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
        document.body.dataset.navigationOpen === "true" ||
        document.body.dataset.modalOpen === "true"
      ) {
        return;
      }

      const deltaY = normaliseWheelDelta(event);
      if (keepsItsOwnScroll(event.target, deltaY)) return;

      event.preventDefault();

      const starting = animationFrame === null;
      if (starting) {
        targetScroll = window.scrollY;
        position = targetScroll;
        appliedScroll = targetScroll;
        lastFrameTime = performance.now();
      }
      targetScroll = Math.min(Math.max(targetScroll + deltaY, 0), maxScroll());

      if (starting) animationFrame = window.requestAnimationFrame(render);
    };

    const enable = () => {
      document.documentElement.dataset.smoothScroll = "inertial";
      window.addEventListener("wheel", onWheel, { passive: false });
      window.addEventListener("pointerdown", cancelAnimation, { passive: true });
      window.addEventListener("keydown", cancelAnimation);
      window.addEventListener("resize", cancelAnimation, { passive: true });
      window.addEventListener("hashchange", cancelAnimation);
      document.addEventListener("visibilitychange", cancelAnimation);
    };

    const disable = () => {
      cancelAnimation();
      delete document.documentElement.dataset.smoothScroll;
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", cancelAnimation);
      window.removeEventListener("keydown", cancelAnimation);
      window.removeEventListener("resize", cancelAnimation);
      window.removeEventListener("hashchange", cancelAnimation);
      document.removeEventListener("visibilitychange", cancelAnimation);
    };

    const updateCapability = () => {
      const shouldEnable = desktopQuery.matches && !reducedMotionQuery.matches;
      if (shouldEnable === enabled) return;

      enabled = shouldEnable;
      if (enabled) enable();
      else disable();
    };

    updateCapability();
    desktopQuery.addEventListener("change", updateCapability);
    reducedMotionQuery.addEventListener("change", updateCapability);

    return () => {
      desktopQuery.removeEventListener("change", updateCapability);
      reducedMotionQuery.removeEventListener("change", updateCapability);
      if (enabled) disable();
    };
  }, []);

  return null;
}
