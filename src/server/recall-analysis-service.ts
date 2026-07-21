import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { buildRecallDeepAnalysis } from "@/lib/recall-deep-analysis";
import { getDatabase, type RecallRoundRow, type RecallRunRow } from "@/server/db";
import type {
  RecallAnalysisResponse,
  RecallStatsModeFilter,
} from "@/types/api";

const DEFAULT_PAGE_SIZE = 8;
const MAX_PAGE_SIZE = 24;
const CURSOR_VERSION = 1;
const DEVELOPMENT_CURSOR_SECRET = "vexle-local-analysis-cursor-secret-change-before-production";

export interface RecallAnalysisQuery {
  mode?: RecallStatsModeFilter;
  cursor?: string;
  limit?: number;
}

interface RecallAnalysisCursorPayload {
  v: 1;
  snapshotAt: number;
  offset: number;
  queryHash: string;
  sourceHash: string;
}

export class RecallAnalysisServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function cursorSecret() {
  const configured = process.env.VEXLE_SHARE_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_CURSOR_SECRET;
  }
  throw new RecallAnalysisServiceError(
    503,
    "RECALL_ANALYSIS_NOT_CONFIGURED",
    "Private Recall analysis is not configured on this server.",
  );
}

function queryHash(mode: RecallStatsModeFilter, pageSize: number) {
  return createHash("sha256")
    .update(JSON.stringify({ mode, pageSize }))
    .digest("base64url")
    .slice(0, 18);
}

function signature(sessionId: string, payload: string) {
  return createHmac("sha256", cursorSecret())
    .update(`recall-analysis-cursor-v1:${sessionId}:${payload}`)
    .digest("base64url");
}

function encodeCursor(sessionId: string, cursor: RecallAnalysisCursorPayload) {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return `${payload}.${signature(sessionId, payload)}`;
}

function invalidCursor(): never {
  throw new RecallAnalysisServiceError(
    400,
    "INVALID_RECALL_ANALYSIS_CURSOR",
    "This private analysis page link is invalid or no longer matches the current history. Reload the analysis.",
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
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) invalidCursor();
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<RecallAnalysisCursorPayload>;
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
    return parsed as RecallAnalysisCursorPayload;
  } catch (error) {
    if (error instanceof RecallAnalysisServiceError) throw error;
    invalidCursor();
  }
}

function modeMatches(run: RecallRunRow, mode: RecallStatsModeFilter) {
  if (mode === "all") return true;
  if (mode === "packs") return run.mode === "pack";
  return run.mode === mode;
}

function analysisSourceHash(
  runs: readonly RecallRunRow[],
  rounds: readonly RecallRoundRow[],
  mode: RecallStatsModeFilter,
) {
  const scopedRuns = runs.filter((run) => modeMatches(run, mode));
  const runIds = new Set(scopedRuns.map((run) => run.id));
  const stableRuns = scopedRuns.map((run) => [
    run.id,
    run.mode,
    run.date_key,
    run.pack_key,
    run.pack_content_version ?? null,
    run.rules_version,
    run.current_round,
    run.created_at,
    run.updated_at,
    run.completed_at,
    run.total_points,
    run.rank,
    run.streak,
  ]);
  const stableRounds = rounds
    .filter((round) => runIds.has(round.run_id))
    .map((round) => [
      round.run_id,
      round.round_index,
      round.flag_code,
      round.flag_model_version ?? null,
      round.canonical_asset_hash ?? null,
      round.difficulty,
      round.flash_ms,
      round.multiplier,
      round.template_choices,
      round.flash_started_at,
      round.flash_starts_at,
      round.flash_ends_at,
      round.selected_template_id,
      round.colors_by_region
        ? Object.entries(round.colors_by_region).sort(([left], [right]) => left.localeCompare(right))
        : null,
      round.base_points,
      round.final_points,
      round.accuracy,
      round.memory_strength,
      round.response_ms,
      round.shape_correct,
      round.submitted_at,
    ]);
  return createHash("sha256")
    .update(JSON.stringify([stableRuns, stableRounds]))
    .digest("base64url")
    .slice(0, 18);
}

export async function getRecallAnalysis(
  sessionId: string,
  query: RecallAnalysisQuery = {},
  now = new Date(),
): Promise<RecallAnalysisResponse> {
  const mode = query.mode ?? "all";
  const pageSize = Math.max(1, Math.min(MAX_PAGE_SIZE, query.limit ?? DEFAULT_PAGE_SIZE));
  const expectedQueryHash = queryHash(mode, pageSize);
  const cursor = query.cursor
    ? decodeCursor(sessionId, query.cursor, expectedQueryHash, now)
    : null;
  const snapshotAt = cursor?.snapshotAt ?? now.getTime();
  const source = await getDatabase().getRecallAnalysisRows(sessionId, snapshotAt);
  const sourceHash = analysisSourceHash(source.runs, source.rounds, mode);
  if (cursor && cursor.sourceHash !== sourceHash) invalidCursor();

  const analysis = buildRecallDeepAnalysis(source.runs, source.rounds, mode);
  const offset = cursor?.offset ?? 0;
  if (offset > analysis.history.length) invalidCursor();
  const history = analysis.history.slice(offset, offset + pageSize);
  const nextOffset = offset + history.length;
  const hasMore = nextOffset < analysis.history.length;

  return {
    privacy: "private",
    generatedAt: now.toISOString(),
    activeRecallMode: mode,
    scoreScale: {
      min: 0,
      max: 450,
      unit: "points",
      rulesVersion: "recall-v1",
    },
    summary: analysis.summary,
    roundBreakdown: analysis.roundBreakdown,
    flags: analysis.flags,
    packs: analysis.packs,
    history,
    pagination: {
      pageSize,
      returned: history.length,
      total: analysis.history.length,
      hasMore,
      nextCursor: hasMore
        ? encodeCursor(sessionId, {
            v: CURSOR_VERSION,
            snapshotAt,
            offset: nextOffset,
            queryHash: expectedQueryHash,
            sourceHash,
          })
        : null,
      snapshotAt: new Date(snapshotAt).toISOString(),
    },
  };
}
