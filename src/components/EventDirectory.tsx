"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

import { EventCard } from "@/components/EventCard";
import type {
  ApiErrorResponse,
  EventPhase,
  LiveEventListResponse,
  LiveEventSummary,
} from "@/types/api";

interface EventDirectoryProps {
  initial: LiveEventListResponse;
}

const sections: ReadonlyArray<{
  phase: EventPhase;
  title: string;
  eyebrow: string;
  empty: string;
}> = [
  { phase: "live", title: "Live Events", eyebrow: "Open on the server clock", empty: "No Event is live right now." },
  { phase: "upcoming", title: "Coming Soon", eyebrow: "Preview the public schedule", empty: "No future Event is currently scheduled." },
  { phase: "ended", title: "Past Events", eyebrow: "Permanent public history", empty: "No past Event is available yet." },
];

async function loadEvents() {
  const response = await fetch("/api/v1/events", {
    cache: "no-store",
    credentials: "omit",
  });
  const body = (await response.json()) as LiveEventListResponse | ApiErrorResponse;
  if (!response.ok) {
    throw new Error((body as ApiErrorResponse).error?.message ?? "The Event calendar could not be refreshed.");
  }
  return body as LiveEventListResponse;
}

function eventMatches(event: LiveEventSummary, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return true;
  return [
    event.title,
    event.teaser,
    event.description,
    event.pack.title,
    event.pack.shortDescription,
    ...event.pack.countries,
  ]
    .join(" ")
    .toLocaleLowerCase()
    .includes(normalized);
}

export function EventDirectory({ initial }: EventDirectoryProps) {
  const [response, setResponse] = useState(initial);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [staleEvents, setStaleEvents] = useState<ReadonlySet<string>>(new Set());
  const [verified, setVerified] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    setVerified(false);
    try {
      const next = await loadEvents();
      setResponse(next);
      setStaleEvents(new Set());
      setVerified(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The Event calendar could not be refreshed.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const matched = useMemo(
    () => response.events.filter((event) => eventMatches(event, query)),
    [query, response.events],
  );

  return (
    <section className="grid min-w-0 gap-10 py-10" aria-label="Event calendar" aria-busy={loading}>
      <div className="grid min-w-0 gap-3 border border-base-content/25 bg-base-100 p-4 sm:grid-cols-[auto_minmax(0,32rem)_1fr] sm:items-center">
        <label className="text-xs font-bold uppercase tracking-[0.12em]" htmlFor="event-search">
          Search Events
        </label>
        <input
          className="input min-h-11 w-full"
          id="event-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.currentTarget.value)}
          placeholder="Try tricolour, Nordic, or a country"
        />
        <span className="text-sm text-base-content/60 sm:text-right" aria-live="polite">
          {loading ? "Refreshing server time…" : `${matched.length} Events found`}
        </span>
      </div>

      {error && (
        <div className="alert alert-error alert-vertical sm:alert-horizontal" role="alert">
          <span>{error} Existing calendar copy remains visible, but stale play actions are withheld.</span>
          <button className="btn min-h-11" type="button" onClick={() => void refresh()}>
            Try again
          </button>
        </div>
      )}

      {sections.map((section) => {
        const events = matched.filter((event) => event.phase === section.phase);
        return (
          <section className="grid min-w-0 gap-4" key={section.phase} aria-labelledby={`events-${section.phase}`}>
            <header className="flex min-w-0 flex-wrap items-end justify-between gap-3 border-b border-base-content/25 pb-3">
              <div className="min-w-0">
                <p className="m-0 text-xs font-bold uppercase tracking-[0.14em] text-base-content/55">
                  {section.eyebrow}
                </p>
                <h2 className="mt-1 break-words font-serif text-4xl font-normal" id={`events-${section.phase}`}>
                  {section.title}
                </h2>
              </div>
              <span className="badge">{events.length} {events.length === 1 ? "Event" : "Events"}</span>
            </header>

            {events.length === 0 ? (
              <div className="alert" role="status">
                <span>{query ? `No ${section.title.toLocaleLowerCase()} match “${query}”.` : section.empty}</span>
              </div>
            ) : (
              <div className="grid min-w-0 gap-4 lg:grid-cols-2">
                {events.map((event) => (
                  <EventCard
                    event={event}
                    serverNow={response.serverNow}
                    staleBoundary={!verified || Boolean(error) || staleEvents.has(event.key)}
                    onBoundary={() => {
                      setStaleEvents((current) => new Set(current).add(event.key));
                      void refresh();
                    }}
                    key={event.key}
                  />
                ))}
              </div>
            )}
          </section>
        );
      })}

      <div className="alert" role="note">
        <span>
          Event browsing never creates access, changes Growth odds, or awards a Sticker. Only an ordinary valid Pack completion can update saved progress.
        </span>
      </div>
    </section>
  );
}
