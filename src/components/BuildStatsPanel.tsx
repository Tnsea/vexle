"use client";

import Link from "next/link";

import { BuildStatsHistory } from "@/components/BuildStatsHistory";
import { BuildStatsShareCenter } from "@/components/BuildStatsShareCenter";
import { LongTermStatsTrends } from "@/components/LongTermStatsTrends";
import { StatsTabBar } from "@/components/StatsTabBar";
import { TrainingGoalPanel } from "@/components/TrainingGoalPanel";
import type {
  BuildStatsDashboard,
  BuildStatsDayPoint,
  BuildStatsModeFilter,
  StatsModeFilter,
} from "@/types/api";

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
  if (change > 0) return `↑ ${change} pp vs previous`;
  if (change < 0) return `↓ ${Math.abs(change)} pp vs previous`;
  return "No change vs previous";
}

function dayDescription(point: BuildStatsDayPoint) {
  if (point.completedRuns === 0) return `${formatDate(point.dateKey)}: no completed Build`;
  return `${formatDate(point.dateKey)}: ${point.wins} of ${point.completedRuns} solved, ${point.winRate} percent solve rate, ${point.averageAttempts} average attempts, ${point.averageBestScore} average best score out of 100`;
}

function scopedBuildLabel(mode: BuildStatsModeFilter) {
  if (mode === "all") return "a Daily, Practice, Pack, or Archive";
  if (mode === "packs") return "a Pack";
  if (mode === "archive") return "an Archive";
  return `a ${mode[0]!.toUpperCase()}${mode.slice(1)}`;
}

