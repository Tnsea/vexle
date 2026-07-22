import { percentileAgainstDailyPeers } from "@/lib/daily-insights";
import {
  dailyFlagEntry,
  findFlag,
  flagModelDetail,
  utcDateKey,
} from "@/lib/flag-catalog";
import {
  currentFlagModelProvenance,
  type CanonicalAssetHash,
  type FlagModelVersion,
} from "@/lib/flag-model";
import { SCORE_ALGORITHM_VERSION } from "@/lib/scoring-contract";
import { buildApiStatsFromDailyResults } from "@/lib/stats-dashboard";
import {
  ensureSession,
  getDatabase,
  type ResultRow,
} from "@/server/db";
import { projectDailyRecallHandoff } from "@/server/recall-handoff-service";
import type {
  ApiStats,
  DailyResultInsights,
  PackContentVersion,
  PuzzleResponse,
  StoredResult,
} from "@/types/api";

export class GameServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function dayBounds(dateKey: string) {
  const startsAt = `${dateKey}T00:00:00.000Z`;
  const endsAt = new Date(Date.parse(startsAt) + 86_400_000).toISOString();
  return { startsAt, endsAt };
}

function storedModelIdentity(row: ResultRow) {
  const flagModelVersion = row.flag_model_version ?? null;
  const canonicalAssetHash = row.canonical_asset_hash ?? null;
  if (flagModelVersion === null && canonicalAssetHash === null) {
    return { flagModelVersion: null, canonicalAssetHash: null } as const;
  }
  if (
    flagModelVersion === null ||
    canonicalAssetHash === null ||
    !/^flag-model-v[1-9][0-9]*$/.test(flagModelVersion) ||
    !/^sha256:[0-9a-f]{64}$/.test(canonicalAssetHash)
  ) {
    throw new GameServiceError(
      500,
      "INVALID_STORED_PROVENANCE",
      "The saved result has invalid flag model provenance.",
    );
  }
  return {
    flagModelVersion: flagModelVersion as FlagModelVersion,
    canonicalAssetHash: canonicalAssetHash as CanonicalAssetHash,
  };
}

export function toStoredResult(row: ResultRow, includeDrawing = false): StoredResult {
  const flag = findFlag(row.flag_code);
  const modelIdentity = storedModelIdentity(row);
  const rawPackContentVersion = row.pack_content_version ?? null;
  if (
    rawPackContentVersion !== null &&
    !/^pack-content-v[1-9][0-9]*$/.test(rawPackContentVersion)
  ) {
    throw new GameServiceError(
      500,
      "INVALID_STORED_PROVENANCE",
      "The saved result has an invalid Pack content version.",
    );
  }
  const packContentVersion = rawPackContentVersion as PackContentVersion | null;
  return {
    id: row.mode === "bounty" ? 0 : row.id,
    puzzleId: row.puzzle_id,
    mode: row.mode,
    flagCode: row.flag_code,
    country: flag?.country ?? row.flag_code.toUpperCase(),
    score: row.score,
    grade: row.grade_label,
    gradeConfigVersion: row.grade_config_version,
    algorithmVersion: row.algorithm_version,
    ...modelIdentity,
    packContentVersion,
    scoreBreakdown: row.score_breakdown,
    drawingTimeline: row.drawing_timeline,
    createdAt: new Date(row.created_at).toISOString(),
    dateKey: row.date_key,
    packKey: row.pack_key,
    packPosition: row.pack_position,
    ...(includeDrawing ? { drawingDataUrl: `data:image/png;base64,${row.drawing_png_base64}` } : {}),
  };
}

export async function getStats(sessionId: string, now = new Date()): Promise<ApiStats> {
  const snapshot = await getDatabase().getGameStatsSnapshot(sessionId);
  return buildApiStatsFromDailyResults(
    snapshot.daily.map((row) => ({ dateKey: row.date_key, score: row.score })),
    snapshot.practiceCount,
    now,
  );
}

export async function getDailyInsights(
  row: ResultRow,
  dateKey: string,
  stats: ApiStats,
  now: Date,
): Promise<DailyResultInsights> {
  const pool = await getDatabase().listDailyPool(
    dateKey,
    row.algorithm_version,
    row.flag_model_version ?? null,
    row.canonical_asset_hash ?? null,
  );
  const ranking = percentileAgainstDailyPeers(row.id, row.score, pool);
  return {
    ...ranking,
    isPersonalBest: row.score === stats.best,
    personalBest: stats.best,
    nextDailyAt: dayBounds(dateKey).endsAt,
    calculatedAt: now.toISOString(),
  };
}

function dailyPuzzleBase(now: Date) {
  const dateKey = utcDateKey(now);
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag.code);
  return {
    dateKey,
    puzzle: {
      id: `daily:${dateKey}:${flag.code}`,
      mode: "daily" as const,
      flagCode: flag.code,
      country: flag.country,
      modelDetail: flagModelDetail(flag),
      dateKey,
      ...dayBounds(dateKey),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
  };
}

export function getFreshSessionDailyPuzzle(now = new Date()): PuzzleResponse {
  const { dateKey, puzzle } = dailyPuzzleBase(now);
  return {
    serverNow: now.toISOString(),
    puzzle,
    completed: false,
    result: null,
    stats: buildApiStatsFromDailyResults([], 0, now),
    dailyInsights: null,
    dailyRecallHandoff: projectDailyRecallHandoff(dateKey, false, null),
    growthAward: null,
    packProgress: null,
  };
}

export async function getDailyPuzzle(sessionId: string, now = new Date()): Promise<PuzzleResponse> {
  const database = getDatabase();
  const { dateKey, puzzle } = dailyPuzzleBase(now);
  const [row, stats, recallRun] = await Promise.all([
    database.findDailyResult(sessionId, dateKey),
    getStats(sessionId, now),
    database.findDailyRecallRun(sessionId, dateKey),
  ]);
  const dailyRecallHandoff = projectDailyRecallHandoff(
    dateKey,
    Boolean(row),
    recallRun?.status ?? null,
  );
  const [growthAward, dailyInsights] = row
    ? await Promise.all([
        import("@/server/growth-service").then(({ getGrowthAwardForSource }) =>
          getGrowthAwardForSource(sessionId, `draw-result:${row.id}`, now)),
        getDailyInsights(row, dateKey, stats, now),
      ])
    : [null, null];
  return {
    serverNow: now.toISOString(),
    puzzle,
    completed: Boolean(row),
    result: row ? toStoredResult(row, true) : null,
    stats,
    dailyInsights,
    dailyRecallHandoff,
    growthAward,
    packProgress: null,
  };
}

export async function getDailyPuzzleForRequest(
  rawSessionId: string,
  isNewSession: boolean,
  now = new Date(),
): Promise<{
  puzzle: PuzzleResponse;
  afterResponse: () => Promise<void>;
}> {
  if (isNewSession) {
    return {
      puzzle: getFreshSessionDailyPuzzle(now),
      afterResponse: () => ensureSession(rawSessionId, true),
    };
  }

  const database = getDatabase();
  const [canonicalSessionId, rawPuzzle] = await Promise.all([
    database.resolveSessionId(rawSessionId),
    getDailyPuzzle(rawSessionId, now),
  ]);
  return {
    puzzle: canonicalSessionId === rawSessionId
      ? rawPuzzle
      : await getDailyPuzzle(canonicalSessionId, now),
    afterResponse: () => ensureSession(rawSessionId),
  };
}
