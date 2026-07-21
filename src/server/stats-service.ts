import {
  buildRecallStatsDashboard,
  type RecallStatsSourceRun,
} from "@/lib/recall-stats-dashboard";
import { analyzeBuildStatsRows } from "@/lib/build-stats-analysis";
import {
  buildApiStats,
  buildStatsDashboard,
  type StatsSourceResult,
} from "@/lib/stats-dashboard";
import { getDatabase, type StatsRow } from "@/server/db";
import type { RecallStatsModeFilter, RecallStatsResponse } from "@/types/api";

function toStatsSource(rows: readonly StatsRow[]): StatsSourceResult[] {
  return rows.filter((row) =>
    row.mode === "daily" ||
    row.mode === "practice" ||
    row.mode === "pack" ||
    row.mode === "archive",
  ).map((row) => ({
    dateKey: row.date_key,
    score: row.score,
    mode: row.mode,
    flagCode: row.flag_code,
    createdAt: row.created_at,
  }));
}

export async function getRecallStatsPage(
  sessionId: string,
  recallMode: RecallStatsModeFilter = "all",
  now = new Date(),
): Promise<RecallStatsResponse> {
  const database = getDatabase();
  const [resultRows, recallRows, buildRows, trainingGoal] = await Promise.all([
    database.listResultsForSession(sessionId),
    database.listCompletedRecallRunsForSession(sessionId),
    database.getBuildStatsRows(sessionId, now.getTime()),
    database.getTrainingGoal(sessionId, "recall", recallMode),
  ]);
  const drawRows = toStatsSource(resultRows);
  const recallSource: RecallStatsSourceRun[] = recallRows.map((row) => ({
    dateKey: row.date_key,
    mode: row.mode,
    rulesVersion: row.rules_version,
    totalPoints: row.total_points,
    completedAt: row.completed_at,
  }));
  const drawDashboard = buildStatsDashboard(drawRows, "all", now, {
    recallCount: recallRows.length,
    buildCount: analyzeBuildStatsRows(buildRows, "all").validRuns.length,
  });
  return {
    stats: buildApiStats(drawRows, now),
    dashboard: buildRecallStatsDashboard(recallSource, recallMode, now, {
      modes: drawDashboard.modes,
      targetActiveDays: trainingGoal?.target_active_days ?? null,
    }),
  };
}