export function BuildStatsPanel({
  dashboard,
  isLoading,
  error,
  onModeChange,
  onBuildModeChange,
  onRetry,
}: {
  dashboard: BuildStatsDashboard;
  isLoading: boolean;
  error: string;
  onModeChange: (mode: StatsModeFilter) => void;
  onBuildModeChange: (mode: BuildStatsModeFilter) => void;
  onRetry?: () => void;
}) {
  const familyTabs = [
    {
      key: "all",
      label: "Draw",
      count: dashboard.modes.find((mode) => mode.key === "all")?.count ?? 0,
      available: true,
    },
    {
      key: "recall",
      label: "Recall",
      count: dashboard.modes.find((mode) => mode.key === "recall")?.count ?? 0,
      available: true,
    },
    {
      key: "build",
      label: "Build",
      count: dashboard.modes.find((mode) => mode.key === "build")?.count ?? 0,
      available: true,
    },
  ];
  const recentPlayed = dashboard.recent30Days
    .filter((point) => point.completedRuns > 0)
    .slice(-7)
    .reverse();

  return (
    <section className="stats-dashboard build-stats-dashboard" aria-busy={isLoading}>
      <header className="stats-hero">
        <div>
          <p className="stats-kicker">Your Classic Build / this browser</p>
          <h1>Six tries, one clearer way to build.</h1>
          <p>
            Verified completed runs from this browser only. Daily dates and performance windows use UTC.
          </p>
        </div>
        <div className="stats-hero-actions">
          <div className="stats-grade-sticker" aria-label={`Build solve rate ${dashboard.overview.winRate ?? "not available"}`}>
            <span>Solve rate</span>
            <strong>{dashboard.overview.winRate === null ? "—" : `${dashboard.overview.winRate}%`}</strong>
            <small>{dashboard.overview.completedRuns ? `${dashboard.overview.wins}/${dashboard.overview.completedRuns} completed runs solved` : "Complete a Build to set your baseline"}</small>
          </div>
          <BuildStatsShareCenter dashboard={dashboard} disabled={isLoading} />
          <Link className="ghost-button stats-play-link" href="/?mode=build">Play today&apos;s Build</Link>
        </div>
      </header>

      <div className="stats-family-filter" aria-label="Stats navigation">
        <StatsTabBar
          label="Stats family"
          tabs={familyTabs}
          activeKey="build"
          controlsId="stats-panel-build"
          className="stats-family-tabs"
          onChange={(key) => onModeChange(key as StatsModeFilter)}
        />
        <StatsTabBar
          label="Build stats scope"
          tabs={dashboard.buildModes}
          activeKey={dashboard.activeBuildMode}
          controlsId="stats-panel-build"
          className="stats-scope-tabs"
          onChange={(key) => onBuildModeChange(key as BuildStatsModeFilter)}
        />
        {isLoading && <span className="stats-updating">Updating…</span>}
      </div>

      <div id="stats-panel-build" role="tabpanel" className={isLoading ? "stats-content is-updating" : "stats-content"}>
        {error && (
          <div className="stats-inline-error" role="status">
            <span>{error} Showing the last loaded view.</span>
            {onRetry && (
              <button className="ghost-button" type="button" disabled={isLoading} onClick={onRetry}>
                Try again
              </button>
            )}
          </div>
        )}

        <div className="stats stats-horizontal visitor-overview-stats build-overview-stats" aria-label="Build overview">
          <div className="stat"><div className="stat-title">Completed</div><div className="stat-value">{dashboard.overview.completedRuns}</div><div className="stat-desc">Verified runs in this scope</div></div>
          <div className="stat"><div className="stat-title">Solved</div><div className="stat-value">{dashboard.overview.wins}</div><div className="stat-desc">Finished at 100</div></div>
          <div className="stat"><div className="stat-title">Solve rate</div><div className="stat-value">{dashboard.overview.winRate === null ? "—" : `${dashboard.overview.winRate}%`}</div><div className="stat-desc">Wins / completed runs</div></div>
          <div className="stat"><div className="stat-title">Average tries</div><div className="stat-value">{dashboard.overview.averageAttempts ?? "—"}</div><div className="stat-desc">Across all completed runs</div></div>
          <div className="stat"><div className="stat-title">Average best</div><div className="stat-value">{dashboard.overview.averageBestScore === null ? "—" : `${dashboard.overview.averageBestScore}/100`}</div><div className="stat-desc">Best attempt per run</div></div>
          <div className="stat"><div className="stat-title">First-try solves</div><div className="stat-value">{dashboard.overview.firstTryWins}</div><div className="stat-desc">Solved on attempt one</div></div>
        </div>

        <section className="stats-section" aria-labelledby="build-period-title">
          <div className="stats-section-heading">
            <div><p>Performance windows</p><h2 id="build-period-title">Solve rate, with attempts kept in context.</h2></div>
            <span>Each completed run counts once</span>
          </div>
          <div className="stats stats-horizontal period-summary-stats">
            {dashboard.periods.map((period) => (
              <div className="stat" key={period.key}>
                <div className="stat-title">{period.label}</div>
                <div className="stat-value">{period.winRate === null ? "—" : `${period.winRate}%`}</div>
                <div className="stat-desc">
                  {period.wins}/{period.completedRuns} solved · {period.averageAttempts ?? "—"} avg tries
                  {period.key !== "all-time" && <><br />{trendText(period.changeWinRate)}</>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <LongTermStatsTrends trend={dashboard.longTerm} />

        <section className="stats-section stats-trend-section" aria-labelledby="build-trend-title">
          <div className="stats-section-heading">
            <div><p>Last 30 UTC days</p><h2 id="build-trend-title">Daily solve rate, without hiding the quiet days.</h2></div>
            <span>Scale · 0–100% solved</span>
          </div>
          <figure className="stats-trend-figure build-trend-figure">
            <figcaption className="sr-only">Thirty-day Build solve-rate chart with {dashboard.recent30Days.filter((day) => day.completedRuns > 0).length} active days.</figcaption>
            <div className="overflow-x-auto stats-chart-scroll">
              <div className="stats-chart" aria-hidden="true">
                <span className="chart-scale chart-scale-top">100</span>
                <span className="chart-scale chart-scale-mid">50</span>
                <span className="chart-scale chart-scale-bottom">0</span>
                <div className="stats-chart-bars">
                  {dashboard.recent30Days.map((point, index) => (
                    <div className="stats-chart-day" key={point.dateKey}>
                      <div className="stats-chart-track"><span className="is-build" style={{ height: `${Math.max(point.winRate ?? 0, point.completedRuns > 0 ? 2 : 0)}%` }} /></div>
                      <time dateTime={point.dateKey}>{index % 5 === 0 || index === 29 ? point.dateKey.slice(8) : ""}</time>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <ul className="sr-only" aria-label="Thirty-day Build data">{dashboard.recent30Days.map((point) => <li key={point.dateKey}>{dayDescription(point)}</li>)}</ul>
          </figure>
        </section>

        <div className="stats-lower-grid build-stats-lower-grid">
          <section className="stats-section stats-week-section" aria-labelledby="build-week-title">
            <div className="stats-section-heading">
              <div><p>This UTC week</p><h2 id="build-week-title">Complete a Build, whether it solves or teaches.</h2></div>
              <span>{dashboard.currentWeek.completedDays}/{dashboard.currentWeek.elapsedDays} elapsed days</span>
            </div>
            <TrainingGoalPanel
              goal={dashboard.weeklyGoal}
              elapsedDays={dashboard.currentWeek.elapsedDays}
              editable={dashboard.activeBuildMode !== "archive"}
              viewLabel={
                dashboard.buildModes.find((mode) => mode.key === dashboard.activeBuildMode)?.label ??
                "Build"
              }
            />
            <div className="stats-week-grid">
              {dashboard.currentWeek.days.map((day) => (
                <div key={day.dateKey} className={`stats-week-day${day.completedRuns > 0 ? " is-complete" : ""}${day.isFuture ? " is-future" : ""}${day.isToday ? " is-today" : ""}`}>
                  <span>{dayName(day.dateKey)}</span>
                  <time dateTime={day.dateKey} aria-current={day.isToday ? "date" : undefined}>{day.dateKey.slice(8)}</time>
                  <strong>{day.completedRuns > 0 ? `${day.wins}/${day.completedRuns} solved` : day.isFuture ? "Upcoming" : "No run"}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="stats-section build-attempt-distribution" aria-labelledby="build-attempt-title">
            <div className="stats-section-heading"><div><p>Attempt distribution</p><h2 id="build-attempt-title">Where the answer came together.</h2></div></div>
            <ul className="list">
              {dashboard.attemptDistribution.map((entry) => (
                <li className="list-row" key={entry.key}>
                  <div className="list-col-grow"><strong>{entry.label}</strong><small>{entry.status === "failed" ? "All six attempts used" : `Won on attempt ${entry.attempts}`}</small></div>
                  <span>{entry.count} · {entry.percent}%</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="stats-section stats-recent-section build-recent-section" aria-labelledby="build-recent-title">
            <div className="stats-section-heading"><div><p>Recent activity</p><h2 id="build-recent-title">The last seven active days.</h2></div></div>
            {recentPlayed.length ? (
              <>
                <div className="overflow-x-auto stats-table-wrap build-recent-table">
                  <table className="table table-sm"><thead><tr><th>Date</th><th>Solved</th><th>Completed</th><th>Avg tries</th><th>Avg best</th></tr></thead><tbody>
                    {recentPlayed.map((point) => <tr key={point.dateKey}><th scope="row">{formatDate(point.dateKey)}</th><td>{point.wins}</td><td>{point.completedRuns}</td><td>{point.averageAttempts}</td><td>{point.averageBestScore}/100</td></tr>)}
                  </tbody></table>
                </div>
                <ul className="list build-recent-list" aria-label="Recent active Build days">
                  {recentPlayed.map((point) => <li className="list-row" key={point.dateKey}><div className="list-col-grow"><strong>{formatDate(point.dateKey)} · {point.wins}/{point.completedRuns} solved</strong><small>{point.averageAttempts} avg tries · {point.averageBestScore}/100 avg best</small></div></li>)}
                </ul>
              </>
            ) : <div className="stats-empty"><strong>No completed Builds in this view yet.</strong><p>Complete {scopedBuildLabel(dashboard.activeBuildMode)} Classic Build to start this view.</p></div>}
          </section>
        </div>

        <BuildStatsHistory mode={dashboard.activeBuildMode} />
      </div>
    </section>
  );
}
