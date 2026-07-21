import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { FlagThumbnail } from "@/components/FlagThumbnail";
import { getPublicResultShare, ShareServiceError } from "@/server/share-service";
import type { PublicResultShareResponse } from "@/types/api";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Shared Vexle Result",
  description: "A spoiler-safe result shared from the Vexle daily flag drawing game.",
  robots: { index: false, follow: false, nocache: true },
};

interface SharedResultPageProps {
  params: Promise<{ token: string }>;
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(value));
}

export default async function SharedResultPage({ params }: SharedResultPageProps) {
  const { token } = await params;
  let response: PublicResultShareResponse;

  try {
    response = await getPublicResultShare(token);
  } catch (error) {
    const message =
      error instanceof ShareServiceError
        ? error.message
        : "This shared result could not be loaded.";
    return (
      <>
        <SiteHeader />
        <main className="share-public-page" id="main-content">
          <section className="card card-border share-public-card" aria-labelledby="share-error-title">
            <div className="card-body">
              <p className="share-public-kicker">Shared result</p>
              <h1 className="card-title" id="share-error-title">
                This link is no longer available.
              </h1>
              <div className="alert alert-warning" role="alert">
                <span>{message}</span>
              </div>
              <div className="card-actions">
                <Link className="btn" href="/">
                  Play today&apos;s Vexle
                </Link>
              </div>
            </div>
          </section>
        </main>
        <SiteFooter />
      </>
    );
  }

  const { share } = response;
  const label =
    share.mode === "daily"
      ? "Daily result"
      : share.mode === "pack"
        ? "Pack result"
        : share.mode === "archive"
          ? "Archive result"
        : "Practice result";

  return (
    <>
      <SiteHeader />
      <main className="share-public-page" id="main-content">
        <article className="card card-border share-public-card" aria-labelledby="share-result-title">
          <div className="card-body">
            <div className="share-public-heading">
              <div>
                <p className="share-public-kicker">
                  {label}
                  {share.dateKey ? ` · ${share.dateKey}` : ""}
                </p>
                <h1 className="card-title" id="share-result-title">
                  {share.spoilerHidden
                    ? "A spoiler-safe Vexle result."
                    : `${share.country ?? "Flag"}, drawn from memory.`}
                </h1>
              </div>
              <div className="share-public-grade" aria-label={`Grade ${share.grade}`}>
                {share.grade}
              </div>
            </div>

            <div className="share-public-score" aria-label={`Score ${share.score} percent`}>
              <span>Visual match</span>
              <strong>{share.score}%</strong>
              {share.mode === "daily" && <p>{share.streak}-day streak</p>}
            </div>

            {share.sticker && (
              <div className="share-public-sticker" aria-label={`Equipped ${share.sticker.country} Sticker`}>
                <FlagThumbnail code={share.sticker.flagCode} country={`${share.sticker.country} Sticker`} />
                <div><span>Equipped Sticker</span><strong>{share.sticker.country}</strong></div>
              </div>
            )}

            {share.spoilerHidden ? (
              <div className="alert alert-info" role="status">
                <span>
                  The country and drawing stay hidden until the UTC daily reset, so opening this
                  link cannot spoil today&apos;s flag.
                </span>
              </div>
            ) : (
              share.drawingDataUrl && (
                <figure className="share-public-drawing">
                  <img src={share.drawingDataUrl} alt={`Shared drawing of the flag of ${share.country}`} />
                  <figcaption>Drawing submitted {formatDate(share.createdAt)}</figcaption>
                </figure>
              )
            )}

            <p className="share-public-expiry">This private-link result expires {formatDate(share.expiresAt)}.</p>

            <div className="card-actions">
              <Link className="btn" href="/">
                Draw today&apos;s flag
              </Link>
            </div>
          </div>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
