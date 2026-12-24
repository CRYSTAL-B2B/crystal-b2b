"use client";

import { useLayoutEffect, useRef } from "react";
import { ArtifactButton } from "@/components/cases/ArtifactButton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { cases } from "@/data/site";
import { sectionNumber } from "@/data/section-numbers";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { getGsap } from "@/lib/gsap";

const product = cases.find((item) => item.id === "bi-dashboard");

/**
 * Настоящий интерфейс в кадре - перед кейсами.
 *
 * Экран стоит под наклоном и выпрямляется при прокрутке. На странице лежит
 * снимок, живая вёрстка открывается по кнопке: рамка на 220 КБ в наклонной
 * плоскости перерисовывалась бы на каждом кадре. Снимки собирает
 * scripts/build-product-shots.mjs.
 */
export function ProductShowcase() {
  const stageRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const reducedMotion = useReducedMotion();

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const frame = frameRef.current;
    if (!stage || !frame || reducedMotion) return;

    let cancelled = false;
    let revert: (() => void) | undefined;

    void getGsap().then(({ gsap }) => {
      if (cancelled) return;
      const context = gsap.context(() => {
        gsap.fromTo(
          frame,
          { rotateX: 24, scale: 0.92 },
          {
            rotateX: 0,
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: stage, start: "top 95%", end: "top 30%", scrub: 0.4, invalidateOnRefresh: true },
          },
        );
      }, stage);
      revert = () => context.revert();
    });

    return () => {
      cancelled = true;
      revert?.();
    };
  }, [reducedMotion]);

  if (!product?.artifact) return null;

  return (
    <section className="product-section" id="product" aria-labelledby="product-title">
      <div className="container">
        <SectionLabel index={sectionNumber("product")}>Продукт в работе</SectionLabel>
        <div className="product-intro">
          <h2 id="product-title">Посмотрите, как это работает.</h2>
          <p>Воронка от регистрации до оплаты, когортная окупаемость, ROMI и ДРР на одном экране.</p>
        </div>
        <div className="product-stage" ref={stageRef}>
          <div className="product-frame" ref={frameRef}>
            <picture>
              <source media="(max-width: 768px)" srcSet="/demo/bi-dashboard/preview-mobile.webp" width={860} height={1260} />
              <img
                src="/demo/bi-dashboard/preview-desktop.webp"
                alt="Экран BI-Dashboard: расход, регистрации, оплаты, выручка, график и воронка"
                width={2160}
                height={1140}
                loading="lazy"
                decoding="async"
              />
            </picture>
          </div>
        </div>
        <div className="product-footer">
          <p>{product.company} · {product.artifact.caption}</p>
          <ArtifactButton artifact={product.artifact} company={product.company} caseId={product.id} />
        </div>
      </div>
    </section>
  );
}
