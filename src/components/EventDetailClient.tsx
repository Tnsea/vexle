"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { EventCountdown, formatEventUtc } from "@/components/EventCountdown";
import type { ApiErrorResponse, LiveEventListResponse, LiveEventSummary } from "@/types/api";

interface EventDetailClientProps {
  initial: LiveEventSummary;
  initialServerNow: string;
}

async function loadEvent(slug: string) {
  const response = await fetch("/api/v1/events", {
    cache: "no-store",
    credentials: "omit",
  });
  const body = (await response.json()) as LiveEventListResponse | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((body as ApiErrorResponse).error?.message ?? "Event status could not be refreshed.");
  }
  const list = body as LiveEventListResponse;
  const event = list.events.find((candidate) => candidate.slug === slug);
  if (!event) throw new Error("This Event is not in the public calendar.");
  return { event, serverNow: list.serverNow };
}

function lifecycleCopy(event: LiveEventSummary) {
  if (event.phase === "live") {
    return `${event.pack.title} is temporarily open to every player until the published UTC end time. Ordinary Pack progress, Stickers, and Trophies are kept.`;
  }
  if (event.phase === "upcoming") {
    return `This is a read-only preview. ${event.pack.title} does not receive temporary Event access before the published UTC start time.`;
  }
  return `This Event has ended. Its public history remains here, while ${event.pack.title} follows the ordinary Growth Collection access rules again.`;
}

export function EventDetailClient({ initial, initialServerNow }: EventDetailClientProps) {
  const [event, setEvent] = useState(initial);
  const [serverNow, setServerNow] = useState(initialServerNow);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [staleBoundary, setStaleBoundary] = useState(false);
  const [verified, setVerified] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setVerified(false);
    try {
      const next = await loadEvent(initial.slug);
      setEvent(next.event);
      setServerNow(next.serverNow);
      setStaleBoundary(false);
      setVerified(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Event status could not be refreshed.");
    } finally {
      setLoading(false);
    }
  }, [initial.slug]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const targetAt = event.phase === "live" ? event.endsAt : event.startsAt;

  return (
    <section className="grid min-w-0 gap-5 py-10" aria-labelledby="event-status-heading" aria-busy={loading}>
      {error && (
        <div className="alert alert-error alert-vertical sm:alert-horizontal" role="alert">
          <span>{error} Vexle is withholding temporary play actions until the server confirms the current phase.</span>
          <button className="btn min-h-11" type="button" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}

      <article className="card card-border min-w-0 bg-base-100 shadow-none">
        <div className="card-body min-w-0 gap-5 p-5 sm:p-7">
          <div className="flex min-w-0 flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="m-0 text-xs font-bold uppercase tracking-[0.14em] text-base-content/55">Server-authoritative lifecycle</p>
              <h2 className="card-title mt-1 break-words font-serif text-4xl font-normal" id="event-status-heading">
                Event status
              </h2>
            </div>
            <span className="badge">
              {staleBoundary ? "Refreshing status" : event.phase === "live" ? "Live now" : event.phase === "upcoming" ? "Coming soon" : "Past Event"}
            </span>
          </div>

          <div className="alert" role={event.phase === "live" && verified && !staleBoundary ? "status" : "note"}>
            <span>{staleBoundary || (event.phase === "live" && !verified) ? "Vexle is checking the public server clock before showing a temporary play action." : lifecycleCopy(event)}</span>
          </div>

          <dl className="grid min-w-0 gap-3 border-y border-base-content/20 py-4 sm:grid-cols-2">
            <div className="min-w-0">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-base-content/55">Starts</dt>
              <dd className="mt-1 break-words"><time dateTime={event.startsAt}>{formatEventUtc(event.startsAt)}</time></dd>
            </div>
            <div className="min-w-0">
              <dt className="text-xs font-bold uppercase tracking-[0.12em] text-base-content/55">Ends</dt>
              <dd className="mt-1 break-words"><time dateTime={event.endsAt}>{formatEventUtc(event.endsAt)}</time></dd>
            </div>
          </dl>

          {event.phase !== "ended" && (event.phase !== "live" || verified) && !staleBoundary && !error && (
            <EventCountdown
              serverNow={serverNow}
              targetAt={targetAt}
              label={event.phase === "live" ? "Event ends in" : "Event starts in"}
              onBoundary={() => {
                setStaleBoundary(true);
                void refresh();
              }}
            />
          )}

          <section className="grid min-w-0 gap-3" aria-labelledby="event-pack-heading">
            <div className="min-w-0">
              <p className="m-0 text-xs font-bold uppercase tracking-[0.14em] text-base-content/55">Referenced Growth Pack</p>
              <h3 className="mt-1 break-words font-serif text-3xl" id="event-pack-heading">{event.pack.title}</h3>
              <p className="mt-2 break-words text-sm leading-6 text-base-content/70">{event.pack.shortDescription}</p>
            </div>
            <ul className="flex min-w-0 flex-wrap gap-2 p-0" aria-label={`${event.pack.title} countries`}>
              {event.pack.countries.map((country) => (
                <li className="badge h-auto min-h-7 max-w-full whitespace-normal py-1" key={country}>{country}</li>
              ))}
            </ul>
          </section>

          <div className="card-actions min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
            <Link className="link inline-flex min-h-11 items-center font-bold" href="/events/">All Events</Link>
            {event.phase === "live" && verified && !staleBoundary && !error ? (
              <Link className="btn min-h-11" href={`/packs/${event.pack.slug}/`}>Open live Event</Link>
            ) : event.phase === "live" && !verified ? (
              <span className="inline-flex min-h-11 items-center font-bold text-base-content/60" aria-live="polite">
                Checking Event status…
              </span>
            ) : (
              <Link className="btn min-h-11" href="/packs/#growth-collection">View Growth Collection</Link>
            )}
          </div>
        </div>
      </article>

      <div className="alert" role="note">
        <span>
          Opening this page, watching the countdown, or sharing its URL never changes Growth probability, grants, claims, Archive Keys, Stickers, or Trophies.
        </span>
      </div>
    </section>
  );
}
