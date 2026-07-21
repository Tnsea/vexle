import type { Metadata } from "next";

import { ChallengeExperience } from "@/components/ChallengeExperience";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Draw Challenge · Vexle",
  description: "Complete a private, spoiler-safe Vexle Draw Challenge.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface ChallengePageProps {
  params: Promise<{ token: string }>;
}

export default async function ChallengePage({ params }: ChallengePageProps) {
  const { token } = await params;

  return (
    <>
      <SiteHeader />
      <main className="challenge-page" id="main-content">
        <ChallengeExperience key={token} token={token} />
      </main>
      <SiteFooter />
    </>
  );
}
