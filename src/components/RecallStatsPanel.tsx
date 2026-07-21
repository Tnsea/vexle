"use client";

import Link from "next/link";

import { RecallDeepAnalysisPanel } from "@/components/RecallDeepAnalysisPanel";
import { LongTermStatsTrends } from "@/components/LongTermStatsTrends";
import { RecallStatsShareCenter } from "@/components/RecallStatsShareCenter";
import { StatsTabBar } from "@/components/StatsTabBar";
import { TrainingGoalPanel } from "@/components/TrainingGoalPanel";
import type {
  RecallStatsDashboard,
  RecallStatsDayPoint,
  RecallStatsModeFilter,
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
  if (change > 0) return `↑ ${change} points vs previous`;
  if (change < 0) return `↓ ${Math.abs(change)} points vs previous`;
  return "No change vs previous";
}

function dayDescription(point: RecallStatsDayPoint) {
  if (point.completedRuns === 0) return `${formatDate(point.dateKey)}: no Recall run`;
  return `${formatDate(point.dateKey)}: best ${point.bestPoints} points out of 450, average ${point.averagePoints} across ${point.completedRuns} ${point.completedRuns === 1 ? "run" : "runs"}`;
}

export function RecallStatsPanel({
  dashboard,
  isLoading,
  error,
  onModeChange,
  onRecallModeChange,
}: {
  dashboard: RecallStatsDashboard;
  isLoading: boolean;
  error: string;
  onModeChange: (mode: StatsModeFilter) => void;
  onRecallModeChange: (mode: RecallStatsModeFilter) => void;
}) {
  const recentPlayed = dashboard.recent30Days
    .filter((point) => point.completedRuns > 0)
    .slice(-7)
    .reverse();
  const chartBest = Math.max(0, ...dashboard.recent30Days.map((point) => point.bestPoints ?? 0));
  const familyTabs = [
    { key: "all", label: "Draw", count: dashboard.modes.find((mode) => mode.key === "all")?.count ?? 0, available: true },
    { key: "recall", label: "Recall", count: dashboard.modes.find((mode) => mode.key === "recall")?.count ?? 0, available: true },
    { key: "build", label: "Build", count: dashboard.modes.find((mode) => mode.key === "build")?.count ?? 0, available: true },
  ];

  return (
    <section className="stats-dashboard" aria-busy={isLoading}>
      <header className="stats-hero">
        <div>
          <p className="stats-kicker">Your Recall / this browser</p>
          <h1>Three flashes, one honest memory record.</h1>
          <p>
            Recall stays on its own 0–450 scale. Daily streaks use UTC; Practice and Pack runs
            never inflate them.
          </p>
        </div>
        <div className="stats-hero-actions">
          <div className="stats-grade-sticker recall-rank-sticker" aria-label={`Best Recall Rank ${dashboard.overview.bestRank ?? "not available"}`}>
            <span>Best Recall Rank</span>
            <strong>{dashboard.overview.bestRank ?? "—"}</strong>
            <small>
              {dashboard.overview.bestPoints === null
                ? "Complete a run to set your first Rank"
                : `${dashboard.overview.bestPoints}/450 best in this view`}
            </small>
          </div>
          <RecallStatsShareCenter dashboard={dashboard} disabled={isLoading} />
          <Link className="ghost-button stats-play-link" href="/?mode=recall">Play Recall</Link>
          <Link className="ghost-button stats-play-link" href="/rankings/recall/">Recall ranking</Link>
        </div>
      </header>

      <div className="stats-family-filter">
        <StatsTabBar label="Stats family" tabs={familyTabs} activeKey="recall" controlsId="stats-panel-recall" className="stats-family-tabs" onChange={(key) => onModeChange(key as StatsModeFilter)} />
        <StatsTabBar label="Recall stats scope" tabs={dashboard.recallModes} activeKey={dashboard.activeRecallMode} controlsId="stats-panel-recall" className="stats-scope-tabs" onChange={(key) => onRecallModeChange(key as RecallStatsModeFilter)} />
        {isLoading && <span className="stats-updating">Updating…</span>}
      </div>

      <div id="stats-panel-recall" role="tabpanel" className={isLoading ? "stats-content is-updating" : "stats-content"}>
        {error && <p className="stats-inline-error" role="status">{error} Showing the last loaded view.</p>}

        <div className="stats stats-horizontal visitor-overview-stats" aria-label="Recall overview">
          <div className="stat">
            <div className="stat-title">Completed runs</div>
            <div className="stat-value">{dashboard.overview.completedRuns}</div>
            <div className="stat-desc">Three-round results</div>
          </div>
          <div className="stat">
            <div className="stat-title">Best</div>
            <div className="stat-value">{dashboard.overview.bestPoints === null ? "—" : `${dashboard.overview.bestPoints}/450`}</div>
            <div className="stat-desc">Highest server total</div>
          </div>
          <div className="stat">
            <div className="stat-title">Average</div>
            <div className="stat-value">{dashboard.overview.averagePoints === null ? "—" : `${dashboard.overview.averagePoints}/450`}</div>
            <div className="stat-desc">Runs in this view</div>
          </div>
          <div className="stat">
            <div className="stat-title">Current streak</div>
            <div className="stat-value">{dashboard.overview.currentDailyStreak}</div>
            <div className="stat-desc">Daily Recall only</div>
          </div>
          <div className="stat">
            <div className="stat-title">Longest streak</div>
            <div className="stat-value">{dashboard.overview.longestDailyStreak}</div>
            <div className="stat-desc">Best Daily Recall run</div>
          </div>
        </div>

        <section className="stats-section" aria-labelledby="recall-period-summary-title">
          <div className="stats-section-heading">
            <div><p>Performance windows</p><h2 id="recall-period-summary-title">Average memory points, always out of 450.</h2></div>
            <span>Each completed run counts once</span>
          </div>
          <div className="stats stats-horizontal period-summary-stats">
            {dashboard.periods.map((period) => (
              <div className="stat" key={period.key}>
                <div className="stat-title">{period.label}</div>
                <div className="stat-value">{period.averagePoints === null ? "—" : `${period.averagePoints}/450`}</div>
                <div className="stat-desc">
                  {period.completedRuns} {period.completedRuns === 1 ? "run" : "runs"}
                  {period.key !== "all-time" && <><br />{trendText(period.changePoints)}</>}
                </div>
              </div>
            ))}
          </div>
        </section>

        <LongTermStatsTrends trend={dashboard.longTerm} />

        <section className="stats-section stats-trend-section" aria-labelledby="recall-trend-title">
          <div className="stats-section-heading">
            <div><p>Last 30 UTC days</p><h2 id="recall-trend-title">Your strongest Recall total each day.</h2></div>
            <span>Scale · 0–450 points</span>
          </div>
          <figure className="stats-trend-figure recall-trend-figure">
            <figcaption className="sr-only">
              Thirty-day Recall points chart. {dashboard.recent30Days.filter((day) => day.completedRuns > 0).length} active days; highest total {chartBest} points out of 450.
            </figcaption>
            <div className="overflow-x-auto stats-chart-scroll">
              <div className="stats-chart" aria-hidden="true">
                <span className="chart-scale chart-scale-top">450</span>
                <span className="chart-scale chart-scale-mid">225</span>
                <span className="chart-scale chart-scale-bottom">0</span>
                <div className="stats-chart-bars">
                  {dashboard.recent30Days.map((point, index) => (
                    <div className="stats-chart-day" key={point.dateKey}>
                      <div className="stats-chart-track">
                        <span
                          className="is-recall"
                          style={{ height: `${Math.max(point.bestPoints === null ? 0 : (point.bestPoints / 450) * 100, point.completedRuns > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                      <time dateTime={point.dateKey}>{index % 5 === 0 || index === 29 ? point.dateKey.slice(8) : ""}</time>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <ul className="sr-only" aria-label="Thirty-day Recall points data">
              {dashboard.recent30Days.map((point) => <li key={point.dateKey}>{dayDescription(point)}</li>)}
            </ul>
          </figure>
        </section>

        <div className="stats-lower-grid recall-stats-lower-grid">
          <section className="stats-section stats-week-section" aria-labelledby="recall-week-title">
            <div className="stats-section-heading">
              <div><p>This UTC week</p><h2 id="recall-week-title">Show up, one memory run at a time.</h2></div>
              <span>{dashboard.currentWeek.completedDays}/{dashboard.currentWeek.elapsedDays} elapsed days</span>
            </div>
            <TrainingGoalPanel
              goal={dashboard.weeklyGoal}
              elapsedDays={dashboard.currentWeek.elapsedDays}
              editable={dashboard.activeRecallMode !== "archive"}
              viewLabel={
                dashboard.recallModes.find((mode) => mode.key === dashboard.activeRecallMode)?.label ??
                "Recall"
              }
            />
            <div className="stats-week-grid">
              {dashboard.currentWeek.days.map((day) => (
                <div key={day.dateKey} className={`stats-week-day${day.completedRuns > 0 ? " is-complete" : ""}${day.isFuture ? " is-future" : ""}${day.isToday ? " is-today" : ""}`}>
                  <span>{dayName(day.dateKey)}</span>
                  <time dateTime={day.dateKey} aria-current={day.isToday ? "date" : undefined}>{day.dateKey.slice(8)}</time>
                  <strong>{day.completedRuns > 0 ? `${day.bestPoints}/450` : day.isFuture ? "Upcoming" : "No run"}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="stats-section recall-rank-distribution" aria-labelledby="recall-rank-distribution-title">
            <div className="stats-section-heading"><div><p>Personal history</p><h2 id="recall-rank-distribution-title">Recall Rank distribution.</h2></div></div>
            <ul className="list">
              {dashboard.rankDistribution.map((entry) => (
                <li className="list-row" key={entry.rank}>
                  <div className="list-col-grow"><strong>{entry.rank}</strong><small>{entry.minimumPoints}–{entry.maximumPoints} points</small></div>
                  <span>{entry.count} · {entry.percent}% of runs</span>
                </li>
              ))}
            </ul>
          </section>

          <section className="stats-section stats-recent-section" aria-labelledby="recall-recent-title">
            <div className="stats-section-heading"><div><p>Recent detail</p><h2 id="recall-recent-title">The last seven active days.</h2></div></div>
            {recentPlayed.length ? (
              <div className="overflow-x-auto stats-table-wrap">
                <table className="table table-sm">
                  <thead><tr><th>Date</th><th>Best</th><th>Average</th><th>Runs</th></tr></thead>
                  <tbody>
                    {recentPlayed.map((point) => (
                      <tr key={point.dateKey}><th scope="row">{formatDate(point.dateKey)}</th><td>{point.bestPoints}/450</td><td>{point.averagePoints}/450</td><td>{point.completedRuns}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="stats-empty"><strong>No Recall runs in this view yet.</strong><p>Complete Daily, Practice, Pack, or Archive Recall and it will appear here automatically.</p></div>
            )}
          </section>
        </div>

        <RecallDeepAnalysisPanel mode={dashboard.activeRecallMode} />
      </div>
    </section>
  );
}
