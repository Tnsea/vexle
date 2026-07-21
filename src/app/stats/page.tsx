import type { Metadata } from "next";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { StatsDashboard } from "@/components/StatsDashboard";

export const metadata: Metadata = {
  title: "Your Vexle Stats - Anonymous Flag Drawing Progress",
  description:
    "Review anonymous Vexle scores, Daily streaks, 30-day and twelve-month trends, weekly activity, and sticker progress saved for this browser.",
  robots: { index: false, follow: false },
};

export default function StatsPage() {
  return (
    <>
      <SiteHeader active="stats" />
      <main className="stats-shell" id="main-content">
        <StatsDashboard />
      </main>
      <SiteFooter />
    </>
  );
}
