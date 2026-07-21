"use client";

import { useEffect, useRef, useState } from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import { ScoreBreakdownPanel } from "@/components/ScoreBreakdownPanel";
import type {
  ApiErrorResponse,
  PracticeAttemptTimelineItem,
  PracticeAttemptTimelineResponse,
} from "@/types/api";

interface PracticeAttemptTimelineProps {
  currentResultId: number;
  onOpenAttempt: (resultId: number) => Promise<void>;
  onPracticeFlag: (flagCode: string) => Promise<void>;
  initialState?: PracticeAttemptTimelineResponse;
}

function formatAttemptTime(value: string) {
  return new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  });
}

function historyPath(country: string, cursor?: string | null, limit?: number) {
  const query = new URLSearchParams();
  if (country) query.set("country", country);
  if (cursor) query.set("cursor", cursor);
  if (limit) query.set("limit", String(limit));
  const value = query.toString();
  return `/api/v1/practice/attempts${value ? `?${value}` : ""}`;
}

async function requestHistory(path: string, signal: AbortSignal) {
  const response = await fetch(path, { signal });
  const body = (await response.json()) as PracticeAttemptTimelineResponse | ApiErrorResponse;
  if (!response.ok) {
    throw new Error(
      (body as ApiErrorResponse).error?.message ||
        "Private Practice history could not be loaded.",
    );
  }
  return body as PracticeAttemptTimelineResponse;
}

function AttemptPreview({ item }: { item: PracticeAttemptTimelineItem }) {
  return (
    <div className="practice-attempt-detail">
      <div className="practice-attempt-compare" aria-label={`${item.country} saved comparison`}>
        <figure>
          {/* eslint-disable-next-line @next/next/no-img-element -- private dynamic endpoint */}
          <img
            src={item.thumbnailUrl}
            alt={`Your saved ${item.country} Practice drawing`}
            loading="lazy"
          />
          <figcaption>Your drawing</figcaption>
        </figure>
        <figure>
          <FlagThumbnail
            code={item.flagCode}
            country={item.country}
            flagModelVersion={item.referenceExact ? item.flagModelVersion ?? undefined : undefined}
            canonicalAssetHash={item.referenceExact ? item.canonicalAssetHash ?? undefined : undefined}
            ariaLabel={`${item.referenceExact ? "Saved" : "Current"} reference flag of ${item.country}`}
          />
          <figcaption>{item.referenceExact ? "Saved reference" : "Current reference"}</figcaption>
        </figure>
      </div>
      {!item.referenceExact && (
        <div className="alert alert-info practice-attempt-reference" role="note">
          <span>The exact saved answer revision is unavailable. Review uses today&apos;s current reference without changing the original score.</span>
        </div>
      )}
      <ScoreBreakdownPanel
        breakdown={item.scoreBreakdown}
        algorithmVersion={item.algorithmVersion}
      />
    </div>
  );
}

