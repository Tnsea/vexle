import { randomUUID } from "node:crypto";

import {
  buildTemplateForPattern,
  getBuildTemplate,
  isBuildPaletteColor,
  isBuildTemplateId,
  targetBuildColors,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { findFlag, utcDateKey } from "@/lib/flag-catalog";
import {
  currentFlagModelProvenance,
  resolveFlagModel,
} from "@/lib/flag-model";
import { findPack } from "@/lib/packs";
import {
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_MAX_VALID_RESPONSE_MS,
  RECALL_MIN_VALID_RESPONSE_MS,
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundsForSeed,
  scoreRecallRound,
} from "@/lib/recall-mode";
import {
  ArchiveServiceError,
  requireArchiveDayAccess,
} from "@/server/archive-service";
import {
  DatabaseConflictError,
  getDatabase,
  type RecallRoundRow,
  type RecallRunRow,
} from "@/server/db";
import {
  getGrowthAwardForSource,
  getGrowthState,
  processGrowthPlay,
} from "@/server/growth-service";
import {
  getPackProgressSummary,
  PackServiceError,
  recordPackScore,
  requirePackAccess,
  requirePackRunAccess,
} from "@/server/pack-service";
import type {
  RecallPlayMode,
  RecallRoundResult,
  RecallRoundView,
  RecallRunResponse,
  RecallRunView,
  RecallStateResponse,
  PackContentVersion,
} from "@/types/api";

const EYES_UP_MS = 900;

export class RecallServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function requireArchiveRecallDateAccess(
  sessionId: string,
  dateKey: string,
  now: Date,
) {
  try {
    return await requireArchiveDayAccess(sessionId, dateKey, now);
  } catch (error) {
    if (error instanceof ArchiveServiceError) {
      throw new RecallServiceError(error.status, error.code, error.message);
    }
    throw error;
  }
}

function requireRecallPackContent(run: RecallRunRow): PackContentVersion | null {
  if (!run.pack_key) return null;
  const pack = findPack(run.pack_key);
  if (
    !pack ||
    run.pack_content_version === null ||
    run.pack_content_version === undefined ||
    run.pack_content_version !== pack.contentVersion
  ) {
    throw new RecallServiceError(
      409,
      "PACK_CONTENT_EXPIRED",
      "This Pack changed after the Recall run started. Start a new Pack run.",
    );
  }
  return pack.contentVersion;
}

async function requireRecallMutationAccess(
  run: RecallRunRow,
  now: Date,
  trustedMutationAtMs?: number,
) {
  if (run.mode === "archive") {
    if (!run.date_key || run.pack_key !== null || run.pack_content_version !== null) {
      throw new RecallServiceError(
        409,
        "ARCHIVE_RECALL_CONTENT_MISMATCH",
        "This Historical Recall no longer matches its Archive date.",
      );
    }
    await requireArchiveRecallDateAccess(run.session_id, run.date_key, now);
    return null;
  }
  const packContentVersion = requireRecallPackContent(run);
  if (!run.pack_key) return packContentVersion;
  try {
    await requirePackRunAccess(
      run.session_id,
      run.pack_key,
      run.created_at,
      now,
      trustedMutationAtMs,
      packContentVersion,
    );
    return packContentVersion;
  } catch (error) {
    if (error instanceof PackServiceError) {
      throw new RecallServiceError(error.status, error.code, error.message);
    }
    throw error;
  }
}

function recallRoundModel(row: RecallRoundRow, allowCurrentFallback: boolean) {
  const resolved = resolveFlagModel(
    row.flag_code,
    row.flag_model_version,
    row.canonical_asset_hash,
  );
  if (resolved) return resolved;
  const isLegacyPair =
    (row.flag_model_version === null || row.flag_model_version === undefined) &&
    (row.canonical_asset_hash === null || row.canonical_asset_hash === undefined);
  if (!allowCurrentFallback || !isLegacyPair) {
    throw new RecallServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Recall run uses a flag revision that is no longer available. Start a new run.",
    );
  }
  const flag = findFlag(row.flag_code);
  if (!flag) {
    throw new RecallServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Recall run uses a flag revision that is no longer available.",
    );
  }
  return { flag, provenance: null };
}

function dayBounds(dateKey: string) {
  const startsAt = `${dateKey}T00:00:00.000Z`;
  return {
    startsAt,
    endsAt: new Date(Date.parse(startsAt) + 86_400_000).toISOString(),
  };
}

