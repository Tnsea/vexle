import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import {
  analyzeBuildStatsRows,
  buildStatsModeMatches,
} from "@/lib/build-stats-analysis";
import {
  buildBuildStatsDashboard,
  type BuildStatsSourceRun,
} from "@/lib/build-stats-dashboard";
import { buildRecallStatsDashboard } from "@/lib/recall-stats-dashboard";
import { buildApiStats, buildStatsDashboard, type StatsSourceResult } from "@/lib/stats-dashboard";
import {
  getDatabase,
  type BuildAttemptRow,
  type BuildStatsRowsRecord,
  type BuildStatsRunRow,
  type StatsRow,
} from "@/server/db";
import type {
  BuildStatsHistoryResponse,
  BuildStatsModeFilter,
  BuildStatsResponse,
} from "@/types/api";

const DEFAULT_PAGE_SIZE = 8;
const MAX_PAGE_SIZE = 24;
const CURSOR_VERSION = 1;
const DEVELOPMENT_CURSOR_SECRET = "vexle-local-build-stats-cursor-secret-change-before-production";

export interface BuildStatsHistoryQuery {
  mode?: BuildStatsModeFilter;
  cursor?: string;
  limit?: number;
}

interface BuildStatsCursorPayload {
  v: 1;
  snapshotAt: number;
  offset: number;
  queryHash: string;
  sourceHash: string;
}

export class BuildStatsServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function toDrawSource(rows: readonly StatsRow[]): StatsSourceResult[] {
  return rows.filter((row) => row.mode !== "challenge").map((row) => ({
    dateKey: row.date_key,
    score: row.score,
    mode: row.mode,
    flagCode: row.flag_code,
    createdAt: row.created_at,
  }));
}

function toBuildSource(
  runs: ReturnType<typeof analyzeBuildStatsRows>["validRuns"],
): BuildStatsSourceRun[] {
  return runs.map((run) => ({
    dateKey: run.dateKey,
    mode: run.mode,
    status: run.status,
    attemptsUsed: run.attemptsUsed,
    bestScore: run.bestScore,
    finalScore: run.finalScore,
    completedAt: run.completedAt,
  }));
}

export async function getBuildStatsPage(
  sessionId: string,
  buildMode: BuildStatsModeFilter = "all",
  now = new Date(),
): Promise<BuildStatsResponse> {
  const database = getDatabase();
  const [resultRows, recallRows, buildRows, trainingGoal] = await Promise.all([
    database.listResultsForSession(sessionId),
    database.listCompletedRecallRunsForSession(sessionId),
    database.getBuildStatsRows(sessionId, now.getTime()),
    database.getTrainingGoal(sessionId, "build", buildMode),
  ]);
  const drawRows = toDrawSource(resultRows);
  const allBuild = analyzeBuildStatsRows(buildRows, "all");
  const scopedBuild = buildMode === "all"
    ? allBuild
    : analyzeBuildStatsRows(buildRows, buildMode);
  const recallCount = buildRecallStatsDashboard(
    recallRows.map((row) => ({
      dateKey: row.date_key,
      mode: row.mode,
      rulesVersion: row.rules_version,
      totalPoints: row.total_points,
      completedAt: row.completed_at,
    })),
    "all",
    now,
  ).overview.completedRuns;
  const drawDashboard = buildStatsDashboard(drawRows, "all", now, {
    recallCount,
    buildCount: allBuild.validRuns.length,
  });
  return {
    stats: buildApiStats(drawRows, now),
    dashboard: buildBuildStatsDashboard(
      toBuildSource(allBuild.validRuns),
      buildMode,
      now,
      {
        modes: drawDashboard.modes,
        excludedRuns: scopedBuild.excludedRuns,
        legacyRuns: scopedBuild.legacyRuns,
        targetActiveDays: trainingGoal?.target_active_days ?? null,
      },
    ),
  };
}

function cursorSecret() {
  const configured = process.env.VEXLE_SHARE_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_CURSOR_SECRET;
  }
  throw new BuildStatsServiceError(
    503,
    "BUILD_STATS_NOT_CONFIGURED",
    "Private Build history is not configured on this server.",
  );
}

function queryHash(mode: BuildStatsModeFilter, pageSize: number) {
  return createHash("sha256")
    .update(JSON.stringify({ mode, pageSize }))
    .digest("base64url")
    .slice(0, 18);
}

function signature(sessionId: string, payload: string) {
  return createHmac("sha256", cursorSecret())
    .update(`build-stats-cursor-v1:${sessionId}:${payload}`)
    .digest("base64url");
}

function encodeCursor(sessionId: string, cursor: BuildStatsCursorPayload) {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return `${payload}.${signature(sessionId, payload)}`;
}

