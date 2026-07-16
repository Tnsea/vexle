import { FaqSection, faqs } from "@/components/FaqSection";
import { FlagGame } from "@/components/FlagGame";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export default function Page() {
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://www.vexle.pro/#website",
        url: "https://www.vexle.pro/",
        name: "Vexle",
        description: "Vexle is a daily flag drawing game played in the browser.",
        inLanguage: "en-US",
      },
      {
        "@type": "WebApplication",
        "@id": "https://www.vexle.pro/#game",
        name: "Vexle - Daily Flag Drawing Game",
        url: "https://www.vexle.pro/",
        applicationCategory: "GameApplication",
        operatingSystem: "Any",
        browserRequirements: "Requires a modern browser with Canvas support.",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      },
      {
        "@type": "FAQPage",
        "@id": "https://www.vexle.pro/#faq",
        mainEntity: faqs.map(({ question, answers }) => ({
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answers.join(" ") },
        })),
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\\u003c") }}
      />
      <SiteHeader />
      <main className="app-shell" id="main-content">
        <header className="topbar">
          <div>
            <p className="topbar-kicker">A daily visual memory game</p>
            <h1>
              Vexle asks what <em>you</em> remember.
            </h1>
          </div>
          <p className="topbar-note">
            One country. One blank canvas. Draw the flag before Vexle reveals the answer.
            <strong> A new prompt arrives every UTC day.</strong>
          </p>
        </header>
        <FlagGame />
        <FaqSection />
      </main>
      <SiteFooter />
    </>
  );
}