function currentRecallStreak(dateKeys: readonly string[], now: Date) {
  const dayMs = 86_400_000;
  const days = new Set(
    dateKeys.map((dateKey) => Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / dayMs)),
  );
  const today = Math.floor(Date.parse(`${utcDateKey(now)}T00:00:00.000Z`) / dayMs);
  let cursor = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

function roundResultView(
  row: RecallRoundRow,
  model: ReturnType<typeof recallRoundModel>,
): RecallRoundResult | null {
  if (
    row.submitted_at === null ||
    row.selected_template_id === null ||
    row.colors_by_region === null ||
    row.accuracy === null ||
    row.memory_strength === null ||
    row.base_points === null ||
    row.final_points === null ||
    row.response_ms === null ||
    row.shape_correct === null
  ) {
    return null;
  }
  return {
    round: row.round_index,
    country: model.flag.country,
    flagCode: row.flag_code,
    flagModelVersion: model.provenance?.flagModelVersion ?? null,
    canonicalAssetHash: model.provenance?.canonicalAssetHash ?? null,
    selectedTemplateId: row.selected_template_id,
    colorsByRegion: row.colors_by_region,
    accuracy: row.accuracy,
    memoryStrength: row.memory_strength,
    basePoints: row.base_points,
    multiplier: row.multiplier,
    points: row.final_points,
    responseMs: row.response_ms,
    shapeCorrect: row.shape_correct,
  };
}

function roundView(
  row: RecallRoundRow,
  now: Date,
  allowCurrentFallback: boolean,
): RecallRoundView {
  const nowMs = now.getTime();
  const flashEndsAt = row.flash_ends_at;
  const status = row.submitted_at !== null
    ? "completed"
    : row.flash_started_at === null
      ? "ready"
      : flashEndsAt !== null && nowMs < flashEndsAt
        ? "flashing"
        : "answering";
  const model = recallRoundModel(row, allowCurrentFallback);
  const { flag } = model;
  const canReceiveFlashTarget =
    row.flash_starts_at !== null && flashEndsAt !== null && nowMs < flashEndsAt;
  return {
    round: row.round_index,
    flagModelVersion: model.provenance?.flagModelVersion ?? null,
    canonicalAssetHash: model.provenance?.canonicalAssetHash ?? null,
    difficulty: row.difficulty,
    flashMs: row.flash_ms,
    multiplier: row.multiplier,
    templateChoices: row.template_choices,
    status,
    flashStartsAt:
      row.flash_starts_at === null ? null : new Date(row.flash_starts_at).toISOString(),
    flashEndsAt: flashEndsAt === null ? null : new Date(flashEndsAt).toISOString(),
    flashTarget: canReceiveFlashTarget
      ? {
          flagCode: flag.code,
          flagModelVersion: model.provenance?.flagModelVersion ?? null,
          canonicalAssetHash: model.provenance?.canonicalAssetHash ?? null,
          templateId: buildTemplateForPattern(flag.pattern),
          colorsByRegion: targetBuildColors(flag.pattern),
        }
      : null,
    selectedTemplateId: row.selected_template_id,
    result: roundResultView(row, model),
  };
}

async function runView(run: RecallRunRow, now: Date): Promise<RecallRunView> {
  const database = getDatabase();
  const packContentVersion = requireRecallPackContent(run);
  const [rounds, growthAward, packProgress] = await Promise.all([
    database.listRecallRounds(run.id),
    run.growth_processed_at === null
      ? Promise.resolve(null)
      : getGrowthAwardForSource(run.session_id, `recall-run:${run.id}`, now),
    run.pack_key
      ? getPackProgressSummary(run.session_id, run.pack_key)
      : Promise.resolve(null),
  ]);
  return {
    id: run.id,
    mode: run.mode,
    packKey: run.pack_key,
    packContentVersion,
    dateKey: run.date_key,
    rulesVersion: run.rules_version,
    status: run.status,
    currentRound: run.current_round,
    totalPoints: run.total_points,
    rank: run.rank,
    streak: run.streak,
    createdAt: new Date(run.created_at).toISOString(),
    completedAt: run.completed_at === null ? null : new Date(run.completed_at).toISOString(),
    rounds: rounds.map((round) => roundView(round, now, run.status === "completed")),
    growthAward,
    packProgress,
  };
}