export function PracticeAttemptTimeline({
  currentResultId,
  onOpenAttempt,
  onPracticeFlag,
  initialState,
}: PracticeAttemptTimelineProps) {
  const requestRef = useRef<AbortController | null>(null);
  const [page, setPage] = useState<PracticeAttemptTimelineResponse | null>(initialState ?? null);
  const [items, setItems] = useState<PracticeAttemptTimelineItem[]>(initialState?.items ?? []);
  const [country, setCountry] = useState(initialState?.activeCountry ?? "");
  const [isLoading, setIsLoading] = useState(!initialState);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [failedCursor, setFailedCursor] = useState<string | null>(null);
  const [notice, setNotice] = useState("");

  async function load(nextCountry: string, cursor?: string | null) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    if (cursor) setIsLoadingMore(true);
    else setIsLoading(true);
    setError("");
    setNotice("");
    setFailedCursor(null);
    try {
      const next = await requestHistory(
        historyPath(nextCountry, cursor, cursor ? page?.pagination.pageSize : undefined),
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setPage(next);
      setItems((current) => {
        if (!cursor) return next.items;
        const existing = new Set(current.map((item) => item.id));
        return [...current, ...next.items.filter((item) => !existing.has(item.id))];
      });
      if (cursor) {
        setNotice(`Loaded ${next.items.length} more ${next.items.length === 1 ? "attempt" : "attempts"}.`);
      }
    } catch (requestError) {
      if (controller.signal.aborted) return;
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Private Practice history could not be loaded.",
      );
      setFailedCursor(cursor ?? null);
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }

  useEffect(() => {
    if (initialState) return;
    void load("");
    return () => requestRef.current?.abort();
    // The timeline remounts after every newly scored Practice result. Reviewing
    // an already loaded row only changes aria-current and must not reset paging.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialState]);

  async function openAttempt(item: PracticeAttemptTimelineItem) {
    if (busyAction) return;
    setBusyAction(`open:${item.id}`);
    setError("");
    setNotice(`Opening your saved ${item.country} comparison…`);
    try {
      await onOpenAttempt(item.id);
      setNotice(`Opened ${item.country}. Reviewing this attempt changed no scores or rewards.`);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "That private Practice attempt could not be opened.",
      );
      setNotice("");
    } finally {
      setBusyAction(null);
    }
  }

  async function practiceFlag(item: PracticeAttemptTimelineItem) {
    if (busyAction) return;
    setBusyAction(`practice:${item.id}`);
    setError("");
    setNotice(`Opening a fresh ${item.country} Practice puzzle…`);
    try {
      await onPracticeFlag(item.flagCode);
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "That Practice flag could not be opened.",
      );
      setNotice("");
      setBusyAction(null);
    }
  }

  return (
    <section
      className="practice-attempt-history"
      aria-labelledby="practice-attempt-history-title"
      aria-busy={isLoading || isLoadingMore || busyAction !== null}
    >
      <div className="practice-attempt-heading">
        <div>
          <p>Private learning history</p>
          <h3 id="practice-attempt-history-title" tabIndex={-1}>Every Practice attempt, kept in order.</h3>
          <span>Reviewing, filtering, and reopening never changes rewards or public visibility.</span>
        </div>
        <label>
          <span>Flag</span>
          <select
            className="select"
            value={country}
            disabled={isLoading || isLoadingMore || busyAction !== null}
            onChange={(event) => {
              const nextCountry = event.currentTarget.value;
              setCountry(nextCountry);
              setItems([]);
              setPage(null);
              void load(nextCountry);
            }}
          >
            <option value="">All flags</option>
            {(page?.filters.countries ?? []).map((option) => (
              <option value={option.code} key={option.code}>{option.name}</option>
            ))}
          </select>
        </label>
      </div>

      {items.length > 0 && (
        <ul className="timeline timeline-vertical timeline-compact practice-attempt-timeline">
          {items.map((item) => {
            const isCurrent = item.id === currentResultId;
            return (
              <li key={item.id} aria-current={isCurrent ? "true" : undefined}>
                <div className="timeline-start practice-attempt-time">{formatAttemptTime(item.createdAt)}</div>
                <div className="timeline-middle" aria-hidden="true">
                  <span className={`status${isCurrent ? " status-success" : ""}`} />
                </div>
                <div className="timeline-end timeline-box practice-attempt-box">
                  <details className="collapse collapse-arrow practice-attempt-collapse">
                    <summary className="collapse-title">
                      <span className="practice-attempt-summary">
                        <span>
                          <strong>{item.country}</strong>
                          <small>{item.drawingTimelineAvailable ? "Replay ready" : "Static review"}</small>
                        </span>
                        <span>
                          <b>{item.score}%</b>
                          <em>Grade {item.grade}</em>
                          {isCurrent && <span className="badge badge-outline">Current result</span>}
                        </span>
                      </span>
                    </summary>
                    <div className="collapse-content">
                      <AttemptPreview item={item} />
                      <div className="practice-attempt-actions">
                        <button
                          className="btn"
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void openAttempt(item)}
                        >
                          {busyAction === `open:${item.id}` ? "Opening comparison…" : "Open comparison"}
                        </button>
                        <button
                          className="btn btn-ghost"
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => void practiceFlag(item)}
                        >
                          {busyAction === `practice:${item.id}` ? "Opening Practice…" : "Practice this flag"}
                        </button>
                      </div>
                    </div>
                  </details>
                </div>
                <hr />
              </li>
            );
          })}
        </ul>
      )}

      {!items.length && !isLoading && !error && (
        <div className="practice-attempt-empty">
          <strong>No Practice attempts in this view yet.</strong>
          <p>{country ? "Choose All flags or complete this flag in Practice." : "Complete a Practice drawing and it will appear here."}</p>
        </div>
      )}
      {isLoading && !items.length && (
        <div className="practice-attempt-loading" role="status">
          <span className="loading loading-spinner" aria-hidden="true" />
          <span>Loading private Practice history…</span>
        </div>
      )}
      {error && (
        <div className="alert alert-error practice-attempt-error" role="alert">
          <span>
            <strong>Practice history is unavailable.</strong> {error}
          </span>
          <button
            className="btn"
            type="button"
            disabled={isLoading || isLoadingMore}
            onClick={() => void load(country, failedCursor)}
          >
            Try again
          </button>
        </div>
      )}
      {notice && <p className="practice-attempt-notice" role="status">{notice}</p>}
      {page && !error && (page.pagination.hasMore || items.length > page.pagination.pageSize) && (
        <button
          className="btn btn-ghost practice-attempt-more"
          type="button"
          disabled={isLoadingMore || busyAction !== null || !page.pagination.hasMore}
          onClick={() => {
            if (page.pagination.nextCursor) void load(country, page.pagination.nextCursor);
          }}
        >
          {isLoadingMore
            ? "Loading attempts…"
            : page.pagination.hasMore
              ? `Load more attempts · ${items.length}/${page.pagination.total}`
              : `All attempts loaded · ${items.length}/${page.pagination.total}`}
        </button>
      )}
    </section>
  );
}
