"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EventCountdown, formatEventUtc } from "@/components/EventCountdown";
import { FlagGame } from "@/components/FlagGame";
import type { ApiErrorResponse, PackDetailResponse } from "@/types/api";

interface PackDetailClientProps {
  slug: string;
  title: string;
}

export function PackDetailClient({ slug, title }: PackDetailClientProps) {
  const [response, setResponse] = useState<PackDetailResponse | null>(null);
  const [error, setError] = useState("");
  const [playing, setPlaying] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [staleBoundary, setStaleBoundary] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch(`/api/v1/packs/${encodeURIComponent(slug)}`, { cache: "no-store" })
      .then(async (result) => {
        const body = (await result.json()) as PackDetailResponse | ApiErrorResponse;
        if (!result.ok) throw new Error((body as ApiErrorResponse).error?.message ?? "Pack progress could not be loaded.");
        return body as PackDetailResponse;
      })
      .then((next) => {
        if (!cancelled) {
          setResponse(next);
          setStaleBoundary(false);
        }
      })
      .catch((reason) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "Pack progress could not be loaded.");
      });
    return () => {
      cancelled = true;
    };
  }, [slug, playing, refreshVersion]);

  const pack = response?.pack;
  const canPlay = pack?.accessStatus === "open"
    || pack?.accessStatus === "unlocked"
    || ((pack?.accessStatus === "event" || pack?.accessStatus === "bounty") && !staleBoundary && !error);

  if (playing && pack) {
    return (
      <section className="pack-player-shell" aria-label={`${title} play area`}>
        <div className="pack-player-toolbar">
          <div>
            <span>Now playing</span>
            <strong>{title}</strong>
          </div>
          <button className="btn btn-ghost" type="button" onClick={() => setPlaying(false)}>
            Close play area
          </button>
        </div>
        {pack.event?.phase === "live" && response && !staleBoundary && !error && (
          <div className="card card-border bg-base-100 shadow-none">
            <div className="card-body gap-3 p-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="badge">Live Event access</span>
                <Link className="link inline-flex min-h-11 items-center font-bold" href={`/events/${pack.event.slug}/`}>
                  {pack.event.title}
                </Link>
              </div>
              <EventCountdown
                serverNow={response.serverNow}
                targetAt={pack.event.endsAt}
                label="Event ends in"
                onBoundary={() => {
                  setStaleBoundary(true);
                  setRefreshVersion((current) => current + 1);
                }}
              />
            </div>
          </div>
        )}
        {pack.accessStatus === "bounty" && pack.accessEndsAt && response && !staleBoundary && !error && (
          <div className="card card-border bg-base-100 shadow-none">
            <div className="card-body gap-3 p-4">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <span className="badge">Daily Bounty access</span>
                <span className="break-words text-xs text-base-content/65">
                  Ends {formatEventUtc(pack.accessEndsAt)}
                </span>
              </div>
              <EventCountdown
                serverNow={response.serverNow}
                targetAt={pack.accessEndsAt}
                label="Bounty access ends in"
                onBoundary={() => {
                  setStaleBoundary(true);
                  setRefreshVersion((current) => current + 1);
                }}
              />
            </div>
          </div>
        )}
        {!canPlay && (
          <div className="alert alert-warning" role="alert">
            <span>
              Temporary Pack access is no longer confirmed. New play and Draw submission remain
              closed. Only an already-started Recall or Build run may use its server-verified grace window;
              active Daily Bounty access or a permanent unlock must be reverified by the server.
            </span>
          </div>
        )}
        <FlagGame pack={{ slug, title }} />
      </section>
    );
  }

  return (
    <section className="pack-detail-session" aria-label={`${title} progress`}>
      {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
      {!response && !error && (
        <div className="alert" role="status"><span className="loading loading-dots" /> <span>Loading saved Pack access and Stickers…</span></div>
      )}
      {pack && (
        <>
          <div className="pack-detail-progress card card-border">
            <div className="card-body">
              <div className="pack-detail-progress-heading">
                <div>
                  <p>Saved for this browser session</p>
                  <h2 className="card-title">Sticker Book</h2>
                </div>
                <span className="badge badge-outline">
                  {pack.accessStatus === "open"
                    ? "Open"
                    : pack.accessStatus === "unlocked"
                      ? "Unlocked"
                      : pack.accessStatus === "event"
                        ? "Live Event"
                        : pack.accessStatus === "bounty"
                          ? "Daily Bounty"
                        : "Locked"}
                </span>
              </div>
              {pack.event && (
                <div className="alert alert-vertical sm:alert-horizontal" role={pack.event.phase === "live" ? "status" : "note"}>
                  <span>
                    <strong>{pack.event.title}.</strong>{" "}
                    {pack.event.phase === "live"
                      ? `Temporary access ends ${formatEventUtc(pack.event.endsAt)}.`
                      : pack.event.phase === "upcoming"
                        ? `Preview only until ${formatEventUtc(pack.event.startsAt)}.`
                        : "The Event has ended; ordinary Growth Collection access applies."}
                  </span>
                  <Link className="btn min-h-11" href={`/events/${pack.event.slug}/`}>Event details</Link>
                </div>
              )}
              {pack.event?.phase === "live" && response && !staleBoundary && !error && (
                <EventCountdown
                  serverNow={response.serverNow}
                  targetAt={pack.event.endsAt}
                  label="Event ends in"
                  onBoundary={() => {
                    setStaleBoundary(true);
                    setRefreshVersion((current) => current + 1);
                  }}
                />
              )}
              {pack.accessStatus === "bounty" && pack.accessEndsAt && (
                <div className="alert alert-vertical sm:alert-horizontal" role="status">
                  <span>
                    <strong>Play-earned Daily Bounty access.</strong>{" "}
                    Available until {formatEventUtc(pack.accessEndsAt)}. This does not replace or
                    shorten a permanent Growth unlock.
                  </span>
                  <Link className="btn min-h-11" href="/bounties/">Daily Bounties</Link>
                </div>
              )}
              {pack.accessStatus === "bounty" && pack.accessEndsAt && response && !staleBoundary && !error && (
                <EventCountdown
                  serverNow={response.serverNow}
                  targetAt={pack.accessEndsAt}
                  label="Bounty access ends in"
                  onBoundary={() => {
                    setStaleBoundary(true);
                    setRefreshVersion((current) => current + 1);
                  }}
                />
              )}
              <div className="pack-detail-progress-value">
                <strong>{pack.progress.stickerCount}/{pack.progress.flagCount}</strong>
                <span>
                  {pack.progress.trophyEarned
                    ? "Current collection Trophy earned"
                    : pack.progress.legacyTrophyEarned
                      ? `Earlier Trophy kept · ${pack.progress.completionPercent}% of the expanded collection`
                      : `${pack.progress.completionPercent}% complete`}
                </span>
              </div>
              <progress className="progress" value={pack.progress.stickerCount} max={pack.progress.flagCount} />
              <div className="pack-coverage-note" role="note">
                <span className="badge badge-outline">{pack.structureCount} structures</span>
                <span>{pack.structureFamilies.map((family) => family[0].toUpperCase() + family.slice(1)).join(" · ")}</span>
              </div>
              <div className="pack-flag-grid">
                {pack.flags.map((flag) => (
                  <article key={flag.flagCode} data-sticker={flag.stickerEarned ? "earned" : "open"}>
                    <span>{String(flag.position).padStart(2, "0")}</span>
                    <strong>{flag.country}</strong>
                    <small>
                      {flag.stickerEarned
                        ? `Sticker · Best ${flag.bestScore}%`
                        : flag.bestScore === null
                          ? "Not played"
                          : `Best ${flag.bestScore}% · 85% needed`}
                    </small>
                  </article>
                ))}
              </div>
              {canPlay ? (
                <div className="card-actions pack-detail-actions">
                  <button className="btn" type="button" onClick={() => setPlaying(true)}>
                    Play Draw, Recall & Build
                  </button>
                  <span>Next flag: {pack.flags.find((flag) => flag.position === pack.progress.nextPosition)?.country}</span>
                </div>
              ) : (
                <div className="alert alert-warning pack-locked-alert" role={staleBoundary || error ? "alert" : "note"}>
                  <span>
                    {(pack.event?.phase === "live" || pack.accessStatus === "bounty") && (staleBoundary || error)
                      ? "The temporary access boundary is being checked with the server. Play stays closed until current access is confirmed."
                      : "This Growth Pack is not unlocked yet. Complete valid Daily or Practice modes to raise your chance; the twelfth accumulated step guarantees a choice."}
                  </span>
                  <Link className="btn" href="/">Keep playing</Link>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </section>
  );
}