async function responseEnvelope(
  sessionId: string,
  run: RecallRunRow | null,
  now: Date,
): Promise<Omit<RecallStateResponse, "run"> & { run: RecallRunView | null }> {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const [dailyDraw, growthState] = await Promise.all([
    database.findDailyResult(sessionId, dateKey),
    getGrowthState(sessionId, now),
  ]);
  return {
    serverNow: now.toISOString(),
    nextDailyAt: dayBounds(dateKey).endsAt,
    dailyUnlocked: Boolean(dailyDraw),
    dailyLockReason: dailyDraw ? null : "complete_daily_draw",
    run: run ? await runView(run, now) : null,
    growth: growthState.progress,
  };
}

async function requireRun(sessionId: string, runId: string) {
  const run = await getDatabase().findRecallRun(sessionId, runId);
  if (!run) throw new RecallServiceError(404, "RECALL_RUN_NOT_FOUND", "This Recall run does not exist.");
  return run;
}

async function requireCurrentRound(
  sessionId: string,
  runId: string,
  roundIndex: number,
) {
  const database = getDatabase();
  const run = await requireRun(sessionId, runId);
  requireRecallPackContent(run);
  if (run.status === "completed") {
    throw new RecallServiceError(409, "RECALL_RUN_COMPLETE", "This Recall run is already complete.");
  }
  if (run.current_round !== roundIndex) {
    throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete the current Recall round first.");
  }
  const rounds = await database.listRecallRounds(runId);
  rounds.forEach((candidate) => recallRoundModel(candidate, false));
  const round = rounds.find(
    (item) => item.round_index === roundIndex,
  );
  if (!round) throw new RecallServiceError(404, "RECALL_ROUND_NOT_FOUND", "This Recall round does not exist.");
  const model = recallRoundModel(round, false);
  return { run, round, model };
}

export async function getDailyRecallState(
  sessionId: string,
  now = new Date(),
): Promise<RecallStateResponse> {
  const dateKey = utcDateKey(now);
  let run = (await getDatabase().findDailyRecallRun(sessionId, dateKey)) ?? null;
  if (run?.status === "completed" && run.growth_processed_at === null) {
    run = await processCompletedGrowth(sessionId, run, now);
  }
  return responseEnvelope(sessionId, run, now);
}

export async function getArchiveRecallState(
  sessionId: string,
  dateKey: string,
  now = new Date(),
): Promise<RecallStateResponse> {
  await requireArchiveRecallDateAccess(sessionId, dateKey, now);
  const run = (await getDatabase().findArchiveRecallRun(sessionId, dateKey)) ?? null;
  return responseEnvelope(sessionId, run, now);
}

