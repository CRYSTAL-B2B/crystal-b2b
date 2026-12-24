import Link from "next/link";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { Arrow } from "@/components/ui/Arrow";
import { homeFaqItems } from "@/data/faq";
import { sectionNumber } from "@/data/section-numbers";

/**
 * Четыре вопроса перед формой: те, что мешают оставить заявку. Полный список -
 * на /faq, и разметка FAQPage живёт только там, чтобы страницы не спорили.
 */
export function HomeFaq() {
  return (
    <section className="home-faq" id="faq" aria-labelledby="home-faq-title">
      <div className="container">
        <SectionLabel index={sectionNumber("faq")}>Вопросы и ответы</SectionLabel>
        <div className="home-faq-layout">
          <div className="home-faq-intro">
            <h2 id="home-faq-title">Что обычно спрашивают перед началом работы.</h2>
            <Link className="text-link" href="/faq">Все вопросы <Arrow /></Link>
          </div>
          <div className="home-faq-list">
            {homeFaqItems.map((item, index) => (
              <details key={item.id} open={index === 0}>
                <summary>
                  <span>{item.question}</span>
                  <i aria-hidden="true" />
                </summary>
                <p>{item.answer}</p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
