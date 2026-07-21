"use client";

import Link from "next/link";

import { EventCountdown, formatEventUtc } from "@/components/EventCountdown";
import type { LiveEventSummary } from "@/types/api";

interface EventCardProps {
  event: LiveEventSummary;
  serverNow: string;
  titleAs?: "h2" | "h3";
  staleBoundary?: boolean;
  onBoundary?: () => void;
}

function phaseLabel(event: LiveEventSummary) {
  if (event.phase === "live") return "Live now";
  if (event.phase === "upcoming") return "Coming soon";
  return "Past Event";
}

export function EventCard({
  event,
  serverNow,
  titleAs = "h3",
  staleBoundary = false,
  onBoundary,
}: EventCardProps) {
  const Heading = titleAs;
  const headingId = `event-${event.key}-title`;
  const targetAt = event.phase === "live" ? event.endsAt : event.startsAt;
  const countdownLabel = event.phase === "live" ? "Event ends in" : "Event starts in";

  return (
    <article
      className="card card-border min-w-0 bg-base-100 shadow-none"
      aria-labelledby={headingId}
      data-event-phase={event.phase}
    >
      <div className="card-body min-w-0 gap-4 p-5 sm:p-6">
        <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
          <span className="badge">{staleBoundary ? "Refreshing status" : phaseLabel(event)}</span>
          <span className="text-xs font-bold text-base-content/60">
            {event.pack.flagCount} flags · {event.pack.title}
          </span>
        </div>

        <div className="min-w-0">
          <Heading className="card-title break-words font-serif text-3xl font-normal" id={headingId}>
            {event.title}
          </Heading>
          <p className="mt-2 break-words text-sm leading-6 text-base-content/70">{event.teaser}</p>
        </div>

        <dl className="grid min-w-0 gap-2 border-y border-base-content/20 py-3 text-sm sm:grid-cols-2">
          <div className="min-w-0">
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-base-content/55">Starts</dt>
            <dd className="mt-1 break-words">
              <time dateTime={event.startsAt}>{formatEventUtc(event.startsAt)}</time>
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="text-xs font-bold uppercase tracking-[0.12em] text-base-content/55">Ends</dt>
            <dd className="mt-1 break-words">
              <time dateTime={event.endsAt}>{formatEventUtc(event.endsAt)}</time>
            </dd>
          </div>
        </dl>

        {event.phase !== "ended" && !staleBoundary && (
          <EventCountdown
            serverNow={serverNow}
            targetAt={targetAt}
            label={countdownLabel}
            onBoundary={onBoundary}
          />
        )}

        {staleBoundary && (
          <div className="alert" role="status">
            <span>Vexle is checking the server before showing a temporary play action.</span>
          </div>
        )}

        <div className="card-actions min-w-0 flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-center">
          <Link className="link inline-flex min-h-11 items-center break-words font-bold" href={`/events/${event.slug}/`}>
            {event.phase === "ended" ? "View Event history" : "View Event details"}
          </Link>
          {event.phase === "live" && !staleBoundary && (
            <Link className="btn min-h-11" href={`/packs/${event.pack.slug}/`}>
              Open live Event
            </Link>
          )}
          {event.phase === "upcoming" && (
            <Link className="btn min-h-11" href={`/events/${event.slug}/`}>
              Preview Event
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