export async function createRecallRun(
  sessionId: string,
  mode: RecallPlayMode,
  now = new Date(),
  packKey?: string,
  clientRunId?: string,
  archiveDateKey?: string,
): Promise<RecallRunResponse> {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  if (clientRunId) {
    const existing = await database.findRecallRun(sessionId, clientRunId);
    const requestedPackKey = packKey ? findPack(packKey)?.key ?? packKey : null;
    if (
      existing &&
      existing.mode === mode &&
      existing.pack_key === (mode === "pack" ? requestedPackKey : null) &&
      existing.date_key === (
        mode === "daily" ? dateKey : mode === "archive" ? archiveDateKey ?? null : null
      )
    ) {
      await requireRecallMutationAccess(existing, now);
      const reconciled =
        existing.status === "completed" && existing.growth_processed_at === null
          ? await processCompletedGrowth(sessionId, existing, now)
          : existing;
      return {
        ...(await responseEnvelope(sessionId, reconciled, now)),
        run: await runView(reconciled, now),
        deduplicated: true,
      };
    }
  }
  if (mode === "daily") {
    if (!(await database.findDailyResult(sessionId, dateKey))) {
      throw new RecallServiceError(
        409,
        "DAILY_RECALL_LOCKED",
        "Complete today's Daily Draw before starting Daily Recall.",
      );
    }
    const existing = await database.findDailyRecallRun(sessionId, dateKey);
    if (existing) {
      const reconciled =
        existing.status === "completed" && existing.growth_processed_at === null
          ? await processCompletedGrowth(sessionId, existing, now)
          : existing;
      return { ...(await responseEnvelope(sessionId, reconciled, now)), run: await runView(reconciled, now), deduplicated: true };
    }
  }
  if (mode === "archive") {
    if (!archiveDateKey) {
      throw new RecallServiceError(
        400,
        "ARCHIVE_RECALL_DATE_REQUIRED",
        "Choose an unlocked historical Daily before starting Recall.",
      );
    }
    await requireArchiveRecallDateAccess(sessionId, archiveDateKey, now);
    const existing = await database.findArchiveRecallRun(sessionId, archiveDateKey);
    if (existing) {
      const reconciled =
        existing.status === "completed" && existing.growth_processed_at === null
          ? await processCompletedGrowth(sessionId, existing, now)
          : existing;
      return {
        ...(await responseEnvelope(sessionId, reconciled, now)),
        run: await runView(reconciled, now),
        deduplicated: true,
      };
    }
  }

  const pack = mode === "pack"
    ? await requirePackAccess(sessionId, packKey ?? "", now)
    : null;

  const runId = clientRunId ?? randomUUID();
  const runDateKey = mode === "archive" ? archiveDateKey! : dateKey;
  const seed = mode === "daily" || mode === "archive"
    ? `daily:${runDateKey}`
    : `${mode}:${pack?.key ?? "world"}:${runId}`;
  const definitions = recallRoundsForSeed(seed, pack?.flagCodes);
  const createdAt = now.getTime();
  const run: RecallRunRow = {
    id: runId,
    session_id: sessionId,
    date_key: mode === "daily" || mode === "archive" ? runDateKey : null,
    mode,
    pack_key: pack?.key ?? null,
    pack_content_version: pack?.contentVersion ?? null,
    rules_version: RECALL_RULES_VERSION,
    status: "active",
    current_round: 1,
    total_points: 0,
    rank: null,
    streak: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: createdAt,
    updated_at: createdAt,
    completed_at: null,
  };
  const rounds: RecallRoundRow[] = definitions.map((definition) => {
    const provenance = currentFlagModelProvenance(definition.flag);
    return {
      run_id: runId,
      round_index: definition.round,
      flag_code: definition.flag.code,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      difficulty: definition.difficulty,
      flash_ms: definition.flashMs,
      multiplier: definition.multiplier,
      template_choices: definition.templateChoices,
      flash_started_at: null,
      flash_starts_at: null,
      flash_ends_at: null,
      selected_template_id: null,
      colors_by_region: null,
      accuracy: null,
      memory_strength: null,
      base_points: null,
      final_points: null,
      response_ms: null,
      shape_correct: null,
      submitted_at: null,
    };
  });
  let created: RecallRunRow;
  try {
    created = await database.insertRecallRun(run, rounds);
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      const byId = await database.findRecallRun(sessionId, runId);
      if (
        byId &&
        byId.mode === mode &&
        byId.pack_key === (pack?.key ?? null) &&
        byId.date_key === (mode === "daily" || mode === "archive" ? runDateKey : null)
      ) {
        return {
          ...(await responseEnvelope(sessionId, byId, now)),
          run: await runView(byId, now),
          deduplicated: true,
        };
      }
    }
    if (mode === "daily" && error instanceof DatabaseConflictError) {
      const existing = await database.findDailyRecallRun(sessionId, dateKey);
      if (existing) {
        return { ...(await responseEnvelope(sessionId, existing, now)), run: await runView(existing, now), deduplicated: true };
      }
    }
    if (mode === "archive" && error instanceof DatabaseConflictError) {
      const existing = await database.findArchiveRecallRun(sessionId, runDateKey);
      if (existing) {
        return {
          ...(await responseEnvelope(sessionId, existing, now)),
          run: await runView(existing, now),
          deduplicated: true,
        };
      }
    }
    throw error;
  }
  const started = await startRecallRound(sessionId, created.id, 1, now);
  return { ...started, deduplicated: false };
}

