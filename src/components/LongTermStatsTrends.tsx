import type {
  LongTermStatsTrend,
  LongTermTrendMetric,
  LongTermTrendMonth,
} from "@/types/api";

function formatMonth(dateKey: string, includeYear = false) {
  return new Date(`${dateKey}T00:00:00.000Z`).toLocaleDateString("en-US", {
    month: "short",
    year: includeYear ? "2-digit" : undefined,
    timeZone: "UTC",
  });
}

function formatMetric(value: number | null, metric: LongTermTrendMetric) {
  if (value === null) return "—";
  const formatted = metric.precision === 1 ? value.toFixed(1).replace(/\.0$/, "") : String(value);
  if (metric.unit === "percent") return `${formatted}%`;
  if (metric.unit === "points") return `${formatted}/${metric.maximum}`;
  return formatted;
}

function formatChange(trend: LongTermStatsTrend) {
  const change = trend.rolling90.change;
  if (change === null) return { value: "—", detail: "Needs activity in both 90-day windows" };
  const prefix = change > 0 ? "+" : "";
  const suffix = trend.primaryMetric.unit === "percent" ? " pp" : " points";
  return {
    value: `${prefix}${change}${suffix}`,
    detail: change === 0 ? "No change versus the prior 90 days" : "Versus the prior 90 days",
  };
}

function scopeLabel(trend: LongTermStatsTrend) {
  if (trend.scope === "all") return "all activity";
  if (trend.scope === "packs") return "Pack activity";
  if (trend.scope === "archive") {
    const family = trend.family[0]!.toUpperCase() + trend.family.slice(1);
    return `Archive ${family}`;
  }
  return `${trend.scope[0]!.toUpperCase()}${trend.scope.slice(1)} activity`;
}

function completedLabel(trend: LongTermStatsTrend, count: number) {
  const noun = trend.family === "draw" ? "play" : "run";
  return `${count} ${count === 1 ? noun : `${noun}s`}`;
}

function monthMetricDescription(trend: LongTermStatsTrend, month: LongTermTrendMonth) {
  if (month.completed === 0) return `${formatMonth(month.startsOn, true)}: no activity`;
  return `${formatMonth(month.startsOn, true)}: ${completedLabel(trend, month.completed)}, ${month.activeDays} active ${month.activeDays === 1 ? "day" : "days"}, ${trend.primaryMetric.label.toLowerCase()} ${formatMetric(month.primary, trend.primaryMetric)}, ${trend.secondaryMetric.label.toLowerCase()} ${formatMetric(month.secondary, trend.secondaryMetric)}`;
}

export function LongTermStatsTrends({ trend }: { trend: LongTermStatsTrend }) {
  const titleId = `long-term-${trend.family}-${trend.scope}-title`;
  const change = formatChange(trend);
  const yearOverYearAvailable = trend.yearOverYear.change !== null;
  const currentMonth = trend.months.at(-1);

  return (
    <section className="card card-border stats-long-term" aria-labelledby={titleId}>
      <div className="card-body">
        <div className="stats-section-heading stats-long-term-heading">
          <div>
            <p>Long view / twelve UTC months</p>
            <h2 id={titleId}>See whether the practice is carrying forward.</h2>
          </div>
          <span>{scopeLabel(trend)} · {trend.rulesVersion}</span>
        </div>

        {trend.coverage.totalCompleted === 0 && (
          <div className="alert alert-info alert-soft stats-long-term-empty" role="status">
            <span>
              No verified {trend.family === "draw" ? "plays" : "runs"} exist in this view yet. Months stay empty rather than implying a trend.
            </span>
          </div>
        )}

        <div className="stats stats-horizontal stats-long-term-summary" aria-label="Long-term comparison summary">
          <div className="stat">
            <div className="stat-title">Last 90 days</div>
            <div className="stat-value">{formatMetric(trend.rolling90.current.primary, trend.primaryMetric)}</div>
            <div className="stat-desc">{completedLabel(trend, trend.rolling90.current.completed)} · {trend.primaryMetric.label}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Prior 90 comparison</div>
            <div className="stat-value">{change.value}</div>
            <div className="stat-desc">{change.detail}</div>
          </div>
          <div className="stat">
            <div className="stat-title">Active months</div>
            <div className="stat-value">{trend.coverage.activeMonths}/12</div>
            <div className="stat-desc">Months with verified activity</div>
          </div>
        </div>

        <div className="stats-long-term-grid">
          <figure className="stats-long-term-chart">
            <figcaption>
              Monthly {trend.primaryMetric.label.toLowerCase()}. Quiet months remain visible.
            </figcaption>
            <div className="stats-long-term-bars" aria-hidden="true">
              {trend.months.map((month) => {
                const height = month.primary === null
                  ? 0
                  : Math.max(3, (month.primary / trend.primaryMetric.maximum) * 100);
                return (
                  <div className="stats-long-term-month" key={month.monthKey}>
                    <div className="stats-long-term-track">
                      <span className={`is-${trend.family}`} style={{ height: `${height}%` }} />
                    </div>
                    <time dateTime={month.monthKey}>{formatMonth(month.startsOn, month.startsOn.slice(5, 7) === "01")}</time>
                  </div>
                );
              })}
            </div>
            <ul className="sr-only" aria-label="Twelve-month trend data">
              {trend.months.map((month) => <li key={month.monthKey}>{monthMetricDescription(trend, month)}</li>)}
            </ul>
          </figure>

          <div className={`alert ${yearOverYearAvailable ? "alert-success" : "alert-info"} alert-soft stats-year-over-year`}>
            <div>
              <strong>Month-to-date, year over year</strong>
              {yearOverYearAvailable ? (
                <p>
                  {formatMetric(trend.yearOverYear.current.primary, trend.primaryMetric)} through {trend.yearOverYear.current.endsOn}, {trend.yearOverYear.change! > 0 ? "+" : ""}{trend.yearOverYear.change}{trend.primaryMetric.unit === "percent" ? " percentage points" : " points"} versus the same UTC dates last year.
                </p>
              ) : (
                <p>
                  A fair comparison needs verified activity in both {trend.yearOverYear.current.startsOn}–{trend.yearOverYear.current.endsOn} and the matching dates last year.
                </p>
              )}
              {currentMonth && <small>Current month: {completedLabel(trend, currentMonth.completed)} across {currentMonth.activeDays} active {currentMonth.activeDays === 1 ? "day" : "days"}.</small>}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto stats-long-term-table-wrap">
          <table className="table table-sm">
            <caption className="sr-only">Twelve-month private {trend.family} trend</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                <th scope="col">Completed</th>
                <th scope="col">Active days</th>
                <th scope="col">{trend.primaryMetric.label}</th>
                <th scope="col">{trend.secondaryMetric.label}</th>
              </tr>
            </thead>
            <tbody>
              {trend.months.map((month) => (
                <tr key={month.monthKey}>
                  <th scope="row"><time dateTime={month.monthKey}>{formatMonth(month.startsOn, true)}</time></th>
                  <td>{month.completed}</td>
                  <td>{month.activeDays}</td>
                  <td>{formatMetric(month.primary, trend.primaryMetric)}</td>
                  <td>{formatMetric(month.secondary, trend.secondaryMetric)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="stats-long-term-note">
          Private read only. These aggregates do not change goals, Growth, probability, guarantees, Archive Keys, Packs, Stickers, Trophies, sharing, or rankings.
        </p>
      </div>
    </section>
  );
}