function invalidCursor(): never {
  throw new BuildStatsServiceError(
    400,
    "INVALID_BUILD_STATS_CURSOR",
    "This private Build history page link is invalid or no longer matches the current history. Reload the history.",
  );
}

function decodeCursor(
  sessionId: string,
  value: string,
  expectedQueryHash: string,
  now: Date,
) {
  try {
    const [payload, providedSignature, extra] = value.split(".");
    if (!payload || !providedSignature || extra) invalidCursor();
    const expected = Buffer.from(signature(sessionId, payload));
    const received = Buffer.from(providedSignature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      invalidCursor();
    }
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<BuildStatsCursorPayload>;
    if (
      parsed.v !== CURSOR_VERSION ||
      !Number.isSafeInteger(parsed.snapshotAt) ||
      Number(parsed.snapshotAt) < 0 ||
      Number(parsed.snapshotAt) > now.getTime() + 5_000 ||
      !Number.isSafeInteger(parsed.offset) ||
      Number(parsed.offset) < 1 ||
      parsed.queryHash !== expectedQueryHash ||
      typeof parsed.sourceHash !== "string" ||
      !/^[A-Za-z0-9_-]{18}$/.test(parsed.sourceHash)
    ) {
      invalidCursor();
    }
    return parsed as BuildStatsCursorPayload;
  } catch (error) {
    if (error instanceof BuildStatsServiceError) throw error;
    invalidCursor();
  }
}

function stableRun(run: BuildStatsRunRow) {
  return [
    run.id,
    run.puzzle_id,
    run.date_key,
    run.mode,
    run.pack_key,
    run.flag_code,
    run.flag_model_version,
    run.canonical_asset_hash,
    run.pack_content_version,
    run.rules_version,
    run.status,
    run.attempts_used,
    run.created_at,
    run.updated_at,
    run.completed_at,
  ];
}

function stableAttempt(attempt: BuildAttemptRow) {
  return [
    attempt.id,
    attempt.run_id,
    attempt.attempt_index,
    attempt.template_id,
    Object.entries(attempt.colors_by_region).sort(([left], [right]) => left.localeCompare(right)),
    attempt.score,
    attempt.shape_correct,
    attempt.feedback.map((entry) => [
      entry.regionId,
      entry.label,
      entry.color,
      entry.status,
    ]),
    attempt.submitted_at,
  ];
}

function sourceHash(source: BuildStatsRowsRecord, mode: BuildStatsModeFilter) {
  const runs = source.runs.filter((run) => buildStatsModeMatches(run.mode, mode));
  const ids = new Set(runs.map((run) => run.id));
  return createHash("sha256")
    .update(JSON.stringify([
      runs.map(stableRun),
      source.attempts.filter((attempt) => ids.has(attempt.run_id)).map(stableAttempt),
    ]))
    .digest("base64url")
    .slice(0, 18);
}

export async function getBuildStatsHistory(
  sessionId: string,
  query: BuildStatsHistoryQuery = {},
  now = new Date(),
): Promise<BuildStatsHistoryResponse> {
  const mode = query.mode ?? "all";
  const pageSize = Math.max(1, Math.min(MAX_PAGE_SIZE, query.limit ?? DEFAULT_PAGE_SIZE));
  const expectedQueryHash = queryHash(mode, pageSize);
  const cursor = query.cursor
    ? decodeCursor(sessionId, query.cursor, expectedQueryHash, now)
    : null;
  const snapshotAt = cursor?.snapshotAt ?? now.getTime();
  const source = await getDatabase().getBuildStatsRows(sessionId, snapshotAt);
  const currentSourceHash = sourceHash(source, mode);
  if (cursor && cursor.sourceHash !== currentSourceHash) invalidCursor();
  const analysis = analyzeBuildStatsRows(source, mode);
  const offset = cursor?.offset ?? 0;
  if (offset > analysis.validRuns.length) invalidCursor();
  const history = analysis.validRuns
    .slice(offset, offset + pageSize)
    .map((run) => run.history);
  const nextOffset = offset + history.length;
  const hasMore = nextOffset < analysis.validRuns.length;

  return {
    generatedAt: now.toISOString(),
    activeBuildMode: mode,
    history,
    excludedRuns: analysis.excludedRuns,
    legacyRuns: analysis.legacyRuns,
    pagination: {
      pageSize,
      returned: history.length,
      total: analysis.validRuns.length,
      hasMore,
      nextCursor: hasMore
        ? encodeCursor(sessionId, {
            v: CURSOR_VERSION,
            snapshotAt,
            offset: nextOffset,
            queryHash: expectedQueryHash,
            sourceHash: currentSourceHash,
          })
        : null,
      snapshotAt: new Date(snapshotAt).toISOString(),
    },
  };
}