export async function startRecallRound(
  sessionId: string,
  runId: string,
  roundIndex: number,
  now = new Date(),
): Promise<RecallRunResponse> {
  const database = getDatabase();
  const { run, round } = await requireCurrentRound(sessionId, runId, roundIndex);
  await requireRecallMutationAccess(run, now);
  if (round.flash_started_at !== null) {
    const envelope = await responseEnvelope(sessionId, run, now);
    return { ...envelope, run: await runView(run, now), deduplicated: true };
  }
  if (round.submitted_at !== null) {
    throw new RecallServiceError(409, "ROUND_ALREADY_SUBMITTED", "This Recall round is already complete.");
  }
  if (roundIndex > 1) {
    const previous = (await database.listRecallRounds(runId)).find(
      (item) => item.round_index === roundIndex - 1,
    );
    if (!previous?.submitted_at) {
      throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete the previous Recall round first.");
    }
  }
  const flashStartedAt = now.getTime();
  await database.startRecallRound(runId, roundIndex, {
    flash_started_at: flashStartedAt,
    flash_starts_at: flashStartedAt + EYES_UP_MS,
    flash_ends_at: flashStartedAt + EYES_UP_MS + round.flash_ms,
  });
  const updated = await database.updateRecallRun(sessionId, runId, { updated_at: now.getTime() });
  const envelope = await responseEnvelope(sessionId, updated, now);
  return { ...envelope, run: await runView(updated, now), deduplicated: round.flash_started_at !== null };
}

export async function selectRecallRoundTemplate(
  sessionId: string,
  runId: string,
  roundIndex: number,
  templateId: string,
  now = new Date(),
): Promise<RecallRunResponse> {
  const database = getDatabase();
  const { run, round } = await requireCurrentRound(sessionId, runId, roundIndex);
  await requireRecallMutationAccess(run, now);
  if (!isBuildTemplateId(templateId) || !round.template_choices.includes(templateId)) {
    throw new RecallServiceError(400, "INVALID_RECALL_TEMPLATE", "Choose one of this round's structures.");
  }
  if (round.flash_ends_at === null || now.getTime() < round.flash_ends_at) {
    throw new RecallServiceError(409, "FLASH_STILL_ACTIVE", "Wait until the flag has disappeared.");
  }
  if (round.submitted_at !== null) {
    const envelope = await responseEnvelope(sessionId, run, now);
    return { ...envelope, run: await runView(run, now), deduplicated: true };
  }
  if (round.selected_template_id === templateId) {
    const envelope = await responseEnvelope(sessionId, run, now);
    return { ...envelope, run: await runView(run, now), deduplicated: true };
  }
  await database.selectRecallTemplate(runId, roundIndex, templateId);
  const updated = await database.updateRecallRun(sessionId, runId, { updated_at: now.getTime() });
  const envelope = await responseEnvelope(sessionId, updated, now);
  return { ...envelope, run: await runView(updated, now), deduplicated: false };
}

function validateRegionColors(templateId: BuildTemplateId, colorsByRegion: Record<string, string>) {
  const template = getBuildTemplate(templateId);
  const keys = Object.keys(colorsByRegion);
  if (
    keys.length !== template.regions.length ||
    template.regions.some(
      (region) => !Object.hasOwn(colorsByRegion, region.id) || !isBuildPaletteColor(colorsByRegion[region.id]),
    ) ||
    keys.some((key) => !template.regions.some((region) => region.id === key))
  ) {
    throw new RecallServiceError(
      400,
      "INVALID_RECALL_COLORS",
      "Fill every numbered region with a palette colour before submitting.",
    );
  }
}

function growthEligibility(rounds: readonly RecallRoundRow[]) {
  if (rounds.some((round) => (round.response_ms ?? 0) < RECALL_MIN_VALID_RESPONSE_MS)) {
    return { requestedSteps: 0, reason: "response_too_fast" } as const;
  }
  if (rounds.some((round) => (round.response_ms ?? Number.POSITIVE_INFINITY) > RECALL_MAX_VALID_RESPONSE_MS)) {
    return { requestedSteps: 0, reason: "response_timed_out" } as const;
  }
  return { requestedSteps: 1, reason: "counted" } as const;
}

