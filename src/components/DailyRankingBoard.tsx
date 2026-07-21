"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import { dailyRankingRefreshDelay } from "@/lib/daily-ranking";
import type {
  ApiErrorResponse,
  DailyRankingEntry,
  DailyRankingResponse,
} from "@/types/api";

function formatDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function periodLabel(data: DailyRankingResponse) {
  return `${formatDate(data.window.endsOn)} · UTC`;
}

function RankingRows({ entries }: { entries: DailyRankingEntry[] }) {
  if (entries.length === 0) {
    return (
      <div className="ranking-sidebar-state">
        <strong>No public rankings yet.</strong>
      </div>
    );
  }

  return (
    <ul className="list ranking-mobile-list is-sidebar" aria-label="Public Daily ranking">
      {entries.map((entry) => (
        <li
          className={`list-row${entry.isViewer ? " ranking-viewer-row" : ""}`}
          key={`${entry.rank}-${entry.displayName}`}
        >
          <span className="ranking-rank">#{entry.rank}</span>
          <div className="list-col-grow">
            <p>
              {entry.sticker && (
                <FlagThumbnail
                  code={entry.sticker.flagCode}
                  country={`${entry.sticker.country} Sticker`}
                  className="ranking-sticker"
                />
              )}
              {entry.profileUrl ? (
                <Link className="ranking-profile-link" href={entry.profileUrl}>
                  {entry.displayName}
                </Link>
              ) : (
                <strong>{entry.displayName}</strong>
              )}
              {entry.isViewer && <span className="badge badge-sm">You</span>}
            </p>
            <small>
              Grade {entry.grade} · {entry.streak}-day streak
            </small>
          </div>
          <strong className="ranking-mobile-score">{entry.points}%</strong>
        </li>
      ))}
    </ul>
  );
}

export function ViewerRankingSummary({ data }: { data: DailyRankingResponse }) {
  if (
    data.locked ||
    data.viewer.privatePosition === null ||
    data.viewer.score === null ||
    data.viewer.grade === null
  ) {
    return null;
  }

  return (
    <div className="ranking-viewer-summary" aria-label="Your private Daily rank">
      <span>Your rank</span>
      <strong>#{data.viewer.privatePosition}</strong>
      <span>{data.viewer.score}% · Grade {data.viewer.grade}</span>
    </div>
  );
}

export function DailyRankingBoard() {
  const requestRef = useRef<AbortController | null>(null);
  const resetDeadlineRef = useRef<number | null>(null);
  const [data, setData] = useState<DailyRankingResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadRanking = useCallback(async () => {
    requestRef.current?.abort();
    if (
      resetDeadlineRef.current !== null &&
      performance.now() >= resetDeadlineRef.current
    ) {
      resetDeadlineRef.current = null;
      setData(null);
    }

    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/v1/rankings/daily", {
        cache: "no-store",
        credentials: "same-origin",
        signal: controller.signal,
      });
      const body = (await response.json()) as DailyRankingResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Ranking could not be loaded.");
      }

      if (!controller.signal.aborted) {
        const ranking = body as DailyRankingResponse;
        const resetDelay = dailyRankingRefreshDelay(ranking.generatedAt, ranking.nextDailyAt);
        resetDeadlineRef.current =
          resetDelay === null ? null : performance.now() + resetDelay;
        setData(ranking);
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(
          requestError instanceof Error
            ? requestError.message
            : "Ranking could not be loaded.",
        );
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRanking();
    const refreshOnFocus = () => void loadRanking();
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") void loadRanking();
    };
    const refreshAfterDailySave = () => void loadRanking();

    window.addEventListener("focus", refreshOnFocus);
    window.addEventListener("vexle:daily-ranking-refresh", refreshAfterDailySave);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    return () => {
      window.removeEventListener("focus", refreshOnFocus);
      window.removeEventListener("vexle:daily-ranking-refresh", refreshAfterDailySave);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      requestRef.current?.abort();
    };
  }, [loadRanking]);

  useEffect(() => {
    if (!data) return;
    const delay = dailyRankingRefreshDelay(data.generatedAt, data.nextDailyAt);
    if (delay === null) return;

    const timer = window.setTimeout(() => {
      requestRef.current?.abort();
      resetDeadlineRef.current = null;
      setData(null);
      void loadRanking();
    }, delay + 250);
    return () => window.clearTimeout(timer);
  }, [data, loadRanking]);

  return (
    <section
      className="ranking-board home-ranking ranking-sidebar"
      id="daily-ranking"
      aria-busy={isLoading}
      aria-labelledby="daily-ranking-title"
    >
      <header className="ranking-sidebar-header">
        <div>
          <p>Daily ranking</p>
          <h2 id="daily-ranking-title">Today&apos;s Top 100</h2>
        </div>
        <button
          className="btn btn-ghost btn-sm"
          type="button"
          aria-label="Refresh ranking"
          disabled={isLoading}
          onClick={() => void loadRanking()}
        >
          {isLoading ? "Refreshing…" : "Refresh"}
        </button>
      </header>

      {error && !data && (
        <div role="alert" className="ranking-sidebar-state">
          <strong>Ranking unavailable</strong>
          <p>{error}</p>
          <button className="btn btn-sm" type="button" onClick={() => void loadRanking()}>
            Try again
          </button>
        </div>
      )}

      {!data && !error && (
        <div className="ranking-sidebar-loading" aria-label="Loading Daily ranking">
          <span className="loading loading-dots loading-sm" aria-hidden="true" />
        </div>
      )}

      {data && (
        <div className={isLoading ? "ranking-content is-updating" : "ranking-content"}>
          {error && (
            <div role="status" className="ranking-sidebar-notice">
              {error} Showing the last loaded ranking.
            </div>
          )}

          {data.locked ? (
            <div className="ranking-sidebar-state" aria-label="Daily ranking locked">
              <strong>Finish today&apos;s Daily to unlock the ranking.</strong>
              <p>
                {data.participantCount} valid{" "}
                {data.participantCount === 1 ? "player has" : "players have"} finished.
              </p>
            </div>
          ) : (
            <>
              <div className="ranking-sidebar-meta">
                <span>{periodLabel(data)}</span>
                <span>{data.publicEntryCount} public</span>
              </div>
              <ViewerRankingSummary data={data} />
              <RankingRows entries={data.entries} />
            </>
          )}
        </div>
      )}
    </section>
  );
}
