"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { EventCountdown, formatEventUtc } from "@/components/EventCountdown";
import type { ApiErrorResponse, PackAccessStatus, PackListResponse } from "@/types/api";

async function loadPacks(query: string) {
  const response = await fetch(`/api/v1/packs?q=${encodeURIComponent(query)}`, {
    cache: "no-store",
  });
  const body = (await response.json()) as PackListResponse | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((body as ApiErrorResponse).error?.message ?? "Packs could not be loaded.");
  }
  return body as PackListResponse;
}

function accessLabel(status: PackAccessStatus) {
  if (status === "open") return "Open to everyone";
  if (status === "unlocked") return "Unlocked by play";
  if (status === "event") return "Live Event · open now";
  if (status === "bounty") return "Daily Bounty access";
  return "Keep playing to unlock";
}

const packSectionOrder = ["event", "open", "upcoming", "growth"] as const;

function sectionEyebrow(key: PackListResponse["sections"][number]["key"]) {
  if (key === "event") return "Playable for everyone now";
  if (key === "open") return "Start immediately";
  if (key === "upcoming") return "Preview before opening";
  return "Play-to-unlock collection";
}

interface PackLibraryProps {
  initial: PackListResponse;
}

export function PackLibrary({ initial }: PackLibraryProps) {
  const [query, setQuery] = useState("");
  const [response, setResponse] = useState<PackListResponse>(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [staleEventKeys, setStaleEventKeys] = useState<ReadonlySet<string>>(new Set());
  const [verified, setVerified] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      setLoading(true);
      setError("");
      setVerified(false);
      void loadPacks(query)
        .then((next) => {
          if (!cancelled) {
            setResponse(next);
            setStaleEventKeys(new Set());
            setVerified(true);
          }
        })
        .catch((reason) => {
          if (!cancelled) setError(reason instanceof Error ? reason.message : "Packs could not be loaded.");
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, query ? 180 : 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, refreshVersion]);

  const orderedSections = response.sections
    .slice()
    .sort((left, right) => packSectionOrder.indexOf(left.key) - packSectionOrder.indexOf(right.key));

  return (
    <section className="pack-library" aria-label="Vexle Pack collection">
      <div className="pack-search-bar">
        <label htmlFor="pack-search">Search Packs or countries</label>
        <input
          id="pack-search"
          className="input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Try Nordic, Japan, or tricolour"
        />
        <span aria-live="polite">
          {loading ? "Searching…" : `${response.packs.length} Packs found`}
        </span>
      </div>

      {error && <div className="alert alert-error" role="alert"><span>{error}</span></div>}
      {!loading && response.packs.length === 0 && (
        <div className="alert" role="status"><span>No Pack or country matches “{query}”.</span></div>
      )}

      {orderedSections.map((section) => (
        <section
          className="pack-section"
          id={section.key === "growth" ? "growth-collection" : undefined}
          key={section.key}
          aria-labelledby={`pack-section-${section.key}`}
        >
          <header className="pack-section-heading">
            <div>
              <p>{sectionEyebrow(section.key)}</p>
              <h2 id={`pack-section-${section.key}`}>{section.title}</h2>
            </div>
            <span>{section.packs.length} {section.packs.length === 1 ? "Pack" : "Packs"}</span>
          </header>
          <div className="pack-card-grid">
            {section.packs.map((pack) => (
              <article className="card card-border pack-card" data-accent={pack.accent} key={pack.key}>
                <div className="card-body">
                  <div className="pack-card-status">
                    <span className="badge badge-outline">
                      {pack.event?.phase === "live" && (!verified || Boolean(error) || staleEventKeys.has(pack.event.key))
                        ? "Checking Event status"
                        : accessLabel(pack.accessStatus)}
                    </span>
                    <span>
                      {pack.flagCount} flags · {pack.structureCount} {pack.structureCount === 1 ? "structure" : "structures"}
                    </span>
                  </div>
                  <h3 className="card-title">{pack.title}</h3>
                  <p>{pack.shortDescription}</p>
                  {pack.event && (pack.event.phase === "live" || pack.event.phase === "upcoming") && (
                    <div className="grid min-w-0 gap-3 border-y border-base-content/20 py-3">
                      <Link className="link inline-flex min-h-11 items-center break-words font-bold" href={`/events/${pack.event.slug}/`}>
                        {pack.event.title}
                      </Link>
                      <span className="break-words text-xs text-base-content/65">
                        {pack.event.phase === "live" ? "Ends" : "Starts"} {formatEventUtc(
                          pack.event.phase === "live" ? pack.event.endsAt : pack.event.startsAt,
                        )}
                      </span>
                      <EventCountdown
                        serverNow={response.serverNow}
                        targetAt={pack.event.phase === "live" ? pack.event.endsAt : pack.event.startsAt}
                        label={pack.event.phase === "live" ? "Event ends in" : "Event starts in"}
                        onBoundary={() => {
                          setStaleEventKeys((current) => new Set(current).add(pack.event!.key));
                          setRefreshVersion((current) => current + 1);
                        }}
                      />
                    </div>
                  )}
                  {pack.accessStatus === "bounty" && pack.accessEndsAt && (
                    <div className="alert alert-soft" role="note">
                      <span>
                        Temporary play-earned access ends {formatEventUtc(pack.accessEndsAt)}.
                        Permanent Growth access is unchanged.
                      </span>
                    </div>
                  )}
                  <ul aria-label={`${pack.title} countries`}>
                    {pack.countries.slice(0, 8).map((country) => <li key={country}>{country}</li>)}
                    {pack.countries.length > 8 && (
                      <li aria-label={`${pack.countries.length - 8} more countries`}>
                        +{pack.countries.length - 8} more
                      </li>
                    )}
                  </ul>
                  <div className="pack-card-progress">
                    <div>
                      <span>Sticker Book</span>
                      <strong>{pack.progress.stickerCount}/{pack.progress.flagCount}</strong>
                    </div>
                    <progress
                      className="progress"
                      value={pack.progress.stickerCount}
                      max={pack.progress.flagCount}
                      aria-label={`${pack.progress.stickerCount} of ${pack.progress.flagCount} Stickers earned`}
                    />
                  </div>
                  <div className="card-actions">
                    <Link
                      className="btn"
                      href={pack.event?.phase === "upcoming"
                        || (pack.event?.phase === "live" && (!verified || Boolean(error) || staleEventKeys.has(pack.event.key)))
                        ? `/events/${pack.event.slug}/`
                        : `/packs/${pack.slug}/`}
                    >
                      {pack.event?.phase === "upcoming"
                        ? "Preview Event"
                        : pack.event?.phase === "live" && (!verified || Boolean(error) || staleEventKeys.has(pack.event.key))
                          ? "Check Event details"
                        : pack.accessStatus === "locked"
                          ? "View unlock path"
                          : "Open Pack"}
                    </Link>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      <div className="alert pack-fairness-alert" role="note">
        <span>
          Growth Packs unlock only through valid play and the published 12-step guarantee. Sharing
          and invitations never change access odds.
        </span>
      </div>
    </section>
  );
}
