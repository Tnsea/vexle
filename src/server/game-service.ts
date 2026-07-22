import { randomInt, randomUUID } from "node:crypto";

import { percentileAgainstDailyPeers } from "@/lib/daily-insights";
import type { DrawingTimeline } from "@/lib/drawing-timeline";
import {
  dailyFlagEntry,
  findFlag,
  flagCatalog,
  PRACTICE_FLAG_CODES_V1,
  flagModelDetail,
  utcDateKey,
} from "@/lib/flag-catalog";
import {
  currentFlagModelProvenance,
  resolveFlagModel,
  type CanonicalAssetHash,
  type FlagModelProvenance,
  type FlagModelVersion,
} from "@/lib/flag-model";
import { currentGradeSnapshot } from "@/lib/grades";
import { packFlagAt, packPuzzleId, parsePackPuzzleId } from "@/lib/packs";
import { practiceHintForFlag } from "@/lib/practice-hints";
import { analyzeBuildStatsRows } from "@/lib/build-stats-analysis";
import {
  buildApiStats,
  buildApiStatsFromDailyResults,
  buildStatsDashboard,
  type StatsSourceResult,
} from "@/lib/stats-dashboard";
import { buildRecallStatsDashboard } from "@/lib/recall-stats-dashboard";
import {
  BountyDatabaseError,
  getDatabase,
  type ResultRow,
  type StatsRow,
} from "@/server/db";
import {
  BountyServiceError,
  bountyServiceErrorForDatabase,
  bountyResultState,
  resolveBountyPuzzle,
} from "@/server/bounty-service";
import { getGrowthAwardForSource, processGrowthPlay } from "@/server/growth-service";
import {
  getPackDetail,
  recordPackScore,
  requirePackAccess,
} from "@/server/pack-service";
import { SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import {
  projectDailyRecallHandoff,
  readDailyRecallHandoff,
} from "@/server/recall-handoff-service";
import type {
  ApiStats,
  DailyResultInsights,
  DrawStatsModeFilter,
  GameMode,
  PackContentVersion,
  PracticeHintResponse,
  PuzzleResponse,
  ResultResponse,
  StatsResponse,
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

async function getDailyInsights(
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

function toStatsSource(rows: readonly StatsRow[]): StatsSourceResult[] {
  return rows.filter((row) =>
    row.mode === "daily" ||
    row.mode === "practice" ||
    row.mode === "pack" ||
    row.mode === "archive",
  ).map((row) => ({
    dateKey: row.date_key,
    score: row.score,
    grade: row.grade_label,
    gradeConfigVersion: row.grade_config_version,
    mode: row.mode,
    flagCode: row.flag_code,
    createdAt: row.created_at,
  }));
}

export async function getStats(sessionId: string, now = new Date()): Promise<ApiStats> {
  const snapshot = await getDatabase().getGameStatsSnapshot(sessionId);
  return buildApiStatsFromDailyResults(
    snapshot.daily.map((row) => ({ dateKey: row.date_key, score: row.score })),
    snapshot.practiceCount,
    now,
  );
}

export async function getStatsPage(
  sessionId: string,
  mode: DrawStatsModeFilter = "all",
  now = new Date(),
): Promise<StatsResponse> {
  const database = getDatabase();
  const [resultRows, recallRows, buildRows, trainingGoal] = await Promise.all([
    database.listResultsForSession(sessionId),
    database.listCompletedRecallRunsForSession(sessionId),
    database.getBuildStatsRows(sessionId, now.getTime()),
    database.getTrainingGoal(sessionId, "draw", mode),
  ]);
  const rows = toStatsSource(resultRows);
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
  return {
    stats: buildApiStats(rows, now),
    dashboard: buildStatsDashboard(rows, mode, now, {
      recallCount,
      buildCount: analyzeBuildStatsRows(buildRows, "all").validRuns.length,
      targetActiveDays: trainingGoal?.target_active_days ?? null,
    }),
  };
}

export async function getDailyPuzzle(sessionId: string, now = new Date()): Promise<PuzzleResponse> {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag.code);
  const puzzleId = `daily:${dateKey}:${flag.code}`;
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
        getGrowthAwardForSource(sessionId, `draw-result:${row.id}`, now),
        getDailyInsights(row, dateKey, stats, now),
      ])
    : [null, null];
  return {
    serverNow: now.toISOString(),
    puzzle: {
      id: puzzleId,
      mode: "daily",
      flagCode: flag.code,
      country: flag.country,
      modelDetail: flagModelDetail(flag),
      dateKey,
      ...dayBounds(dateKey),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
    completed: Boolean(row),
    result: row ? toStoredResult(row, true) : null,
    stats,
    dailyInsights,
    dailyRecallHandoff,
    growthAward,
    packProgress: null,
  };
}

export async function getPracticePuzzle(
  sessionId: string,
  exclude?: string,
  requestedCode?: string,
): Promise<PuzzleResponse> {
  const requestedFlag = requestedCode ? findFlag(requestedCode) : undefined;
  if (requestedCode && !requestedFlag) {
    throw new GameServiceError(
      404,
      "PRACTICE_FLAG_NOT_FOUND",
      "That Practice flag is not available.",
    );
  }
  const candidates = PRACTICE_FLAG_CODES_V1
    .filter((code) => code !== exclude)
    .map((code) => findFlag(code))
    .filter((flag): flag is NonNullable<typeof flag> => Boolean(flag));
  const flag = requestedFlag ?? candidates[randomInt(candidates.length)] ?? flagCatalog[0];
  const provenance = currentFlagModelProvenance(flag.code);
  return {
    puzzle: {
      id: `practice:${flag.code}`,
      mode: "practice",
      flagCode: flag.code,
      country: flag.country,
      modelDetail: flagModelDetail(flag),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
    completed: false,
    result: null,
    stats: await getStats(sessionId),
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
  };
}

export async function getPracticeAttemptPuzzle(
  sessionId: string,
  resultId: number,
  now = new Date(),
): Promise<PuzzleResponse> {
  if (!Number.isSafeInteger(resultId) || resultId < 1) {
    throw new GameServiceError(
      404,
      "PRACTICE_ATTEMPT_NOT_FOUND",
      "That private Practice attempt was not found.",
    );
  }
  const database = getDatabase();
  const row = await database.findPracticeAttempt(sessionId, resultId);
  if (
    !row ||
    row.mode !== "practice" ||
    row.puzzle_id !== `practice:${row.flag_code}`
  ) {
    throw new GameServiceError(
      404,
      "PRACTICE_ATTEMPT_NOT_FOUND",
      "That private Practice attempt was not found.",
    );
  }
  const currentFlag = findFlag(row.flag_code);
  if (!currentFlag) {
    throw new GameServiceError(
      410,
      "PRACTICE_ATTEMPT_UNAVAILABLE",
      "That Practice flag is no longer available in this build.",
    );
  }
  const savedModel = resolveFlagModel(
    row.flag_code,
    row.flag_model_version,
    row.canonical_asset_hash,
  );
  const referenceFlag = savedModel?.flag ?? currentFlag;
  const referenceProvenance =
    savedModel?.provenance ?? currentFlagModelProvenance(currentFlag.code);
  const [stats, growthAward] = await Promise.all([
    getStats(sessionId, now),
    getGrowthAwardForSource(sessionId, `draw-result:${row.id}`, now),
  ]);
  return {
    puzzle: {
      id: row.puzzle_id,
      mode: "practice",
      flagCode: referenceFlag.code,
      country: referenceFlag.country,
      modelDetail: flagModelDetail(referenceFlag),
      algorithmVersion: row.algorithm_version,
      flagModelVersion: referenceProvenance.flagModelVersion,
      canonicalAssetHash: referenceProvenance.canonicalAssetHash,
    },
    completed: true,
    result: toStoredResult(row, true),
    stats,
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward,
    packProgress: null,
  };
}

export async function getPackPuzzle(
  sessionId: string,
  slug: string,
  requestedPosition?: number,
  now = new Date(),
): Promise<PuzzleResponse> {
  const pack = await requirePackAccess(sessionId, slug, now);
  const detail = await getPackDetail(sessionId, pack.slug, now);
  const position = requestedPosition ?? detail.pack.progress.nextPosition;
  const resolved = packFlagAt(pack, position);
  const provenance = currentFlagModelProvenance(resolved.flag.code);
  return {
    puzzle: {
      id: packPuzzleId(pack, resolved.position),
      mode: "pack",
      flagCode: resolved.flag.code,
      country: resolved.flag.country,
      modelDetail: flagModelDetail(resolved.flag),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
      packKey: pack.key,
      packPosition: resolved.position,
      packContentVersion: pack.contentVersion,
    },
    completed: false,
    result: null,
    stats: await getStats(sessionId, now),
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: detail.pack.progress,
  };
}

function resolvePracticeFlag(puzzleId: string) {
  const match = /^practice:([a-z]{2})$/.exec(puzzleId);
  const flag = match ? findFlag(match[1]) : undefined;
  if (!flag) {
    throw new GameServiceError(
      400,
      "INVALID_PUZZLE",
      "The practice puzzle is invalid.",
    );
  }
  return flag;
}

export function getPracticeHint(puzzleId: string): PracticeHintResponse {
  const flag = resolvePracticeFlag(puzzleId);
  return {
    puzzleId,
    hint: practiceHintForFlag(flag),
  };
}

export async function skipPracticePuzzle(sessionId: string, puzzleId: string) {
  const currentFlag = resolvePracticeFlag(puzzleId);
  return getPracticePuzzle(sessionId, currentFlag.code);
}

function assertPuzzleModel(
  flagCode: string,
  expected: FlagModelProvenance,
  submittedVersion?: FlagModelVersion,
  submittedHash?: CanonicalAssetHash,
) {
  if (submittedVersion === undefined && submittedHash === undefined) return;
  if (submittedVersion === undefined || submittedHash === undefined) {
    throw new GameServiceError(
      409,
      "PUZZLE_CONTENT_EXPIRED",
      "The submitted flag model provenance is incomplete. Reload the puzzle before submitting.",
    );
  }
  const resolved = resolveFlagModel(flagCode, submittedVersion, submittedHash);
  if (
    !resolved ||
    resolved.provenance.flagModelVersion !== expected.flagModelVersion ||
    resolved.provenance.canonicalAssetHash !== expected.canonicalAssetHash
  ) {
    throw new GameServiceError(
      409,
      "PUZZLE_CONTENT_EXPIRED",
      "This flag model changed while you were drawing. Reload the puzzle before submitting.",
    );
  }
}

async function resolvePuzzle(
  sessionId: string,
  puzzleId: string,
  mode: GameMode,
  submittedVersion?: FlagModelVersion,
  submittedHash?: CanonicalAssetHash,
  submittedPackContentVersion?: PackContentVersion,
  now = new Date(),
) {
  if (mode === "challenge") {
    throw new GameServiceError(
      400,
      "INVALID_CHALLENGE_SUBMISSION",
      "Challenge drawings must be submitted through their private Challenge link.",
    );
  }
  if (mode === "bounty") {
    throw new GameServiceError(
      400,
      "INVALID_BOUNTY_REQUEST",
      "Daily Bounty drawings require their frozen board context.",
    );
  }
  if (mode === "daily") {
    const dateKey = utcDateKey(now);
    const flag = dailyFlagEntry(dateKey);
    if (puzzleId !== `daily:${dateKey}:${flag.code}`) {
      throw new GameServiceError(409, "PUZZLE_EXPIRED", "This daily puzzle is no longer active.");
    }
    const provenance = currentFlagModelProvenance(flag.code);
    assertPuzzleModel(flag.code, provenance, submittedVersion, submittedHash);
    return {
      flag,
      provenance,
      dateKey,
      packKey: null,
      packPosition: null,
      packContentVersion: null,
    };
  }
  if (mode === "pack") {
    const resolved = parsePackPuzzleId(puzzleId);
    if (!resolved) {
      throw new GameServiceError(400, "INVALID_PACK_PUZZLE", "This Pack puzzle is invalid.");
    }
    const pack = await requirePackAccess(sessionId, resolved.pack.key, now);
    if (
      submittedPackContentVersion !== undefined &&
      submittedPackContentVersion !== pack.contentVersion
    ) {
      throw new GameServiceError(
        409,
        "PUZZLE_CONTENT_EXPIRED",
        "This Pack changed while you were drawing. Reload the puzzle before submitting.",
      );
    }
    const provenance = currentFlagModelProvenance(resolved.flag.code);
    assertPuzzleModel(resolved.flag.code, provenance, submittedVersion, submittedHash);
    return {
      flag: resolved.flag,
      provenance,
      dateKey: null,
      packKey: pack.key,
      packPosition: resolved.position,
      packContentVersion: pack.contentVersion,
    };
  }
  if (mode === "archive") {
    const match = /^archive:(\d{4}-\d{2}-\d{2}):([a-z]{2})$/.exec(puzzleId);
    if (!match) {
      throw new GameServiceError(400, "INVALID_ARCHIVE_PUZZLE", "This Archive puzzle is invalid.");
    }
    const dateKey = match[1] as string;
    const flag = findFlag(match[2] as string);
    const unlock = await getDatabase().findArchiveUnlock(sessionId, dateKey);
    if (!flag || !unlock || unlock.flag_code !== flag.code) {
      throw new GameServiceError(403, "ARCHIVE_NOT_UNLOCKED", "Unlock this historical Daily before playing it.");
    }
    const savedModel = resolveFlagModel(
      flag.code,
      unlock.flag_model_version,
      unlock.canonical_asset_hash,
    );
    if (unlock.flag_model_version && !savedModel) {
      throw new GameServiceError(
        409,
        "PUZZLE_CONTENT_EXPIRED",
        "This archived flag revision is not available in the current build.",
      );
    }
    const provenance = savedModel?.provenance ?? currentFlagModelProvenance(flag.code);
    assertPuzzleModel(flag.code, provenance, submittedVersion, submittedHash);
    return {
      flag: savedModel?.flag ?? flag,
      provenance,
      dateKey,
      packKey: null,
      packPosition: null,
      packContentVersion: null,
    };
  }
  const flag = resolvePracticeFlag(puzzleId);
  const provenance = currentFlagModelProvenance(flag.code);
  assertPuzzleModel(flag.code, provenance, submittedVersion, submittedHash);
  return {
    flag,
    provenance,
    dateKey: null,
    packKey: null,
    packPosition: null,
    packContentVersion: null,
  };
}

export async function submitResult(
  sessionId: string,
  input: {
    puzzleId: string;
    mode: GameMode;
    drawingDataUrl: string;
    drawingTimeline?: DrawingTimeline | null;
    flagModelVersion?: FlagModelVersion;
    canonicalAssetHash?: CanonicalAssetHash;
    packContentVersion?: PackContentVersion;
    bounty?: {
      dateKey: string;
      targetKey: string;
      rulesVersion: "daily-bounty-v1";
    };
  },
  now = new Date(),
): Promise<ResultResponse> {
  if (
    input.packContentVersion !== undefined &&
    !/^pack-content-v[1-9][0-9]*$/.test(input.packContentVersion)
  ) {
    throw new GameServiceError(
      400,
      "INVALID_PACK_CONTENT_VERSION",
      "The submitted Pack content version is invalid.",
    );
  }
  const database = getDatabase();
  let bountyResolution: Awaited<ReturnType<typeof resolveBountyPuzzle>> | null = null;
  let resolvedPuzzle;
  if (input.mode === "bounty") {
    if (!input.bounty) {
      throw new GameServiceError(
        400,
        "INVALID_BOUNTY_REQUEST",
        "The Daily Bounty board and target are required.",
      );
    }
    try {
      bountyResolution = await resolveBountyPuzzle(
        sessionId,
        { puzzleId: input.puzzleId, ...input.bounty },
        now,
      );
    } catch (error) {
      if (error instanceof BountyServiceError) {
        throw new GameServiceError(error.status, error.code, error.message);
      }
      throw error;
    }
    const provenance = {
      flagModelVersion: bountyResolution.target.flagModelVersion,
      canonicalAssetHash: bountyResolution.target.canonicalAssetHash,
    } as FlagModelProvenance;
    assertPuzzleModel(
      bountyResolution.flag.code,
      provenance,
      input.flagModelVersion,
      input.canonicalAssetHash,
    );
    resolvedPuzzle = {
      flag: bountyResolution.flag,
      provenance,
      dateKey: bountyResolution.board.dateKey,
      packKey: null,
      packPosition: null,
      packContentVersion: null,
    };
  } else {
    if (input.bounty !== undefined) {
      throw new GameServiceError(
        400,
        "INVALID_BOUNTY_REQUEST",
        "Daily Bounty context is not valid for this game mode.",
      );
    }
    resolvedPuzzle = await resolvePuzzle(
      sessionId,
      input.puzzleId,
      input.mode,
      input.flagModelVersion,
      input.canonicalAssetHash,
      input.packContentVersion,
      now,
    );
  }
  const { flag, provenance, dateKey, packKey, packPosition, packContentVersion } = resolvedPuzzle;

  if (input.mode === "daily" || input.mode === "archive") {
    const existing = input.mode === "daily"
      ? await database.findDailyResult(sessionId, dateKey as string)
      : await database.findArchiveResult(sessionId, dateKey as string);
    if (existing) {
      if (input.mode === "archive") {
        await database.completeArchiveUnlock({
          sessionId,
          dateKey: dateKey as string,
          resultId: existing.id,
          now: now.getTime(),
        });
      }
      const stats = await getStats(sessionId, now);
      return {
        result: toStoredResult(existing, true),
        stats,
        dailyInsights:
          input.mode === "daily"
            ? await getDailyInsights(existing, dateKey as string, stats, now)
            : null,
        dailyRecallHandoff:
          input.mode === "daily"
            ? await readDailyRecallHandoff(sessionId, now, true)
            : null,
        deduplicated: true,
        growthAward:
          input.mode === "daily"
            ? await getGrowthAwardForSource(sessionId, `draw-result:${existing.id}`, now)
            : null,
        packProgress: null,
        bounty: null,
      };
    }
  }

  const recentCount = await database.countRecentResults(sessionId, now.getTime() - 10 * 60_000);
  if (recentCount >= 60) {
    throw new GameServiceError(429, "RATE_LIMITED", "Too many submissions. Please try again later.");
  }

  const scored = scoreDrawing(flag, input.drawingDataUrl);
  const gradeSnapshot = currentGradeSnapshot(scored.score);
  const createdAt = now.getTime();
  let row: ResultRow;
  try {
    const resultInput = {
      session_id: sessionId,
      puzzle_id: input.puzzleId,
      date_key: dateKey,
      mode: input.mode,
      pack_key: packKey,
      pack_position: packPosition,
      flag_code: flag.code,
      score: scored.score,
      grade_label: gradeSnapshot.label,
      grade_config_version: gradeSnapshot.version,
      algorithm_version: SCORE_ALGORITHM_VERSION,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      pack_content_version: packContentVersion,
      score_breakdown: scored.breakdown,
      drawing_timeline: input.drawingTimeline ?? null,
      drawing_png_base64: scored.png.toString("base64"),
      created_at: createdAt,
    };
    row = bountyResolution
      ? await database.insertBountyResult({
          sessionId,
          resultKey: randomUUID(),
          dateKey: bountyResolution.board.dateKey,
          targetKey: bountyResolution.target.targetKey,
          result: resultInput,
          now: createdAt,
        })
      : await database.insertResult(resultInput);
  } catch (error) {
    if (input.mode === "bounty" && error instanceof BountyDatabaseError) {
      const mapped = bountyServiceErrorForDatabase(error);
      throw new GameServiceError(mapped.status, mapped.code, mapped.message);
    }
    if (input.mode === "daily" || input.mode === "archive") {
      const existing = input.mode === "daily"
        ? await database.findDailyResult(sessionId, dateKey as string)
        : await database.findArchiveResult(sessionId, dateKey as string);
      if (existing) {
        if (input.mode === "archive") {
          await database.completeArchiveUnlock({
            sessionId,
            dateKey: dateKey as string,
            resultId: existing.id,
            now: now.getTime(),
          });
        }
        const stats = await getStats(sessionId, now);
        return {
          result: toStoredResult(existing, true),
          stats,
          dailyInsights:
            input.mode === "daily"
              ? await getDailyInsights(existing, dateKey as string, stats, now)
              : null,
          dailyRecallHandoff:
            input.mode === "daily"
              ? await readDailyRecallHandoff(sessionId, now, true)
              : null,
          deduplicated: true,
          growthAward:
            input.mode === "daily"
              ? await getGrowthAwardForSource(sessionId, `draw-result:${existing.id}`, now)
              : null,
          packProgress: null,
          bounty: null,
        };
      }
    }
    throw error;
  }
  const stats = await getStats(sessionId, now);
  const meaningfulEvents = input.drawingTimeline?.events.filter(
    (event) => event.tool !== "clear" && event.tool !== "eraser",
  ) ?? [];
  const growthEligibility = !input.drawingTimeline || meaningfulEvents.length === 0
    ? { requestedSteps: 0, reason: "interaction_missing" as const }
    : input.drawingTimeline.durationMs < 750
      ? { requestedSteps: 0, reason: "response_too_fast" as const }
      : input.drawingTimeline.durationMs > 5 * 60_000
        ? { requestedSteps: 0, reason: "response_timed_out" as const }
        : {
            requestedSteps: input.mode === "daily" ? 2 : 1,
            reason: "counted" as const,
          };
  if (input.mode === "archive") {
    await database.completeArchiveUnlock({
      sessionId,
      dateKey: dateKey as string,
      resultId: row.id,
      now: now.getTime(),
    });
  }
  const growthAward = input.mode === "archive" || input.mode === "bounty"
    ? null
    : await processGrowthPlay(sessionId, {
        sourceKey: `draw-result:${row.id}`,
        sourceType:
          input.mode === "daily" ? "daily_draw" : input.mode === "pack" ? "pack" : "practice_draw",
        mode: input.mode === "daily" ? "daily" : "practice",
        dateKey: dateKey ?? utcDateKey(now),
        requestedSteps: growthEligibility.requestedSteps,
        reason: growthEligibility.reason,
      }, now);
  const packProgress = packKey
    ? await recordPackScore(sessionId, {
        packKey,
        flagCode: flag.code,
        score: row.score,
        activity: "draw",
        sourceKey: `pack-draw-result:${row.id}`,
        flagModelVersion: provenance.flagModelVersion,
        canonicalAssetHash: provenance.canonicalAssetHash,
      }, now)
    : null;
  return {
    result: toStoredResult(row, true),
    stats,
    dailyInsights:
      input.mode === "daily"
        ? await getDailyInsights(row, dateKey as string, stats, now)
        : null,
    dailyRecallHandoff:
      input.mode === "daily"
        ? await readDailyRecallHandoff(sessionId, now, true)
        : null,
    deduplicated: false,
    growthAward,
    packProgress,
    bounty: bountyResolution ? bountyResultState(row, bountyResolution.board) : null,
  };
}

export async function deleteSessionData(sessionId: string) {
  return getDatabase().deleteSessionData(sessionId);
}
