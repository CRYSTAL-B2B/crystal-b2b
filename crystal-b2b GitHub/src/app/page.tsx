import { SystemAvatar } from "@/system-avatar/SystemAvatar";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/sections/Hero";
import { EditorialBridge } from "@/components/sections/EditorialBridge";
import { SystemProcesses } from "@/components/scenes/SystemProcesses";
import { ControlFlow } from "@/components/scenes/ControlFlow";
import { Results } from "@/components/sections/Results";
import { Cases } from "@/components/sections/Cases";
import { Offer } from "@/components/sections/Offer";
import { Testimonials } from "@/components/sections/Testimonials";
import { Competencies } from "@/components/sections/Competencies";
import { Experience } from "@/components/sections/Experience";
import { Principles } from "@/components/sections/Principles";
import { Lighthouse } from "@/components/scenes/Lighthouse";
import { HomeFaq } from "@/components/sections/HomeFaq";
import { ProductShowcase } from "@/components/sections/ProductShowcase";
import { Contact } from "@/components/sections/Contact";
import { DesktopSmoothScroll } from "@/components/motion/DesktopSmoothScroll";
import { ScrollToHashOnLoad } from "@/components/motion/ScrollToHashOnLoad";
import { CardAura } from "@/components/motion/CardAura";
import { getSiteUrl } from "@/lib/site-url";
import { hasPortrait, portrait } from "@/lib/portrait";
import { sectionNumber } from "@/data/section-numbers";

export default function Home() {
  const siteUrl = getSiteUrl();
  // Ссылка на фотографию уходит в разметку Person, только если файл есть:
  // адрес на несуществующий портрет поисковик засчитает за битую ссылку.
  const portraitUrl = siteUrl && hasPortrait() ? new URL(portrait.src, siteUrl).toString() : null;
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: "Даниил Чекулаев",
    jobTitle: "B2B-маркетолог и руководитель маркетинга",
    description: "Специалист по B2B-маркетинговым системам, CRM, лидогенерации, аналитике и автоматизации.",
    knowsAbout: ["B2B-маркетинг", "CRM-маркетинг", "Лидогенерация", "Маркетинговая аналитика", "Автоматизация маркетинга"],
    sameAs: ["https://t.me/DAmarketolog"],
    ...(siteUrl ? { url: siteUrl.toString() } : {}),
    ...(portraitUrl ? { image: portraitUrl } : {}),
  };

  return (
    <>
      <DesktopSmoothScroll />
      <ScrollToHashOnLoad />
      <CardAura />
      <a className="skip-link" href="#main">Перейти к содержанию</a>
      <Header />
      <SystemAvatar />
      <main id="main">
        <Hero />
        {/* Порядок задан владельцем и обязан совпадать с SECTION_ORDER в
            src/data/section-numbers.ts, иначе поедут номера подписей. */}
        <EditorialBridge
          id="system"
          index={sectionNumber("system")}
          label="Что такое система"
          title={<>Система - это не набор инструментов. <br /><em>Это процессы, которые работают в синергии.</em></>}
          body={<>Исследование формирует решение. Стратегия задаёт направление. Маркетинг создаёт спрос. CRM управляет движением лида. Продажи превращают его в выручку. Аналитика возвращает данные обратно в систему.</>}
        />
        <SystemProcesses />
        <Results />
        <Offer />
        {/* Сначала продукт в работе и кейсы, потом объяснение, почему это
            работает: так решил владелец 24.12.2026. До этого кейсы стояли
            после четырёх концептуальных сцен, через 13 экранов от начала. */}
        <ProductShowcase />
        <Cases />
        <ControlFlow />
        <Principles />
        <Experience />
        <Competencies />
        <Lighthouse />
        {/* Перед формой - то, что снимает сомнения: отзывы и частые вопросы. */}
        <Testimonials />
        <HomeFaq />
        <Contact />
      </main>
      <Footer />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }} />
    </>
  );
}
