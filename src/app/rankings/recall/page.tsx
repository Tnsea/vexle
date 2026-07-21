import type { Metadata } from "next";

import { RecallRankingBoard } from "@/components/RecallRankingBoard";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Daily Recall Ranking - Privacy-First Vexle Memory Scores",
  description:
    "Compare valid Vexle Daily Recall points after finishing today's three-round run, with private placement and a separate public opt-in.",
  robots: { index: false, follow: false },
};

export default function RecallRankingPage() {
  return (
    <>
      <SiteHeader active="ranking" />
      <main className="ranking-shell" id="main-content">
        <RecallRankingBoard />
      </main>
      <SiteFooter />
    </>
  );
}
