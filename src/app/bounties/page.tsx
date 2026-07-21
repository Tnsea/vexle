import type { Metadata } from "next";
import Link from "next/link";

import { DailyBountyBoard } from "@/components/DailyBountyBoard";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Daily Bounties - Three Flag Drawing Targets | Vexle",
  description:
    "Complete today’s Vexle Daily Draw, score at least 65% on three independent flag targets, and choose temporary Growth Pack access until the next UTC reset.",
  alternates: { canonical: `${SITE_URL}/bounties/` },
  openGraph: {
    title: "Vexle Daily Bounties",
    description:
      "Three independent daily flag drawing targets, explicit ticket claims, and one temporary Pack reward.",
    url: `${SITE_URL}/bounties/`,
    type: "website",
  },
};

export default function BountiesPage() {
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Daily Bounties", path: "/bounties/" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="website" />
      <main className="bounty-page-shell" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Daily Bounties</span>
        </nav>

        <header className="bounty-page-hero">
          <div>
            <p className="topbar-kicker">Three targets · one UTC board</p>
            <h1>Daily Bounties reward three independent flag drawings.</h1>
          </div>
          <div className="bounty-page-intro">
            <p>
              Complete today&apos;s Daily Draw first. Then choose any unclaimed target, draw with the full Vexle canvas, and save a server-scored attempt.
            </p>
            <p>
              A score of 65% or higher makes that result claimable. Tickets and the final Pack reward always require separate, explicit actions.
            </p>
          </div>
        </header>

        <DailyBountyBoard />

        <section className="bounty-static-rules" aria-labelledby="bountyRulesHeading">
          <div>
            <p className="prompt-kicker">How today&apos;s board works</p>
            <h2 id="bountyRulesHeading">Draw, qualify, then claim.</h2>
          </div>
          <ol>
            <li><strong>Unlock the board.</strong> Only the current UTC Daily Draw counts as the prerequisite.</li>
            <li><strong>Save three separate attempts.</strong> One result can claim at most one target; scores below 65% may be retried.</li>
            <li><strong>Choose the completion benefit.</strong> After 3/3, select one eligible Growth Pack for temporary access until the next Daily reset.</li>
          </ol>
          <p>
            Bounty play is private. It does not enter Stats, ranking, streaks, Map, Gallery, Replay, sharing, Challenges, Stickers or Trophies. Browsing this page never creates a result, claim or reward.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
