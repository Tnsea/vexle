"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type {
  ApiErrorResponse,
  RecallAnalysisHistoryRun,
  RecallAnalysisResponse,
  RecallStatsModeFilter,
} from "@/types/api";

type AnalysisView = "rounds" | "flags" | "packs" | "history";

const ANALYSIS_PAGE_SIZE = 8;

const viewLabels: Record<AnalysisView, string> = {
  rounds: "By round",
  flags: "By flag",
  packs: "By Pack",
  history: "Run history",
};
const analysisViews = Object.keys(viewLabels) as AnalysisView[];

function formatPercent(value: number | null) {
  return value === null ? "—" : `${value}%`;
}

function formatResponse(value: number | null) {
  if (value === null) return "—";
  if (value < 1_000) return `${value} ms`;
  return `${(value / 1_000).toFixed(value < 10_000 ? 1 : 0)} s`;
}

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

function modeLabel(run: RecallAnalysisHistoryRun) {
  if (run.mode === "daily") return "Daily Recall";
  if (run.mode === "archive") return "Archive Recall";
  if (run.mode === "pack") return run.packTitle ?? "Pack Recall";
  return "Practice Recall";
}

function HistoryRoundTable({ run }: { run: RecallAnalysisHistoryRun }) {
  return (
    <>
      <div className="overflow-x-auto recall-analysis-table-wrap">
        <table className="table table-sm recall-analysis-table">
          <thead>
            <tr>
              <th>Round</th>
              <th>Flag</th>
              <th>Points</th>
              <th>Accuracy</th>
              <th>Memory</th>
              <th>Response</th>
              <th>Shape</th>
            </tr>
          </thead>
          <tbody>
            {run.rounds.map((round) => (
              <tr key={round.round}>
                <th scope="row">{round.round} · {round.difficulty}</th>
                <td>{round.country}</td>
                <td>{round.points}/{round.maxPoints}</td>
                <td>{round.accuracy}%</td>
                <td>{round.memoryStrength}%</td>
                <td>{formatResponse(round.responseMs)}</td>
                <td>{round.shapeCorrect ? "Correct" : "Changed"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="list recall-analysis-mobile-list" aria-label={`${modeLabel(run)} round detail`}>
        {run.rounds.map((round) => (
          <li className="list-row" key={round.round}>
            <div className="list-col-grow">
              <strong>Round {round.round} · {round.country}</strong>
              <small>{round.difficulty} · {round.points}/{round.maxPoints} points</small>
            </div>
            <span>{round.accuracy}% accuracy</span>
            <small>{round.memoryStrength}% memory · {formatResponse(round.responseMs)} · Shape {round.shapeCorrect ? "correct" : "changed"}</small>
          </li>
        ))}
      </ul>
    </>
  );
}

export function RecallDeepAnalysisPanel({ mode }: { mode: RecallStatsModeFilter }) {
  const requestRef = useRef<AbortController | null>(null);
  const analysisTitleRef = useRef<HTMLHeadingElement | null>(null);
  const paginationStatusRef = useRef<HTMLSpanElement | null>(null);
  const focusAfterLoadRef = useRef<"analysis" | "pagination" | null>(null);
  const [activeView, setActiveView] = useState<AnalysisView>("rounds");
  const [data, setData] = useState<RecallAnalysisResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const loadAnalysis = useCallback(async (cursor?: string, restoreFocus = false) => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    const loadingMore = Boolean(cursor);
    loadingMore ? setIsLoadingMore(true) : setIsLoading(true);
    try {
      const query = new URLSearchParams({ mode, limit: String(ANALYSIS_PAGE_SIZE) });
      if (cursor) query.set("cursor", cursor);
      const response = await fetch(`/api/v1/stats/recall/analysis?${query.toString()}`, {
        signal: controller.signal,
      });
      const body = (await response.json()) as RecallAnalysisResponse | ApiErrorResponse;
      if (!response.ok) {
        throw new Error((body as ApiErrorResponse).error?.message || "Recall analysis could not be loaded.");
      }
      if (controller.signal.aborted) return;
      const next = body as RecallAnalysisResponse;
      setError("");
      setData((current) => cursor && current
        ? { ...next, history: [...current.history, ...next.history] }
        : next);
      if (restoreFocus) {
        focusAfterLoadRef.current = cursor
          ? next.pagination.hasMore ? null : "pagination"
          : "analysis";
      }
    } catch (requestError) {
      if (!controller.signal.aborted) {
        setError(requestError instanceof Error ? requestError.message : "Recall analysis could not be loaded.");
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
        setIsLoadingMore(false);
      }
    }
  }, [mode]);

  useEffect(() => {
    setData(null);
    setError("");
    void loadAnalysis();
    return () => requestRef.current?.abort();
  }, [loadAnalysis]);

  useEffect(() => {
    if (isLoading || isLoadingMore || !focusAfterLoadRef.current) return;
    const target = focusAfterLoadRef.current;
    focusAfterLoadRef.current = null;
    if (target === "pagination") paginationStatusRef.current?.focus();
    else analysisTitleRef.current?.focus();
  }, [data, isLoading, isLoadingMore]);

  const panelId = "recall-analysis-panel";

  return (
    <section className="stats-section recall-analysis-section" aria-labelledby="recall-analysis-title" aria-busy={isLoading || isLoadingMore}>
      <div className="recall-analysis-heading">
        <div>
          <p>Private deep analysis</p>
          <h2 id="recall-analysis-title" ref={analysisTitleRef} tabIndex={-1}>See what held, what faded, and where to practise next.</h2>
          <p className="recall-analysis-privacy">
            Visible only to this browser or your linked recovery profile. Countries and exact response times stay out of public rankings and share cards.
          </p>
        </div>
        <span className="badge badge-outline recall-analysis-private-badge">Private · no rewards</span>
      </div>

      {isLoading && !data && <p className="stats-loading" role="status">Loading private Recall detail…</p>}

      {error && !data && (
        <div className="stats-error" role="alert">
          <strong>Private analysis is unavailable.</strong>
          <p>{error}</p>
          <button
            className={`btn btn-outline${isLoading ? " btn-disabled" : ""}`}
            type="button"
            aria-disabled={isLoading}
            onClick={() => { if (!isLoading) void loadAnalysis(undefined, true); }}
          >
            {isLoading ? "Retrying…" : "Try again"}
          </button>
        </div>
      )}

      {data && (
        <div className="recall-analysis-content">
          {error && (
            <div className="stats-inline-error recall-analysis-inline-error" role="alert">
              <span>{error} Your last loaded detail is still visible.</span>
              <button
                className={`btn btn-sm btn-outline${isLoading ? " btn-disabled" : ""}`}
                type="button"
                aria-disabled={isLoading}
                onClick={() => { if (!isLoading) void loadAnalysis(undefined, true); }}
              >
                {isLoading ? "Refreshing…" : "Refresh analysis"}
              </button>
            </div>
          )}

          <div className="stats stats-horizontal recall-analysis-summary" aria-label="Private Recall analysis overview">
            <div className="stat">
              <div className="stat-title">Analyzed runs</div>
              <div className="stat-value">{data.summary.analyzedRuns}</div>
              <div className="stat-desc">{data.summary.analyzedRounds} complete rounds</div>
            </div>
            <div className="stat">
              <div className="stat-title">Average accuracy</div>
              <div className="stat-value">{formatPercent(data.summary.averageAccuracy)}</div>
              <div className="stat-desc">Across every valid round</div>
            </div>
            <div className="stat">
              <div className="stat-title">Average memory</div>
              <div className="stat-value">{formatPercent(data.summary.averageMemoryStrength)}</div>
              <div className="stat-desc">Speed-adjusted strength</div>
            </div>
            <div className="stat">
              <div className="stat-title">Average response</div>
              <div className="stat-value">{formatResponse(data.summary.averageResponseMs)}</div>
              <div className="stat-desc">Private timing only</div>
            </div>
            <div className="stat">
              <div className="stat-title">Shape correct</div>
              <div className="stat-value">{formatPercent(data.summary.shapeCorrectPercent)}</div>
              <div className="stat-desc">First structure choice</div>
            </div>
          </div>

          {data.summary.excludedRuns > 0 && (
            <p className="recall-analysis-integrity-note" role="status">
              {data.summary.excludedRuns} incomplete or unverifiable {data.summary.excludedRuns === 1 ? "run was" : "runs were"} left out of this analysis.
            </p>
          )}

          <div className="recall-analysis-view-bar">
            <div className="tabs tabs-border recall-analysis-tabs" role="tablist" aria-label="Recall analysis dimension">
              {analysisViews.map((view) => (
                <button
                  key={view}
                  className={`tab${activeView === view ? " tab-active" : ""}`}
                  type="button"
                  role="tab"
                  id={`recall-analysis-tab-${view}`}
                  aria-selected={activeView === view}
                  aria-controls={panelId}
                  tabIndex={activeView === view ? 0 : -1}
                  onClick={() => setActiveView(view)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      setActiveView(view);
                      return;
                    }
                    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                      return;
                    }
                    event.preventDefault();
                    const currentIndex = analysisViews.indexOf(view);
                    const nextIndex = event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? analysisViews.length - 1
                        : (currentIndex + (event.key === "ArrowRight" ? 1 : -1) + analysisViews.length) % analysisViews.length;
                    const nextView = analysisViews[nextIndex];
                    if (!nextView) return;
                    setActiveView(nextView);
                    requestAnimationFrame(() => document.getElementById(`recall-analysis-tab-${nextView}`)?.focus());
                  }}
                >
                  {viewLabels[view]}
                </button>
              ))}
            </div>
          </div>

          <div id={panelId} role="tabpanel" aria-labelledby={`recall-analysis-tab-${activeView}`} tabIndex={0} className="recall-analysis-panel">
            {activeView === "rounds" && (
              data.summary.analyzedRuns > 0 ? (
                <>
                  <div className="overflow-x-auto recall-analysis-table-wrap">
                    <table className="table recall-analysis-table">
                      <thead><tr><th>Round</th><th>Attempts</th><th>Avg points</th><th>Accuracy</th><th>Memory</th><th>Response</th><th>Shape</th></tr></thead>
                      <tbody>
                        {data.roundBreakdown.map((round) => (
                          <tr key={round.round}>
                            <th scope="row">{round.round} · {round.difficulty}</th>
                            <td>{round.attempts}</td>
                            <td>{round.averagePoints === null ? "—" : `${round.averagePoints}/${round.maxPoints}`}</td>
                            <td>{formatPercent(round.averageAccuracy)}</td>
                            <td>{formatPercent(round.averageMemoryStrength)}</td>
                            <td>{formatResponse(round.averageResponseMs)}</td>
                            <td>{formatPercent(round.shapeCorrectPercent)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <ul className="list recall-analysis-mobile-list" aria-label="Recall performance by round">
                    {data.roundBreakdown.map((round) => (
                      <li className="list-row" key={round.round}>
                        <div className="list-col-grow"><strong>Round {round.round} · {round.difficulty}</strong><small>{round.attempts} attempts · {round.averagePoints ?? "—"}/{round.maxPoints} average points</small></div>
                        <span>{formatPercent(round.averageAccuracy)} accuracy</span>
                        <small>{formatPercent(round.averageMemoryStrength)} memory · {formatResponse(round.averageResponseMs)} · {formatPercent(round.shapeCorrectPercent)} shape</small>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <div className="stats-empty"><strong>No complete Recall detail yet.</strong><p>Finish all three rounds and your private analysis will appear here.</p></div>
            )}

            {activeView === "flags" && (
              data.flags.length ? (
                <>
                  <div className="overflow-x-auto recall-analysis-table-wrap">
                    <table className="table table-sm recall-analysis-table">
                      <thead><tr><th>Flag</th><th>Attempts</th><th>Avg accuracy</th><th>Best</th><th>Memory</th><th>Response</th><th>Shape</th><th>Last seen</th></tr></thead>
                      <tbody>{data.flags.map((flag) => (
                        <tr key={flag.flagCode}><th scope="row">{flag.country}</th><td>{flag.attempts}</td><td>{flag.averageAccuracy}%</td><td>{flag.bestAccuracy}%</td><td>{flag.averageMemoryStrength}%</td><td>{formatResponse(flag.averageResponseMs)}</td><td>{flag.shapeCorrectPercent}%</td><td>{formatCompletedAt(flag.lastSeenAt)}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <ul className="list recall-analysis-mobile-list" aria-label="Recall performance by flag">
                    {data.flags.map((flag) => (
                      <li className="list-row" key={flag.flagCode}>
                        <div className="list-col-grow"><strong>{flag.country}</strong><small>{flag.attempts} attempts · best {flag.bestAccuracy}%</small></div>
                        <span>{flag.averageAccuracy}% average</span>
                        <small>{flag.averageMemoryStrength}% memory · {formatResponse(flag.averageResponseMs)} · {flag.shapeCorrectPercent}% shape · Last {formatCompletedAt(flag.lastSeenAt)}</small>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <div className="stats-empty"><strong>No flag detail in this scope.</strong><p>Complete a valid Recall run or choose another Recall scope.</p></div>
            )}

            {activeView === "packs" && (
              data.packs.length ? (
                <>
                  <div className="overflow-x-auto recall-analysis-table-wrap">
                    <table className="table table-sm recall-analysis-table">
                      <thead><tr><th>Pack</th><th>Runs</th><th>Average</th><th>Best</th><th>Accuracy</th><th>Last completed</th></tr></thead>
                      <tbody>{data.packs.map((pack) => (
                        <tr key={`${pack.packKey}:${pack.contentVersion ?? "legacy"}`}><th scope="row"><span className="recall-analysis-pack-label"><strong>{pack.packTitle}</strong><small>{pack.packKey} · {pack.contentVersion ?? "legacy version"}</small></span></th><td>{pack.runs}</td><td>{pack.averagePoints}/450</td><td>{pack.bestPoints}/450</td><td>{pack.averageAccuracy}%</td><td>{formatCompletedAt(pack.lastCompletedAt)}</td></tr>
                      ))}</tbody>
                    </table>
                  </div>
                  <ul className="list recall-analysis-mobile-list" aria-label="Recall performance by Pack">
                    {data.packs.map((pack) => (
                      <li className="list-row" key={`${pack.packKey}:${pack.contentVersion ?? "legacy"}`}>
                        <div className="list-col-grow"><strong>{pack.packTitle}</strong><small>{pack.packKey} · {pack.contentVersion ?? "legacy version"}</small></div>
                        <span>{pack.averagePoints}/450 average</span>
                        <small>{pack.runs} runs · {pack.bestPoints}/450 best · {pack.averageAccuracy}% accuracy · Last {formatCompletedAt(pack.lastCompletedAt)}</small>
                      </li>
                    ))}
                  </ul>
                </>
              ) : <div className="stats-empty"><strong>No Pack Recall detail in this scope.</strong><p>Complete a Pack Recall run, or select Pack Recall above.</p></div>
            )}

            {activeView === "history" && (
              data.history.length ? (
                <div className="recall-analysis-history">
                  {data.history.map((run, index) => (
                    <details className="collapse collapse-arrow recall-analysis-run" key={`${run.completedAt}:${run.mode}:${index}`}>
                      <summary className="collapse-title">
                        <span><strong>{modeLabel(run)}</strong><small>{formatCompletedAt(run.completedAt)}{run.dateKey ? ` · ${run.dateKey}` : ""}</small></span>
                        <span><strong>{run.totalPoints}/450</strong><small>{run.rank}{run.mode === "daily" ? ` · ${run.streak}-day streak` : ""}</small></span>
                      </summary>
                      <div className="collapse-content"><HistoryRoundTable run={run} /></div>
                    </details>
                  ))}
                  {data.pagination.total > data.pagination.pageSize && (
                    <div className="recall-analysis-pagination">
                      {data.pagination.hasMore ? (
                        <>
                          <button
                            className={`btn btn-outline${isLoadingMore ? " btn-disabled" : ""}`}
                            type="button"
                            aria-disabled={isLoadingMore || !data.pagination.nextCursor}
                            onClick={() => {
                              if (!isLoadingMore && data.pagination.nextCursor) {
                                void loadAnalysis(data.pagination.nextCursor, true);
                              }
                            }}
                          >
                            {isLoadingMore ? "Loading…" : "Load more runs"}
                          </button>
                          <span>{data.history.length} of {data.pagination.total} runs loaded</span>
                        </>
                      ) : (
                        <span ref={paginationStatusRef} role="status" tabIndex={-1}>All {data.pagination.total} runs loaded.</span>
                      )}
                    </div>
                  )}
                </div>
              ) : <div className="stats-empty"><strong>No run history in this scope.</strong><p>Your next complete three-round Recall run will start this private timeline.</p></div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
