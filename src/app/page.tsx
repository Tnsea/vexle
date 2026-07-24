import Link from "next/link";

import { FaqSection, faqs } from "@/components/FaqSection";
import { FlagGame } from "@/components/FlagGame";
import { DailyRankingBoard } from "@/components/DailyRankingBoard";
import { HowToPlay } from "@/components/HowToPlay";
import { JsonLd } from "@/components/JsonLd";
import { PlayJourneyGuide } from "@/components/PlayJourneyGuide";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  createSchemaGraph,
  organizationSchemaNode,
  videoGameSchemaNode,
  websiteSchemaNode,
} from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export default function Page() {
  const structuredData = createSchemaGraph([
    websiteSchemaNode,
    organizationSchemaNode,
    videoGameSchemaNode,
    {
      "@type": "FAQPage",
      "@id": `${SITE_URL}/#faq`,
      mainEntity: faqs.map(({ question, answers }) => ({
        "@type": "Question",
        name: question,
        acceptedAnswer: { "@type": "Answer", text: answers.join(" ") },
      })),
    },
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader />
      <main className="app-shell" id="main-content">
        <header className="topbar">
          <h1>
            Vexle — the daily <em>flag drawing</em> game.
          </h1>
          <p className="topbar-note">
            One country. One blank canvas. Draw the flag before Vexle reveals the answer.
            <strong> A new Vexle prompt arrives every UTC day.</strong>
          </p>
        </header>
        <div className="home-game-grid">
          <FlagGame />
          <DailyRankingBoard />
        </div>
        <PlayJourneyGuide />
        <HowToPlay />
        <section className="mt-6 grid gap-4 sm:grid-cols-2" aria-label="Flag practice paths">
          <Link className="card border border-base-content/25 bg-base-100 shadow-none" href="/flags">
            <div className="card-body p-5">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-base-content/55">Choose a Vexle country</span>
              <h2 className="card-title font-serif text-2xl">Vexle drawing practice</h2>
              <p className="text-sm text-base-content/70">Browse 110 reviewed Vexle country guides or open a random memory challenge.</p>
            </div>
          </Link>
          <Link className="card border border-base-content/25 bg-base-100 shadow-none" href="/flag-drawing-website">
            <div className="card-body p-5">
              <span className="text-xs font-bold uppercase tracking-[0.16em] text-base-content/55">Evaluate the tool</span>
              <h2 className="card-title font-serif text-2xl">Vexle browser-based flag drawing website</h2>
              <p className="text-sm text-base-content/70">Try a focused Japan demo and learn how Vexle works across devices.</p>
            </div>
          </Link>
        </section>
        <FaqSection />
      </main>
      <SiteFooter />
    </>
  );
}
