"use client";

import Image from "next/image";
import { useLayoutEffect, useRef } from "react";
import { countWords, LitText } from "@/components/motion/LitText";
import { ViewportVideo } from "@/components/motion/ViewportVideo";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { getGsap } from "@/lib/gsap";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { sectionNumber } from "@/data/section-numbers";

const lines = [
  { id: "flow-title", plain: "Данные есть. Часть сигнала теряется.", accent: "" },
  { id: "traffic", plain: "Не обязательно закупать больше трафика.", accent: "" },
  { id: "result", plain: "Можно получать больше результата", accent: "из того, который уже есть." },
  { id: "profit", plain: "Дополнительная прибыль\u00a0-", accent: "результат управления системой." },
] as const;

const wordsIn = ({ plain, accent }: (typeof lines)[number]) => countWords(plain) + (accent ? countWords(accent) : 0);

/** Строки со сквозной нумерацией слов: они загораются подряд через весь текст. */
const thesis = lines.map((line, index) => ({
  ...line,
  from: lines.slice(0, index).reduce((sum, previous) => sum + wordsIn(previous), 0),
}));
const TOTAL_WORDS = lines.reduce((sum, line) => sum + wordsIn(line), 0);

/** Доля прокрутки сцены, за которую загорается весь текст: остаток - на чтение. */
const LIT_SHARE = 0.86;

/**
 * Управление потоком.
 *
 * С 24.12.2026 сцена объединяет три соседние: «Данные и контроль», «Управление
 * потоком» и «Экономический тезис». Они занимали 3,2 экрана и дважды подряд
 * говорили, что прибыль - результат управления. Текст стоит на месте и
 * загорается по словам, видео остаётся фоном.
 */
export function ControlFlow() {
  const sectionRef = useRef<HTMLElement>(null);
  const thesisRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || reducedMotion) return;

    let cancelled = false;
    let cleanupMotion: (() => void) | undefined;

    void getGsap().then(({ gsap, ScrollTrigger }) => {
      if (cancelled) return;
      section.dataset.motionReady = "true";

      const context = gsap.context(() => {
        let flowState = "loss";
        const setFlowState = (next: string) => {
          if (next === flowState) return;
          flowState = next;
          section.dataset.flowState = next;
        };
        const timeline = gsap.timeline({
          scrollTrigger: {
            trigger: section,
            start: "top 40%",
            end: "bottom bottom",
            scrub: 0.4,
            invalidateOnRefresh: true,
            onUpdate: (trigger) => {
              const nextState = trigger.progress < 0.2
                ? "loss"
                : trigger.progress < 0.46
                  ? "control"
                  : trigger.progress < 0.72
                    ? "output"
                    : "feedback";
              setFlowState(nextState);
            },
          },
        });

        timeline
          .fromTo(thesisRef.current, { "--lit": 0 }, { "--lit": TOTAL_WORDS, duration: LIT_SHARE, ease: "none" })
          .to({}, { duration: 1 - LIT_SHARE });

        requestAnimationFrame(() => ScrollTrigger.refresh());
      }, section);

      cleanupMotion = () => {
        delete section.dataset.motionReady;
        section.dataset.flowState = "loss";
        context.revert();
      };
    });

    return () => {
      cancelled = true;
      cleanupMotion?.();
    };
  }, [reducedMotion]);

  return (
    <section ref={sectionRef} className="scroll-scene flow-scene" data-flow-state="loss" aria-labelledby="flow-title">
      <div className="scroll-stage flow-stage">
        <div className="scene-chrome">
          <SectionLabel index={sectionNumber("flow")}>Управление потоком</SectionLabel>
        </div>

        <div className="flow-visual" aria-hidden="true">
          <Image
            className="flow-visual-frame"
            src="/media/first-frames/03-control-flow.webp"
            alt=""
            fill
            sizes="100vw"
          />
          <div className="flow-frame-scrim" />
          <div className="flow-diagram">
            <svg viewBox="0 0 1200 700" preserveAspectRatio="none">
              <path className="flow-route flow-route-input" pathLength="1" d="M42 372 C186 318 302 430 444 364 S698 215 856 318 S1008 352 1160 266" />
              <path className="flow-route flow-route-control" pathLength="1" d="M444 364 C570 430 682 462 856 318" />
              <path className="flow-route flow-route-output" pathLength="1" d="M856 318 C968 262 1072 222 1160 266" />
              <path className="flow-route flow-route-feedback" pathLength="1" d="M1110 488 C888 620 610 620 476 456 C404 368 380 296 444 216" />
              <path className="flow-loss-line flow-loss-line-a" d="M286 410 L360 516" />
              <path className="flow-loss-line flow-loss-line-b" d="M506 380 L570 500" />
              <path className="flow-loss-line flow-loss-line-c" d="M702 300 L746 418" />
            </svg>
            <span className="flow-node flow-node-input">ВХОД</span>
            <span className="flow-node flow-node-control">КОНТРОЛЬ</span>
            <span className="flow-node flow-node-output">РЕЗУЛЬТАТ</span>
            <span className="flow-node flow-node-feedback">ОБРАТНАЯ СВЯЗЬ</span>
            <span className="flow-loss flow-loss-a">ПОТЕРЯ</span>
            <span className="flow-loss flow-loss-b">ЗАДЕРЖКА</span>
            <span className="flow-loss flow-loss-c">НЕТ СИГНАЛА</span>
            <span className="flow-proof">ТЕ ЖЕ ДАННЫЕ / БОЛЬШЕ ПОЛЕЗНОГО СИГНАЛА</span>
          </div>
          <p className="flow-frame-caption">ВХОД - КОНТРОЛЬ - ПОЛЕЗНЫЙ РЕЗУЛЬТАТ - ОБРАТНАЯ СВЯЗЬ</p>
        </div>

        <div className="flow-video-media" aria-hidden="true">
          <Image
            className="flow-video-poster"
            src="/media/first-frames/03-control-flow.webp"
            alt=""
            fill
            sizes="100vw"
          />
          <ViewportVideo
            className="flow-video"
            src="/media/video/03-control-flow.mp4"
          />
          <div className="flow-frame-scrim" />
          <p className="flow-frame-caption">ВХОД - КОНТРОЛЬ - ПОЛЕЗНЫЙ РЕЗУЛЬТАТ - ОБРАТНАЯ СВЯЗЬ</p>
        </div>

        <div className="flow-thesis" ref={thesisRef}>
          <p className="flow-lede">Связать процессы недостаточно. Нужно видеть, что происходит между ними.</p>
          {thesis.map(({ id, plain, accent, from }) => {
            const Line = id === "flow-title" ? "h2" : "p";
            return (
              <Line className="flow-line" id={id === "flow-title" ? id : undefined} key={id}>
                <LitText text={plain} from={from} />
                {accent ? <>{" "}<em><LitText text={accent} from={from + countWords(plain)} /></em></> : null}
              </Line>
            );
          })}
        </div>
      </div>
    </section>
  );
}