async function processCompletedGrowth(
  sessionId: string,
  run: RecallRunRow,
  now: Date,
): Promise<RecallRunRow> {
  if (run.growth_processed_at !== null) return run;
  const trustedMutationAtMs = run.completed_at;
  if (run.mode === "archive") {
    if (trustedMutationAtMs === null) {
      throw new RecallServiceError(
        409,
        "RUN_CONTENT_UNAVAILABLE",
        "This completed Historical Recall is missing its trusted completion time.",
      );
    }
    await requireRecallMutationAccess(run, now, trustedMutationAtMs);
    return getDatabase().updateRecallRun(sessionId, run.id, {
      growth_steps_awarded: 0,
      growth_reason: "archive_no_growth",
      growth_processed_at: trustedMutationAtMs,
      updated_at: Math.max(run.updated_at, trustedMutationAtMs),
    });
  }
  if (run.pack_key && trustedMutationAtMs === null) {
    throw new RecallServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This completed Pack Recall is missing its trusted completion time.",
    );
  }
  const packContentVersion = await requireRecallMutationAccess(
    run,
    now,
    trustedMutationAtMs ?? undefined,
  );
  const mutationAtMs = trustedMutationAtMs ?? now.getTime();
  const database = getDatabase();
  const rounds = await database.listRecallRounds(run.id);
  const resolvedModels = rounds.map((round) => resolveFlagModel(
    round.flag_code,
    round.flag_model_version,
    round.canonical_asset_hash,
  ));
  if (resolvedModels.some((model) => model === null)) {
    const allLegacy = rounds.every((round) =>
      (round.flag_model_version === null || round.flag_model_version === undefined) &&
      (round.canonical_asset_hash === null || round.canonical_asset_hash === undefined));
    if (allLegacy) return run;
    throw new RecallServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Recall run uses a flag revision that is no longer available.",
    );
  }
  const eligibility = growthEligibility(rounds);
  const requestedSteps = eligibility.requestedSteps > 0
    ? run.mode === "daily" ? 2 : 1
    : 0;
  const award = await processGrowthPlay(sessionId, {
    sourceKey: `recall-run:${run.id}`,
    sourceType: run.mode === "daily" ? "daily_recall" : run.mode === "pack" ? "pack" : "practice_recall",
    mode: run.mode === "daily" ? "daily" : "practice",
    dateKey: run.date_key ?? utcDateKey(new Date(mutationAtMs)),
    requestedSteps,
    reason: eligibility.reason,
  }, now);
  if (run.pack_key) {
    if (!packContentVersion) {
      throw new RecallServiceError(409, "PACK_CONTENT_EXPIRED", "This Pack revision is unavailable.");
    }
    for (const [index, round] of rounds.entries()) {
      if (round.accuracy === null) continue;
      const model = resolvedModels[index]!;
      if (!model) throw new Error("Validated Recall model was not retained.");
      await recordPackScore(sessionId, {
        packKey: run.pack_key,
        flagCode: round.flag_code,
        score: round.accuracy,
        activity: "recall",
        sourceKey: `pack-recall-run:${run.id}:round:${round.round_index}`,
        flagModelVersion: model.provenance.flagModelVersion,
        canonicalAssetHash: model.provenance.canonicalAssetHash,
        trustedRunCreatedAtMs: run.created_at,
        trustedMutationAtMs: mutationAtMs,
        trustedPackContentVersion: packContentVersion,
      }, now);
    }
  }
  return database.updateRecallRun(sessionId, run.id, {
    growth_steps_awarded: award.steps,
    growth_reason: award.reason,
    growth_processed_at: now.getTime(),
    updated_at: now.getTime(),
  });
}

async function advanceSubmittedRecallRound(
  sessionId: string,
  run: RecallRunRow,
  roundIndex: number,
  rounds: readonly RecallRoundRow[],
  now: Date,
) {
  if (run.status === "completed") {
    return run.growth_processed_at === null
      ? processCompletedGrowth(sessionId, run, now)
      : run;
  }
  if (run.current_round > roundIndex) return run;
  if (run.current_round !== roundIndex) {
    throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete the current Recall round first.");
  }

  requireRecallPackContent(run);
  rounds.forEach((candidate) => recallRoundModel(candidate, false));
  const submittedRound = rounds.find((candidate) => candidate.round_index === roundIndex);
  const submittedAt = submittedRound?.submitted_at;
  if (
    submittedAt === null ||
    submittedAt === undefined ||
    !Number.isSafeInteger(submittedAt) ||
    submittedAt < run.created_at ||
    submittedAt > now.getTime()
  ) {
    throw new RecallServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Recall round is missing its trusted submission time.",
    );
  }
  if (
    rounds.some(
      (candidate) => candidate.round_index <= roundIndex && candidate.submitted_at === null,
    )
  ) {
    throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete the previous Recall round first.");
  }
  await requireRecallMutationAccess(run, now, submittedAt);

  const totalPoints = Math.min(
    RECALL_PRACTICE_MAX_POINTS,
    rounds.reduce((total, item) => total + (item.final_points ?? 0), 0),
  );
  const database = getDatabase();
  if (roundIndex < 3) {
    return database.updateRecallRun(sessionId, run.id, {
      current_round: roundIndex + 1,
      total_points: totalPoints,
      updated_at: now.getTime(),
    });
  }
  if (rounds.some((candidate) => candidate.round_index <= 3 && candidate.submitted_at === null)) {
    throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete every Recall round first.");
  }
  let completed = await database.updateRecallRun(sessionId, run.id, {
    status: "completed",
    total_points: totalPoints,
    rank: recallRank(totalPoints),
    completed_at: submittedAt,
    updated_at: now.getTime(),
  });
  if (completed.mode === "daily") {
    const completionTime = new Date(submittedAt);
    const streak = currentRecallStreak(
      await database.listCompletedDailyRecallDates(sessionId),
      completionTime,
    );
    completed = await database.updateRecallRun(sessionId, run.id, {
      streak,
      updated_at: now.getTime(),
    });
  }
  return processCompletedGrowth(sessionId, completed, now);
}

