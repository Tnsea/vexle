"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

import { StatsShareCenter } from "@/components/StatsShareCenter";
import { RecallStatsPanel } from "@/components/RecallStatsPanel";
import { BuildStatsPanel } from "@/components/BuildStatsPanel";
import { LongTermStatsTrends } from "@/components/LongTermStatsTrends";
import { StatsTabBar } from "@/components/StatsTabBar";
import { TrainingGoalPanel } from "@/components/TrainingGoalPanel";
import type {
  ApiErrorResponse,
  BuildStatsModeFilter,
  BuildStatsResponse,
  RecallStatsModeFilter,
  RecallStatsResponse,
  StatsDayPoint,
  StatsModeFilter,
  StatsResponse,
} from "@/types/api";

interface StatsDashboardProps {
  initialData?: StatsResponse | RecallStatsResponse | BuildStatsResponse;
}

const modeFallbacks: Array<{
  key: StatsModeFilter;
  label: string;
  available: boolean;
}> = [
  { key: "all", label: "All Draw", available: true },
  { key: "daily", label: "Daily", available: true },
  { key: "practice", label: "Practice", available: true },
  { key: "recall", label: "Recall", available: true },
  { key: "build", label: "Build", available: true },
  { key: "packs", label: "Packs", available: true },
  { key: "archive", label: "Archive", available: true },
];

function formatDate(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

function dayName(dateKey: string) {
  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-US", {
    weekday: "short",
    timeZone: "UTC",
  });
}

function trendText(change: number | null) {
  if (change === null) return "No earlier comparison";
  if (change > 0) return `↑ ${change} points vs previous`;
  if (change < 0) return `↓ ${Math.abs(change)} points vs previous`;
  return "No change vs previous";
}

function dayDescription(point: StatsDayPoint) {
  if (point.plays === 0) return `${formatDate(point.dateKey)}: no play`;
  return `${formatDate(point.dateKey)}: best ${point.score} percent, average ${point.average} percent across ${point.plays} ${point.plays === 1 ? "play" : "plays"}`;
}

