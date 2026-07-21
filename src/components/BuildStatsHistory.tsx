"use client";

import { useEffect, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  BuildStatsHistoryItem,
  BuildStatsHistoryResponse,
  BuildStatsModeFilter,
} from "@/types/api";

function formatCompletedAt(value: string) {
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

function modeLabel(item: BuildStatsHistoryItem) {
  if (item.mode === "pack") return item.packTitle ?? "Archived Pack";
  if (item.mode === "archive") return `Archive · ${item.dateKey}`;
  return item.mode === "daily" ? "Daily" : "Practice";
}

function scopedBuildLabel(mode: BuildStatsModeFilter) {
  if (mode === "all") return "a Daily, Practice, Pack, or Archive";
  if (mode === "packs") return "a Pack";
  if (mode === "archive") return "an Archive";
  return `a ${mode[0]!.toUpperCase()}${mode.slice(1)}`;
}

function AttemptDetails({ item }: { item: BuildStatsHistoryItem }) {
  return (
    <details className="build-history-details">
      <summary>{item.attempts.length} attempt{item.attempts.length === 1 ? "" : "s"}</summary>
      <ul className="list build-history-attempts">
        {item.attempts.map((attempt) => (
          <li className="list-row" key={attempt.attempt}>
            <strong>Try {attempt.attempt} · {attempt.score}/100</strong>
            <span>{attempt.shapeCorrect ? "Shape matched" : "Shape differed"}</span>
            <small>
              {attempt.feedback.correct} correct · {attempt.feedback.misplaced} misplaced · {attempt.feedback.absent} absent
            </small>
          </li>
        ))}
      </ul>
    </details>
  );
}

export function BuildStatsHistory({ mode }: { mode: BuildStatsModeFilter }) {
  const requestRef = useRef<AbortController | null>(null);
  const [items, setItems] = useState<BuildStatsHistoryItem[]>([]);
  const [page, setPage] = useState<BuildStatsHistoryResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [failedCursor, setFailedCursor] = useState<string | null>(null);

  async function load(cursor?: string) {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    setError("");
    setFailedCursor(null);
    try {
      const query = new URLSearchParams({ mode, limit: "8" });
      if (cursor) query.set("cursor", cursor);
      const response = await fetch(`/api/v1/stats/build/history?${query.toString()}`, {
        signal: controller.signal,
      });
      const body = (await response.json()) as BuildStatsHistoryResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Build history could not be loaded.");
      }
      if (!controller.signal.aborted) {
        const next = body as BuildStatsHistoryResponse;
        setPage(next);
        setItems((current) => cursor ? [...current, ...next.history] : next.history);
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(requestError instanceof Error ? requestError.message : "Build history could not be loaded.");
        setFailedCursor(cursor ?? null);
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }

  useEffect(() => {
    setItems([]);
    setPage(null);
    setFailedCursor(null);
    void load();
    return () => requestRef.current?.abort();
    // load is intentionally tied to the selected private scope.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  return (
    <section className="stats-section build-history-section" aria-labelledby="build-history-title" aria-busy={isLoading}>
      <div className="stats-section-heading">
        <div>
          <p>Private history</p>
          <h2 id="build-history-title" tabIndex={-1}>Every verified Classic Build, in order.</h2>
        </div>
        <span>Private · no rewards</span>
      </div>

      {page && (page.excludedRuns > 0 || page.legacyRuns > 0) && (
        <div className="alert alert-info build-history-integrity" role="status">
          <span>
            {page.excludedRuns > 0 ? `${page.excludedRuns} damaged ${page.excludedRuns === 1 ? "run was" : "runs were"} excluded. ` : ""}
            {page.legacyRuns > 0 ? `${page.legacyRuns} legacy ${page.legacyRuns === 1 ? "run has" : "runs have"} no exact saved revision and stay outside the KPIs.` : ""}
          </span>
        </div>
      )}

      {items.length > 0 && (
        <>
          <div className="overflow-x-auto stats-table-wrap build-history-table">
            <table className="table table-sm">
              <thead>
                <tr><th>Completed</th><th>Flag</th><th>Mode</th><th>Outcome</th><th>Best</th><th>Detail</th></tr>
              </thead>
              <tbody>
                {items.map((item, index) => (
                  <tr key={`${item.completedAt}:${item.flagCode}:${index}`}>
                    <th scope="row">{formatCompletedAt(item.completedAt)}</th>
                    <td>{item.country}</td>
                    <td>{modeLabel(item)}</td>
                    <td>{item.status === "won" ? `Solved in ${item.attemptsUsed}` : "Not solved"}</td>
                    <td>{item.bestScore}/100</td>
                    <td><AttemptDetails item={item} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="list build-history-list" aria-label="Recent Classic Build history">
            {items.map((item, index) => (
              <li className="list-row" key={`${item.completedAt}:${item.flagCode}:${index}`}>
                <div className="list-col-grow">
                  <strong>{item.country} · {item.status === "won" ? `Solved in ${item.attemptsUsed}` : "Not solved"}</strong>
                  <span>{modeLabel(item)} · Best {item.bestScore}/100</span>
                  <small>{formatCompletedAt(item.completedAt)}</small>
                  <AttemptDetails item={item} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      {!items.length && !isLoading && !error && (
        <div className="stats-empty">
          <strong>No verified Build history in this view yet.</strong>
          <p>Complete {scopedBuildLabel(mode)} Classic Build and it will appear in this view.</p>
        </div>
      )}
      {isLoading && !items.length && <p className="stats-loading">Loading private Build history…</p>}
      {error && (
        <div className="stats-error" role="alert">
          <strong>Build history is unavailable.</strong>
          <p>{error}</p>
          <button className="ghost-button" type="button" disabled={isLoading} onClick={(event) => {
            event.currentTarget.closest("section")?.querySelector<HTMLElement>("h2")?.focus();
            void load(failedCursor ?? undefined);
          }}>
            Try again
          </button>
        </div>
      )}
      {page && !error && (page.pagination.hasMore || items.length > page.pagination.pageSize) && (
        <button
          className="btn btn-ghost build-history-more"
          type="button"
          disabled={isLoading || !page.pagination.hasMore}
          onClick={() => {
            const cursor = page.pagination.nextCursor;
            if (cursor) void load(cursor);
          }}
        >
          {isLoading
            ? "Loading history…"
            : page.pagination.hasMore
              ? `Load more · ${items.length}/${page.pagination.total}`
              : `All history loaded · ${items.length}/${page.pagination.total}`}
        </button>
      )}
    </section>
  );
}
