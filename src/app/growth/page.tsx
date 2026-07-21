import type { Metadata } from "next";
import Link from "next/link";

import { GrowthRewardPanel } from "@/components/GrowthRewardPanel";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Your Growth Progress - Free Vexle Pack Access",
  description:
    "Review private Vexle Growth steps, the next free Pack chance, 12-step guarantee, Archive Keys, pending choices, and active Pack access.",
  alternates: { canonical: "/growth/" },
  robots: { index: false, follow: false },
};

export default function GrowthPage() {
  return (
    <>
      <SiteHeader active="growth" />
      <main className="growth-page-shell" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Growth</span>
        </nav>

        <header className="growth-page-hero">
          <div>
            <p className="topbar-kicker">Free access · verified play only</p>
            <h1>Growth turns real play into more flags to learn.</h1>
          </div>
          <div className="growth-page-intro">
            <p>
              Every eligible result is checked by the server. Valid play builds a transparent Pack chance, reaches a guaranteed choice at 12 saved steps, and earns one Archive Key every five counted plays.
            </p>
            <p>
              Nothing is sold here. Sharing, inviting friends, opening this page, or refreshing it never adds steps or changes the odds.
            </p>
          </div>
        </header>

        <GrowthRewardPanel award={null} heading="Your Growth progress" standalone />

        <section className="growth-rules" aria-labelledby="growthRulesHeading">
          <div className="growth-rules-heading">
            <p className="prompt-kicker">One server ledger</p>
            <h2 id="growthRulesHeading">What counts—and what never does.</h2>
          </div>
          <div className="growth-rules-grid">
            <article className="card card-border">
              <div className="card-body">
                <span className="badge badge-outline">Valid play</span>
                <h3 className="card-title">Finish a real game.</h3>
                <p>Daily modes usually add two steps. Eligible Practice, Pack and independent Challenge results share a six-step UTC-day cap. Daily Bounty tickets use their separate +1 / +1 / +3 rules.</p>
                <div className="card-actions">
                  <Link className="btn" href="/">Play today</Link>
                </div>
              </div>
            </article>
            <article className="card card-border">
              <div className="card-body">
                <span className="badge badge-outline">Does not count</span>
                <h3 className="card-title">Saved is not always eligible.</h3>
                <p>Missing interaction, an implausibly fast result, a timed-out run, the shared Practice cap, or a risk check can preserve the score without creating a Growth step.</p>
                <div className="card-actions">
                  <Link className="btn" href="/stats/">Review Stats</Link>
                </div>
              </div>
            </article>
            <article className="card card-border">
              <div className="card-body">
                <span className="badge badge-outline">Free access</span>
                <h3 className="card-title">Choose, then keep playing.</h3>
                <p>Lucky and guaranteed hits save up to three candidates until you choose. Normal Growth unlocks are permanent; Daily Bounty Pack access clearly shows its next-reset expiry.</p>
                <div className="card-actions">
                  <Link className="btn" href="/packs/">Browse Packs</Link>
                  <Link className="btn btn-ghost" href="/archive/">Open Archive</Link>
                </div>
              </div>
            </article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
