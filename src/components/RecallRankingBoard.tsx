"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { FlagThumbnail } from "@/components/FlagThumbnail";
import type {
  ApiErrorResponse,
  RecallRankingEntry,
  RecallRankingPeriod,
  RecallRankingProfileResponse,
  RecallRankingResponse,
} from "@/types/api";

const rankingPeriods: Array<{ key: RecallRankingPeriod; label: string; detail: string }> = [
  { key: "today", label: "Today", detail: "Up to 450 points" },
  { key: "7-days", label: "Last 7 Days", detail: "Consistency counts" },
];

function formatDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function periodLabel(data: RecallRankingResponse) {
  return data.period === "today"
    ? `${formatDate(data.window.endsOn)} · UTC`
    : `${formatDate(data.window.startsOn)}–${formatDate(data.window.endsOn)} · UTC`;
}

function pointsLabel(entry: RecallRankingEntry, period: RecallRankingPeriod) {
  return period === "today" ? `${entry.points}/450` : `${entry.points} pts`;
}

function RecallRankingRows({
  entries,
  period,
}: {
  entries: RecallRankingEntry[];
  period: RecallRankingPeriod;
}) {
  if (entries.length === 0) {
    return (
      <div className="ranking-empty card card-border">
        <div className="card-body">
          <p className="ranking-eyebrow">No public Recall entries yet</p>
          <h3 className="card-title">Every valid run starts private.</h3>
          <p>
            Finish Daily Recall, choose a public name, and opt in if you want to appear here.
            Private players still receive their own placement after finishing.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="overflow-x-auto ranking-table-wrap">
        <table className="table ranking-table">
          <caption className="sr-only">
            {period === "today" ? "Today’s" : "Last seven days"} public Recall ranking
          </caption>
          <thead>
            <tr>
              <th scope="col">Rank</th>
              <th scope="col">Player</th>
              <th scope="col">{period === "today" ? "Points" : "Total"}</th>
              {period === "7-days" && <th scope="col">Average</th>}
              {period === "7-days" && <th scope="col">Played</th>}
              <th scope="col">Recall Rank</th>
              <th scope="col">Streak</th>
            </tr>
          </thead>
          <tbody>
            {entries.map((entry) => (
              <tr
                className={entry.isViewer ? "ranking-viewer-row" : undefined}
                key={`${entry.rank}-${entry.displayName}`}
              >
                <th scope="row"><span className="ranking-rank">#{entry.rank}</span></th>
                <td>
                  <span className="ranking-player-name">
                    {entry.sticker && (
                      <FlagThumbnail
                        code={entry.sticker.flagCode}
                        country={`${entry.sticker.country} Sticker`}
                        className="ranking-sticker"
                      />
                    )}
                    {entry.profileUrl ? (
                      <Link className="ranking-profile-link" href={entry.profileUrl}>{entry.displayName}</Link>
                    ) : <strong>{entry.displayName}</strong>}
                  </span>
                  {entry.isViewer && <span className="badge badge-sm">You</span>}
                </td>
                <td className="ranking-score-cell">{pointsLabel(entry, period)}</td>
                {period === "7-days" && <td>{entry.averagePoints}/450</td>}
                {period === "7-days" && <td>{entry.completedDays}/7</td>}
                <td><span className="badge badge-outline">{entry.recallRank}</span></td>
                <td>{entry.streak}d</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ul className="list ranking-mobile-list" aria-label="Public Recall ranking">
        {entries.map((entry) => (
          <li
            className={`list-row${entry.isViewer ? " ranking-viewer-row" : ""}`}
            key={`mobile-${entry.rank}-${entry.displayName}`}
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
                  <Link className="ranking-profile-link" href={entry.profileUrl}>{entry.displayName}</Link>
                ) : <strong>{entry.displayName}</strong>}
                {entry.isViewer && <span className="badge badge-sm">You</span>}
              </p>
              <small>
                {entry.recallRank} · {entry.streak}-day Recall streak
                {period === "7-days" ? ` · ${entry.completedDays}/7 days` : ""}
              </small>
            </div>
            <strong className="ranking-mobile-score">{pointsLabel(entry, period)}</strong>
            {period === "7-days" && (
              <span className="list-col-wrap ranking-mobile-average">
                {entry.averagePoints}/450 average
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}

export function RecallRankingBoard() {
  const requestRef = useRef<AbortController | null>(null);
  const [period, setPeriod] = useState<RecallRankingPeriod>("today");
  const [data, setData] = useState<RecallRankingResponse | null>(null);
  const [displayName, setDisplayName] = useState("");
  const [joinPublicBoard, setJoinPublicBoard] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  const loadRanking = useCallback(async (nextPeriod: RecallRankingPeriod) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/v1/rankings/recall?period=${nextPeriod}`, {
        signal: controller.signal,
      });
      const body = (await response.json()) as RecallRankingResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Recall ranking could not be loaded.");
      }
      if (!controller.signal.aborted) {
        const ranking = body as RecallRankingResponse;
        setData(ranking);
        setPeriod(nextPeriod);
        setDisplayName(ranking.viewer.displayName ?? "");
        setJoinPublicBoard(ranking.viewer.visible);
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(requestError instanceof Error ? requestError.message : "Recall ranking could not be loaded.");
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRanking("today");
    return () => requestRef.current?.abort();
  }, [loadRanking]);

  async function saveProfile() {
    setIsSaving(true);
    setProfileMessage("");
    try {
      const response = await fetch("/api/v1/rankings/recall/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(
          joinPublicBoard ? { displayName, visible: true } : { visible: false },
        ),
      });
      const body = (await response.json()) as RecallRankingProfileResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Your choice could not be saved.");
      }
      const profile = (body as RecallRankingProfileResponse).profile;
      setDisplayName(profile.displayName ?? "");
      setJoinPublicBoard(profile.visible);
      setProfileMessage(
        profile.visible
          ? "Your public name is now visible on the Recall ranking."
          : "You have left the Recall ranking. Your runs remain private.",
      );
      await loadRanking(period);
    } catch (requestError) {
      setProfileMessage(requestError instanceof Error ? requestError.message : "Your choice could not be saved.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="ranking-board" aria-busy={isLoading}>
      <header className="ranking-hero">
        <div>
          <p className="ranking-eyebrow">Daily Recall / separate public choice</p>
          <h1>Compare what memory kept.</h1>
          <p>
            Only valid three-round Daily Recall runs count. Scores and names stay hidden until you
            finish today; appearing publicly is a separate choice from the Draw ranking.
          </p>
          <Link className="btn btn-ghost" href="/#daily-ranking">Open Draw ranking</Link>
        </div>
        <div className="ranking-hero-note card card-border">
          <div className="card-body">
            <span className="status status-success" aria-hidden="true" />
            <p>Server-recomputed Recall only</p>
            <strong>{data ? periodLabel(data) : "UTC ranking window"}</strong>
            <small>Practice and Packs never change this board.</small>
          </div>
        </div>
      </header>

      <div className="ranking-period-bar">
        <div role="tablist" className="tabs tabs-border ranking-period-tabs" aria-label="Recall ranking period">
          {rankingPeriods.map((option) => (
            <button
              key={option.key}
              type="button"
              role="tab"
              className={`tab${period === option.key ? " tab-active" : ""}`}
              aria-selected={period === option.key}
              disabled={isLoading}
              onClick={() => void loadRanking(option.key)}
            >
              <span>{option.label}</span>
              <small>{option.detail}</small>
            </button>
          ))}
        </div>
        {isLoading && <span className="ranking-updating">Updating…</span>}
      </div>

      {error && !data && (
        <div role="alert" className="alert alert-error ranking-alert">
          <div><strong>Recall ranking is unavailable.</strong><p>{error}</p></div>
          <button className="btn" type="button" onClick={() => void loadRanking(period)}>Try again</button>
        </div>
      )}

      {!data && !error && (
        <div className="ranking-loading" aria-label="Loading Recall ranking">
          <div className="skeleton h-24 w-full" />
          <div className="skeleton h-64 w-full" />
        </div>
      )}

      {data && (
        <div className={isLoading ? "ranking-content is-updating" : "ranking-content"}>
          {error && <div role="status" className="alert ranking-alert">{error} Showing the last loaded ranking.</div>}

          {data.locked ? (
            <section className="ranking-lock card card-border" aria-labelledby="recall-ranking-lock-title">
              <div className="card-body">
                <p className="ranking-eyebrow">Results protected</p>
                <h2 id="recall-ranking-lock-title" className="card-title">Finish today&apos;s Daily Recall to unlock the board.</h2>
                <p>
                  {`${data.participantCount} valid ${data.participantCount === 1 ? "player has" : "players have"} finished.`}{" "}
                  Names, points, Recall Ranks, answers, and private placement remain hidden.
                </p>
                <div className="card-actions">
                  <Link className="btn" href="/?mode=recall">Play Daily Recall</Link>
                  <Link className="btn btn-ghost" href="/stats/?mode=recall">View private Recall stats</Link>
                </div>
              </div>
            </section>
          ) : (
            <>
              <div role="alert" className="alert ranking-spoiler-note">
                <div>
                  <strong>Recall board unlocked</strong>
                  <p>You completed today&apos;s valid three-round run. Every name below opted in to this board.</p>
                </div>
              </div>

              <div className="stats stats-horizontal ranking-summary" aria-label="Recall ranking summary">
                <div className="stat">
                  <div className="stat-title">Valid players</div>
                  <div className="stat-value">{data.participantCount}</div>
                  <div className="stat-desc">Current Recall rules</div>
                </div>
                <div className="stat">
                  <div className="stat-title">Public entries</div>
                  <div className="stat-value">{data.publicEntryCount}</div>
                  <div className="stat-desc">Recall opt-in only</div>
                </div>
                <div className="stat">
                  <div className="stat-title">Your private placement</div>
                  <div className="stat-value">{data.viewer.privatePosition === null ? "—" : `#${data.viewer.privatePosition}`}</div>
                  <div className="stat-desc">
                    {data.viewer.privatePosition === null
                      ? "No result in this window"
                      : `of ${data.participantCount} · only you see this`}
                  </div>
                </div>
              </div>

              <section className="ranking-section" aria-labelledby="public-recall-ranking-title">
                <div className="ranking-section-heading">
                  <div>
                    <p>{data.period === "today" ? "Today’s public Recall board" : "Seven-day public Recall board"}</p>
                    <h2 id="public-recall-ranking-title">
                      {data.period === "today"
                        ? "Points first. Faster valid recall breaks ties."
                        : "Total memory points reward showing up."}
                    </h2>
                  </div>
                  <span>Top 50 · server ordered</span>
                </div>
                <RecallRankingRows entries={data.entries} period={data.period} />
              </section>
            </>
          )}

          <section className="ranking-profile card card-border" aria-labelledby="recall-ranking-profile-title">
            <div className="card-body">
              <div>
                <p className="ranking-eyebrow">Your separate Recall choice</p>
                <h2 id="recall-ranking-profile-title" className="card-title">Public only when you say so.</h2>
                <p>
                  Vexle uses one public display name across ranking boards, but Draw and Recall
                  visibility are independent. Changing the name changes it anywhere you are public.
                </p>
              </div>
              <div className="ranking-profile-controls">
                <label htmlFor="recall-ranking-display-name">Public display name</label>
                <input
                  id="recall-ranking-display-name"
                  className="input w-full"
                  type="text"
                  minLength={3}
                  maxLength={20}
                  autoComplete="off"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  disabled={isSaving || !data.viewer.completedToday}
                />
                <label className="ranking-opt-in">
                  <input
                    className="checkbox"
                    type="checkbox"
                    checked={joinPublicBoard}
                    onChange={(event) => setJoinPublicBoard(event.target.checked)}
                    disabled={isSaving || (!data.viewer.completedToday && !data.viewer.visible)}
                  />
                  <span>Show this name and my Daily Recall ranking publicly. Draw visibility does not change.</span>
                </label>
                <button
                  className="btn"
                  type="button"
                  disabled={
                    isSaving
                    || (joinPublicBoard
                      ? !data.viewer.completedToday || displayName.trim().length < 3
                      : !data.viewer.visible)
                  }
                  onClick={() => void saveProfile()}
                >
                  {isSaving
                    ? "Saving…"
                    : joinPublicBoard
                      ? "Save Recall choice"
                      : data.viewer.visible
                        ? "Leave Recall ranking"
                        : "Recall ranking is private"}
                </button>
              </div>
              {!data.viewer.completedToday && !data.viewer.visible && (
                <div className="alert ranking-profile-message" role="note">
                  Complete today&apos;s Daily Recall before joining. An existing public entry can always be removed.
                </div>
              )}
              {profileMessage && <div className="alert ranking-profile-message" role="status">{profileMessage}</div>}
              <p className="ranking-privacy-footnote">
                Leaving removes every Recall row immediately without deleting private runs or changing Draw ranking visibility.
              </p>
            </div>
          </section>
        </div>
      )}
    </section>
  );
}