export function StatsDashboard({ initialData }: StatsDashboardProps) {
  const requestRef = useRef<AbortController | null>(null);
  const lastRequestRef = useRef<{
    mode: StatsModeFilter;
    recallMode: RecallStatsModeFilter;
    buildMode: BuildStatsModeFilter;
  }>({ mode: "all", recallMode: "all", buildMode: "all" });
  const [data, setData] = useState<StatsResponse | RecallStatsResponse | BuildStatsResponse | null>(initialData ?? null);
  const [activeMode, setActiveMode] = useState<StatsModeFilter>(
    initialData?.dashboard.activeMode ?? "all",
  );
  const [isLoading, setIsLoading] = useState(!initialData);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async (
    mode: StatsModeFilter,
    recallMode: RecallStatsModeFilter = "all",
    buildMode: BuildStatsModeFilter = "all",
  ) => {
    lastRequestRef.current = { mode, recallMode, buildMode };
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setIsLoading(true);
    setError("");
    try {
      const query = new URLSearchParams({ mode });
      if (mode === "recall") query.set("recallMode", recallMode);
      if (mode === "build") query.set("buildMode", buildMode);
      const response = await fetch(`/api/v1/stats/me?${query.toString()}`, {
        signal: controller.signal,
      });
      const body = (await response.json()) as StatsResponse | RecallStatsResponse | BuildStatsResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Stats could not be loaded.");
      }
      if (!controller.signal.aborted) {
        setData(body as StatsResponse | RecallStatsResponse | BuildStatsResponse);
        setActiveMode(mode);
        window.history.replaceState(null, "", mode === "all" ? "/stats/" : `/stats/?${query.toString()}`);
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(requestError instanceof Error ? requestError.message : "Stats could not be loaded.");
      }
    } finally {
      if (!controller.signal.aborted) setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!initialData) {
      const params = new URLSearchParams(window.location.search);
      const requestedMode = params.get("mode");
      const requestedRecallMode = params.get("recallMode");
      const requestedBuildMode = params.get("buildMode");
      const mode = modeFallbacks.some((option) => option.key === requestedMode)
        ? requestedMode as StatsModeFilter
        : "all";
      const recallMode: RecallStatsModeFilter =
        requestedRecallMode === "daily" ||
        requestedRecallMode === "practice" ||
        requestedRecallMode === "packs" ||
        requestedRecallMode === "archive"
          ? requestedRecallMode
          : "all";
      const buildMode: BuildStatsModeFilter =
        requestedBuildMode === "daily" ||
        requestedBuildMode === "practice" ||
        requestedBuildMode === "packs" ||
        requestedBuildMode === "archive"
          ? requestedBuildMode
          : "all";
      void loadDashboard(mode, recallMode, buildMode);
    }
    return () => requestRef.current?.abort();
  }, [initialData, loadDashboard]);

  const dashboard = data?.dashboard;
  const modeOptions = dashboard?.modes ?? modeFallbacks.map((mode) => ({ ...mode, count: 0 }));
  const familyOptions = [
    { key: "all", label: "Draw", count: modeOptions.find((mode) => mode.key === "all")?.count ?? 0, available: true },
    { key: "recall", label: "Recall", count: modeOptions.find((mode) => mode.key === "recall")?.count ?? 0, available: true },
    { key: "build", label: "Build", count: modeOptions.find((mode) => mode.key === "build")?.count ?? 0, available: true },
  ];
  const recentPlayed = dashboard?.kind === "draw"
    ? dashboard.recent30Days
        .filter((point) => point.plays > 0)
        .slice(-7)
        .reverse()
    : [];
  const chartBest = dashboard
    && dashboard.kind === "draw"
    ? Math.max(0, ...dashboard.recent30Days.map((point) => point.score ?? 0))
    : 0;

  if (!dashboard) {
    return (
      <section className="stats-dashboard" aria-busy={isLoading}>
        <header className="stats-hero">
          <div>
            <p className="stats-kicker">Your play / this browser</p>
            <h1>A clear record of what you remember.</h1>
            <p>
              Loading private Draw, Recall and Build progress saved for this browser.
            </p>
          </div>
        </header>
        {error ? (
          <div className="stats-error" role="alert">
            <strong>Stats are unavailable.</strong>
            <p>{error}</p>
            <button className="ghost-button" type="button" onClick={() => {
              const request = lastRequestRef.current;
              void loadDashboard(request.mode, request.recallMode, request.buildMode);
            }}>
              Try again
            </button>
          </div>
        ) : (
          <p className="stats-loading" aria-live="polite">Loading your anonymous results…</p>
        )}
      </section>
    );
  }

  if (dashboard.kind === "recall") {
    return (
      <RecallStatsPanel
        dashboard={dashboard}
        isLoading={isLoading}
        error={error}
        onModeChange={(mode) => void loadDashboard(mode)}
        onRecallModeChange={(mode) => void loadDashboard("recall", mode)}
      />
    );
  }

  if (dashboard.kind === "build") {
    return (
      <BuildStatsPanel
        dashboard={dashboard}
        isLoading={isLoading}
        error={error}
        onModeChange={(mode) => void loadDashboard(mode)}
        onBuildModeChange={(mode) => void loadDashboard("build", "all", mode)}
        onRetry={() => {
          const request = lastRequestRef.current;
          void loadDashboard(request.mode, request.recallMode, request.buildMode);
        }}
      />
    );
  }

  return (
    <section className="stats-dashboard" aria-busy={isLoading}>
      <header className="stats-hero">
        <div>
          <p className="stats-kicker">Your play / this browser</p>
          <h1>A clear record of what you remember.</h1>
          <p>
            Anonymous results from this browser only. Periods and streaks use UTC, matching the
            Daily reset.
          </p>
        </div>
        <div className="stats-hero-actions">
          <div
            className="stats-grade-sticker"
            aria-label={`All-time grade ${dashboard?.overview.grade ?? "not available"}`}
          >
            <span>All-time grade</span>
            <strong>{dashboard?.overview.grade ?? "—"}</strong>
            <small>
              {dashboard && dashboard.overview.drawn > 0
                ? `${dashboard.overview.best}% best in this view`
                : "Play to set your first grade"}
            </small>
          </div>
          {dashboard && <StatsShareCenter dashboard={dashboard} disabled={isLoading} />}
          <Link className="ghost-button stats-play-link" href="/">
            Play today&apos;s flag
          </Link>
        </div>
      </header>

      <div className="stats-family-filter">
        <StatsTabBar
          label="Stats family"
          tabs={familyOptions}
          activeKey="all"
          controlsId="stats-panel-draw"
          className="stats-family-tabs"
          onChange={(key) => void loadDashboard(key as StatsModeFilter)}
        />
        <StatsTabBar
          label="Draw stats scope"
          tabs={modeOptions.filter((mode) => mode.key === "all" || mode.key === "daily" || mode.key === "practice" || mode.key === "packs" || mode.key === "archive")}
          activeKey={activeMode}
          controlsId="stats-panel-draw"
          className="stats-scope-tabs"
          onChange={(key) => void loadDashboard(key as StatsModeFilter)}
        />
        {isLoading && <span className="stats-updating">Updating…</span>}
      </div>

      <div id="stats-panel-draw" role="tabpanel" className={isLoading ? "stats-content is-updating" : "stats-content"}>
          {error && (
            <p className="stats-inline-error" role="status">
              {error} Showing the last loaded view.
            </p>
          )}

          <div className="stats stats-horizontal visitor-overview-stats" aria-label="All-time overview">
            <div className="stat">
              <div className="stat-title">Drawn</div>
              <div className="stat-value">{dashboard.overview.drawn}</div>
              <div className="stat-desc">Results in this mode</div>
            </div>
            <div className="stat">
              <div className="stat-title">Best</div>
              <div className="stat-value">
                {dashboard.overview.drawn ? `${dashboard.overview.best}%` : "—"}
              </div>
              <div className="stat-desc">Highest server score</div>
            </div>
            <div className="stat">
              <div className="stat-title">Current streak</div>
              <div className="stat-value">{dashboard.overview.currentStreak}</div>
              <div className="stat-desc">Daily continuity</div>
            </div>
            <div className="stat">
              <div className="stat-title">Longest streak</div>
              <div className="stat-value">{dashboard.overview.longestStreak}</div>
              <div className="stat-desc">Best Daily run</div>
            </div>
            <div className="stat">
              <div className="stat-title">Stickers</div>
              <div className="stat-value">{dashboard.overview.stickers}</div>
              <div className="stat-desc">Distinct flags at 85%+</div>
            </div>
          </div>

          <section className="stats-section" aria-labelledby="period-summary-title">
            <div className="stats-section-heading">
              <div>
                <p>Performance windows</p>
                <h2 id="period-summary-title">Average score, without the guesswork.</h2>
              </div>
              <span>Each play counts once</span>
            </div>
            <div className="stats stats-horizontal period-summary-stats">
              {dashboard.periods.map((period) => (
                <div className="stat" key={period.key}>
                  <div className="stat-title">{period.label}</div>
                  <div className="stat-value">
                    {period.average === null ? "—" : `${period.average}%`}
                  </div>
                  <div className="stat-desc">
                    {period.played} {period.played === 1 ? "play" : "plays"}
                    {period.key !== "all-time" && <><br />{trendText(period.change)}</>}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <LongTermStatsTrends trend={dashboard.longTerm} />

          <section className="stats-section stats-trend-section" aria-labelledby="trend-title">
            <div className="stats-section-heading">
              <div>
                <p>Last 30 UTC days</p>
                <h2 id="trend-title">Your strongest result each day.</h2>
              </div>
              <span>Sticker line · 85%</span>
            </div>
            <figure className="stats-trend-figure">
              <figcaption className="sr-only">
                Thirty-day best-score chart. {dashboard.recent30Days.filter((day) => day.plays > 0).length}{" "}
                active days; highest score {chartBest} percent.
              </figcaption>
              <div className="overflow-x-auto stats-chart-scroll">
                <div className="stats-chart" aria-hidden="true">
                  <span className="chart-scale chart-scale-top">100</span>
                  <span className="chart-scale chart-scale-sticker">85</span>
                  <span className="chart-scale chart-scale-mid">50</span>
                  <span className="chart-scale chart-scale-bottom">0</span>
                  <div className="chart-sticker-line" />
                  <div className="stats-chart-bars">
                    {dashboard.recent30Days.map((point, index) => (
                      <div className="stats-chart-day" key={point.dateKey}>
                        <div className="stats-chart-track">
                          <span
                            className={point.score !== null && point.score >= 85 ? "is-sticker" : undefined}
                            style={{ height: `${Math.max(point.score ?? 0, point.plays > 0 ? 2 : 0)}%` }}
                          />
                        </div>
                        <time dateTime={point.dateKey}>
                          {index % 5 === 0 || index === 29 ? point.dateKey.slice(8) : ""}
                        </time>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
              <ul className="sr-only" aria-label="Thirty-day score data">
                {dashboard.recent30Days.map((point) => <li key={point.dateKey}>{dayDescription(point)}</li>)}
              </ul>
            </figure>
          </section>

          <div className="stats-lower-grid">
            <section className="stats-section stats-week-section" aria-labelledby="week-title">
              <div className="stats-section-heading">
                <div>
                  <p>This UTC week</p>
                  <h2 id="week-title">Show up, one day at a time.</h2>
                </div>
                <span>
                  {dashboard.currentWeek.completedDays}/{dashboard.currentWeek.elapsedDays} elapsed days
                </span>
              </div>
              <TrainingGoalPanel
                goal={dashboard.weeklyGoal}
                elapsedDays={dashboard.currentWeek.elapsedDays}
                viewLabel={
                  dashboard.modes.find((mode) => mode.key === dashboard.activeMode)?.label ??
                  "Draw"
                }
              />
              <div className="stats-week-grid">
                {dashboard.currentWeek.days.map((day) => (
                  <div
                    key={day.dateKey}
                    className={`stats-week-day${day.plays > 0 ? " is-complete" : ""}${
                      day.isFuture ? " is-future" : ""
                    }${day.isToday ? " is-today" : ""}`}
                  >
                    <span>{dayName(day.dateKey)}</span>
                    <time dateTime={day.dateKey} aria-current={day.isToday ? "date" : undefined}>
                      {day.dateKey.slice(8)}
                    </time>
                    <strong>
                      {day.plays > 0 ? `${day.score}%` : day.isFuture ? "Upcoming" : "No play"}
                    </strong>
                  </div>
                ))}
              </div>
            </section>

            <section className="stats-section stats-recent-section" aria-labelledby="recent-title">
              <div className="stats-section-heading">
                <div>
                  <p>Recent detail</p>
                  <h2 id="recent-title">The last seven active days.</h2>
                </div>
              </div>
              {recentPlayed.length > 0 ? (
                <div className="overflow-x-auto stats-table-wrap">
                  <table className="table table-sm">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Best</th>
                        <th>Average</th>
                        <th>Plays</th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentPlayed.map((point) => (
                        <tr key={point.dateKey}>
                          <th scope="row">{formatDate(point.dateKey)}</th>
                          <td>{point.score === null ? "—" : `${point.score}%`}</td>
                          <td>{point.average === null ? "—" : `${point.average}%`}</td>
                          <td>{point.plays}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="stats-empty">
                  <strong>No results in this view yet.</strong>
                  <p>Complete a Daily or Practice flag and it will appear here automatically.</p>
                </div>
              )}
            </section>
          </div>

      </div>
    </section>
  );
}
