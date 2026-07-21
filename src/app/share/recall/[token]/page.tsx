import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  getPublicRecallShare,
  RecallShareServiceError,
} from "@/server/recall-share-service";
import type { PublicRecallShareResponse } from "@/types/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared Vexle Recall Result",
  description: "A spoiler-safe three-round Recall result shared from Vexle.",
  alternates: { canonical: null },
  referrer: "no-referrer",
  openGraph: {
    title: "Shared Vexle Recall Result",
    description: "A spoiler-safe three-round Recall result shared from Vexle.",
    type: "website",
    siteName: "Vexle",
    images: [{ url: "/seo/og-image.svg", alt: "Spoiler-safe Vexle Recall result" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Shared Vexle Recall Result",
    description: "A spoiler-safe three-round Recall result shared from Vexle.",
    images: ["/seo/og-image.svg"],
  },
  robots: { index: false, follow: false, nocache: true },
};

interface SharedRecallPageProps {
  params: Promise<{ token: string }>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

function modeLabel(share: PublicRecallShareResponse["share"]) {
  if (share.mode === "daily") return "Daily Recall";
  if (share.mode === "archive") return "Archive Recall";
  if (share.mode === "pack") return `${share.packTitle ?? "Pack"} Recall`;
  return "Practice Recall";
}

export default async function SharedRecallPage({ params }: SharedRecallPageProps) {
  const { token } = await params;
  let response: PublicRecallShareResponse;

  try {
    response = await getPublicRecallShare(token);
  } catch (error) {
    if (error instanceof RecallShareServiceError && error.status === 404) notFound();
    throw error;
  }

  const { share } = response;

  return (
    <>
      <SiteHeader />
      <main className="share-public-page recall-share-public-page" id="main-content">
        <article className="card card-border share-public-card recall-share-public-card" aria-labelledby="recall-share-result-title">
          <div className="card-body">
            <div className="share-public-heading">
              <div>
                <p className="share-public-kicker">
                  {modeLabel(share)}{share.dateKey ? ` · ${share.dateKey}` : ""}
                </p>
                <h1 className="card-title" id="recall-share-result-title">
                  {share.spoilerHidden ? "Three scores. Zero spoilers." : share.rank}
                </h1>
              </div>
              <div className="share-public-grade recall-public-total" aria-label={`${share.totalPoints} out of ${share.maxPoints}`}>
                <strong>{share.totalPoints}</strong><span>/{share.maxPoints}</span>
              </div>
            </div>

            <div className="share-public-score recall-public-score" aria-label={`Recall score ${share.totalPoints} out of ${share.maxPoints}`}>
              <span>Recall score</span>
              <strong>{share.totalPoints}</strong>
              <div className="recall-public-meta">
                <p className="recall-public-rank">{share.rank}</p>
                {share.mode === "daily" && <p className="recall-public-streak">{share.streak}-day Recall Streak</p>}
              </div>
            </div>

            <ol className="recall-public-rounds" aria-label="Shared Recall round scores">
              {share.rounds.map((round) => (
                <li key={round.round}>
                  <span>Round {round.round}</span>
                  <b className="recall-public-answer">
                    {share.spoilerHidden ? "Answer hidden until UTC reset" : (round.country ?? "Recall round")}
                  </b>
                  <small>×{round.multiplier} multiplier</small>
                  <strong>+{round.points}</strong>
                </li>
              ))}
            </ol>

            {share.spoilerHidden ? (
              <div className="alert alert-info" role="status">
                <span>Countries, flag codes, structures, colours and reference images stay hidden until the UTC reset.</span>
              </div>
            ) : (
              <div className="alert" role="status">
                <span>The three answers are revealed because this is Practice, Pack, Archive, or a Daily result after reset.</span>
              </div>
            )}

            <p className="share-public-expiry">This private-link Recall result expires {formatDate(share.expiresAt)}.</p>
            <div className="card-actions"><Link className="btn" href="/">Try Vexle Recall</Link></div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