export async function submitRecallRound(
  sessionId: string,
  runId: string,
  roundIndex: number,
  colorsByRegion: Record<string, string>,
  now = new Date(),
): Promise<RecallRunResponse> {
  const database = getDatabase();
  let run = await requireRun(sessionId, runId);
  const storedRounds = await database.listRecallRounds(runId);
  const round = storedRounds.find(
    (item) => item.round_index === roundIndex,
  );
  if (!round) {
    throw new RecallServiceError(404, "RECALL_ROUND_NOT_FOUND", "This Recall round does not exist.");
  }
  if (round.submitted_at !== null) {
    await requireRecallMutationAccess(run, now, round.submitted_at);
    run = await advanceSubmittedRecallRound(sessionId, run, roundIndex, storedRounds, now);
    const envelope = await responseEnvelope(sessionId, run, now);
    return { ...envelope, run: await runView(run, now), deduplicated: true };
  }
  await requireRecallMutationAccess(run, now);
  if (run.status === "completed") {
    throw new RecallServiceError(409, "RECALL_RUN_COMPLETE", "This Recall run is already complete.");
  }
  requireRecallPackContent(run);
  storedRounds.forEach((candidate) => recallRoundModel(candidate, false));
  const model = recallRoundModel(round, false);
  if (run.current_round !== roundIndex) {
    throw new RecallServiceError(409, "ROUND_OUT_OF_ORDER", "Complete the current Recall round first.");
  }
  if (round.flash_ends_at === null || now.getTime() < round.flash_ends_at) {
    throw new RecallServiceError(409, "FLASH_STILL_ACTIVE", "Wait until the flag has disappeared.");
  }
  if (!round.selected_template_id) {
    throw new RecallServiceError(409, "RECALL_TEMPLATE_REQUIRED", "Choose the flag structure first.");
  }
  validateRegionColors(round.selected_template_id, colorsByRegion);
  const definition = {
    round: round.round_index as 1 | 2 | 3,
    flashMs: round.flash_ms,
    multiplier: round.multiplier,
    difficulty: round.difficulty,
    flag: model.flag,
    templateChoices: round.template_choices,
  };
  const responseMs = Math.max(0, now.getTime() - round.flash_ends_at);
  const scored = scoreRecallRound(
    definition,
    round.selected_template_id,
    colorsByRegion,
    responseMs,
  );
  await database.submitRecallRound(runId, roundIndex, {
    colors_by_region: colorsByRegion,
    accuracy: scored.accuracy,
    memory_strength: scored.memoryStrength,
    base_points: scored.basePoints,
    final_points: scored.points,
    response_ms: scored.responseMs,
    shape_correct: scored.evaluation.shapeCorrect,
    submitted_at: now.getTime(),
  });
  const completedRounds = await database.listRecallRounds(runId);
  const updated = await advanceSubmittedRecallRound(
    sessionId,
    run,
    roundIndex,
    completedRounds,
    now,
  );
  const envelope = await responseEnvelope(sessionId, updated, now);
  return { ...envelope, run: await runView(updated, now), deduplicated: false };
}

export async function getRecallRun(
  sessionId: string,
  runId: string,
  now = new Date(),
): Promise<RecallRunResponse> {
  let run = await requireRun(sessionId, runId);
  await requireRecallMutationAccess(run, now);
  if (run.status === "completed" && run.growth_processed_at === null) {
    run = await processCompletedGrowth(sessionId, run, now);
  }
  const envelope = await responseEnvelope(sessionId, run, now);
  return { ...envelope, run: await runView(run, now), deduplicated: true };
}
