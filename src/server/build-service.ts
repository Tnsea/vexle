import { randomUUID } from "node:crypto";

import {
  BUILD_TEMPLATE_SET_VERSION,
  buildTemplateForPattern,
  evaluateBuild,
  getBuildTemplate,
  isBuildPaletteColor,
  isBuildPatternSupported,
  isBuildTemplateId,
  targetBuildColors,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { dailyFlagEntry, findFlag, utcDateKey } from "@/lib/flag-catalog";
import {
  currentFlagModelProvenance,
  resolveFlagModel,
} from "@/lib/flag-model";
import { findPack, parsePackPuzzleId } from "@/lib/packs";
import {
  ArchiveServiceError,
  requireArchiveDayAccess,
} from "@/server/archive-service";
import {
  DatabaseConflictError,
  getDatabase,
  type BuildAttemptRow,
  type BuildRunRow,
} from "@/server/db";
import { getGrowthAwardForSource, processGrowthPlay } from "@/server/growth-service";
import {
  getPackProgressSummary,
  PackServiceError,
  recordPackScore,
  requirePackAccess,
  requirePackRunAccess,
} from "@/server/pack-service";
import type {
  ArchiveBuildStateResponse,
  BuildAttemptView,
  BuildPlayMode,
  BuildRunResponse,
  BuildRunView,
  PackContentVersion,
} from "@/types/api";

export const CLASSIC_BUILD_RULES_VERSION = "classic-build-v1";
export const CLASSIC_BUILD_TEMPLATE_SET_VERSION = BUILD_TEMPLATE_SET_VERSION;
const MAX_BUILD_ATTEMPTS = 6 as const;
const MIN_VALID_BUILD_MS = 750;
const MAX_VALID_BUILD_MS = 30 * 60_000;

export class BuildServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

interface ResolvedBuildPuzzle {
  flag: ReturnType<typeof dailyFlagEntry>;
  dateKey: string | null;
  packKey: string | null;
  packContentVersion: PackContentVersion | null;
  puzzleId: string;
  provenance?: ReturnType<typeof currentFlagModelProvenance>;
}

async function resolveBuildPuzzle(
  sessionId: string,
  mode: BuildPlayMode,
  puzzleId: string | undefined,
  now: Date,
  archiveDateKey?: string,
): Promise<ResolvedBuildPuzzle> {
  if (mode === "daily") {
    const dateKey = utcDateKey(now);
    const flag = dailyFlagEntry(dateKey);
    if (puzzleId !== `daily:${dateKey}:${flag.code}`) {
      throw new BuildServiceError(409, "BUILD_PUZZLE_EXPIRED", "This Daily Build puzzle is no longer active.");
    }
    return { flag, dateKey, packKey: null, packContentVersion: null, puzzleId };
  }
  if (mode === "pack") {
    if (!puzzleId) {
      throw new BuildServiceError(400, "INVALID_BUILD_PUZZLE", "This Pack Build puzzle is invalid.");
    }
    const resolved = parsePackPuzzleId(puzzleId);
    if (!resolved) {
      throw new BuildServiceError(400, "INVALID_BUILD_PUZZLE", "This Pack Build puzzle is invalid.");
    }
    const pack = await requirePackAccess(sessionId, resolved.pack.key, now);
    return {
      flag: resolved.flag,
      dateKey: null,
      packKey: pack.key,
      packContentVersion: pack.contentVersion,
      puzzleId,
    };
  }
  if (mode === "archive") {
    if (!archiveDateKey) {
      throw new BuildServiceError(400, "INVALID_ARCHIVE_DATE", "Choose a valid historical Daily date.");
    }
    const { unlock, flag } = await requireArchiveBuildAccess(sessionId, archiveDateKey, now);
    const expectedPuzzleId = `archive:${archiveDateKey}:${flag.code}`;
    if (puzzleId !== undefined && puzzleId !== expectedPuzzleId) {
      throw new BuildServiceError(400, "INVALID_BUILD_PUZZLE", "This Historical Build puzzle is invalid.");
    }
    const savedModel = resolveFlagModel(
      flag.code,
      unlock.flag_model_version,
      unlock.canonical_asset_hash,
    );
    const provenance = savedModel?.provenance ?? currentFlagModelProvenance(flag);
    return {
      flag: savedModel?.flag ?? flag,
      dateKey: archiveDateKey,
      packKey: null,
      packContentVersion: null,
      puzzleId: expectedPuzzleId,
      provenance,
    };
  }
  const match = puzzleId ? /^practice:([a-z]{2})$/.exec(puzzleId) : null;
  const flag = match ? findFlag(match[1]) : undefined;
  if (!flag || !isBuildPatternSupported(flag.pattern)) {
    throw new BuildServiceError(400, "INVALID_BUILD_PUZZLE", "This Practice Build puzzle is invalid.");
  }
  return { flag, dateKey: null, packKey: null, packContentVersion: null, puzzleId: puzzleId as string };
}

async function requireArchiveBuildAccess(sessionId: string, dateKey: string, now: Date) {
  try {
    return await requireArchiveDayAccess(sessionId, dateKey, now);
  } catch (error) {
    if (error instanceof ArchiveServiceError) {
      throw new BuildServiceError(error.status, error.code, error.message);
    }
    throw error;
  }
}

function requireBuildPackContent(run: BuildRunRow): PackContentVersion | null {
  if (!run.pack_key) return null;
  const pack = findPack(run.pack_key);
  if (
    !pack ||
    run.pack_content_version === null ||
    run.pack_content_version === undefined ||
    run.pack_content_version !== pack.contentVersion
  ) {
    throw new BuildServiceError(
      409,
      "PACK_CONTENT_EXPIRED",
      "This Pack changed after the Build run started. Start a new Pack run.",
    );
  }
  return pack.contentVersion;
}

async function requireBuildMutationAccess(
  run: BuildRunRow,
  now: Date,
  trustedMutationAtMs?: number,
) {
  const packContentVersion = requireBuildPackContent(run);
  if (run.mode === "archive") {
    if (
      !run.date_key ||
      run.pack_key !== null ||
      run.pack_content_version !== null ||
      run.puzzle_id !== `archive:${run.date_key}:${run.flag_code}`
    ) {
      throw new BuildServiceError(
        409,
        "RUN_CONTENT_UNAVAILABLE",
        "This Historical Build run has invalid saved content.",
      );
    }
    const { flag } = await requireArchiveBuildAccess(run.session_id, run.date_key, now);
    if (flag.code !== run.flag_code) {
      throw new BuildServiceError(
        409,
        "ARCHIVE_CONTENT_MISMATCH",
        "This Archive entry no longer matches the saved Daily.",
      );
    }
    return null;
  }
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
      throw new BuildServiceError(error.status, error.code, error.message);
    }
    throw error;
  }
}

function buildRunModel(run: BuildRunRow) {
  const resolved = resolveFlagModel(
    run.flag_code,
    run.flag_model_version,
    run.canonical_asset_hash,
  );
  if (resolved) return resolved;
  const isLegacyPair =
    (run.flag_model_version === null || run.flag_model_version === undefined) &&
    (run.canonical_asset_hash === null || run.canonical_asset_hash === undefined);
  if (run.status === "active" || !isLegacyPair) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Build run uses a flag revision that is no longer available. Start a new run.",
    );
  }
  const flag = findFlag(run.flag_code);
  if (!flag) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Build run uses a flag revision that is no longer available.",
    );
  }
  return { flag, provenance: null };
}

function validateBuildColors(templateId: BuildTemplateId, colorsByRegion: Record<string, string>) {
  const template = getBuildTemplate(templateId);
  const keys = Object.keys(colorsByRegion);
  if (
    keys.length !== template.regions.length ||
    template.regions.some(
      (region) =>
        !Object.hasOwn(colorsByRegion, region.id) ||
        !isBuildPaletteColor(colorsByRegion[region.id]),
    ) ||
    keys.some((key) => !template.regions.some((region) => region.id === key))
  ) {
    throw new BuildServiceError(
      400,
      "INVALID_BUILD_COLORS",
      "Fill every numbered region with a palette colour before submitting.",
    );
  }
}

function attemptView(attempt: BuildAttemptRow): BuildAttemptView {
  return {
    attempt: attempt.attempt_index,
    templateId: attempt.template_id,
    colorsByRegion: attempt.colors_by_region,
    score: attempt.score,
    shapeCorrect: attempt.shape_correct,
    feedback: attempt.feedback,
    submittedAt: new Date(attempt.submitted_at).toISOString(),
  };
}

async function buildRunView(run: BuildRunRow, now: Date): Promise<BuildRunView> {
  const database = getDatabase();
  const packContentVersion = requireBuildPackContent(run);
  const model = buildRunModel(run);
  const [attempts, growthAward, packProgress] = await Promise.all([
    database.listBuildAttempts(run.id),
    run.growth_processed_at === null || run.mode === "archive"
      ? Promise.resolve(null)
      : getGrowthAwardForSource(run.session_id, `build-run:${run.id}`, now),
    run.pack_key
      ? getPackProgressSummary(run.session_id, run.pack_key)
      : Promise.resolve(null),
  ]);
  const { flag } = model;
  const complete = run.status !== "active";
  return {
    id: run.id,
    mode: run.mode,
    packKey: run.pack_key,
    packContentVersion,
    puzzleId: run.puzzle_id,
    dateKey: run.date_key,
    country: flag.country,
    rulesVersion: run.rules_version,
    flagModelVersion: model.provenance?.flagModelVersion ?? null,
    canonicalAssetHash: model.provenance?.canonicalAssetHash ?? null,
    status: run.status,
    attemptsUsed: run.attempts_used,
    attemptsRemaining: Math.max(0, MAX_BUILD_ATTEMPTS - run.attempts_used),
    maxAttempts: MAX_BUILD_ATTEMPTS,
    attempts: attempts.map(attemptView),
    answer: complete
      ? {
          templateId: buildTemplateForPattern(flag.pattern),
          colorsByRegion: targetBuildColors(flag.pattern),
        }
      : null,
    growthAward,
    packProgress,
    createdAt: new Date(run.created_at).toISOString(),
    completedAt: run.completed_at === null ? null : new Date(run.completed_at).toISOString(),
  };
}

async function requireBuildRun(sessionId: string, runId: string) {
  const run = await getDatabase().findBuildRun(sessionId, runId);
  if (!run) throw new BuildServiceError(404, "BUILD_RUN_NOT_FOUND", "This Build run does not exist.");
  return run;
}

export async function createBuildRun(
  sessionId: string,
  mode: BuildPlayMode,
  puzzleId: string | undefined,
  now = new Date(),
  clientRunId?: string,
  archiveDateKey?: string,
): Promise<BuildRunResponse> {
  const database = getDatabase();
  if (clientRunId && mode !== "archive") {
    const existing = await database.findBuildRun(sessionId, clientRunId);
    if (existing && existing.mode === mode && existing.puzzle_id === puzzleId) {
      const reconciled =
        existing.status !== "active" && existing.growth_processed_at === null
          ? await processCompletedBuildGrowth(sessionId, existing, now)
          : existing;
      return {
        serverNow: now.toISOString(),
        run: await buildRunView(reconciled, now),
        deduplicated: true,
      };
    }
  }
  const resolved = await resolveBuildPuzzle(
    sessionId,
    mode,
    puzzleId,
    now,
    archiveDateKey,
  );
  const resolvedPuzzleId = resolved.puzzleId;
  if (clientRunId && mode === "archive") {
    const existing = await database.findBuildRun(sessionId, clientRunId);
    if (existing && existing.mode === mode && existing.puzzle_id === resolvedPuzzleId) {
      await requireBuildMutationAccess(existing, now);
      const reconciled =
        existing.status !== "active" && existing.growth_processed_at === null
          ? await processCompletedBuildGrowth(sessionId, existing, now)
          : existing;
      return {
        serverNow: now.toISOString(),
        run: await buildRunView(reconciled, now),
        deduplicated: true,
      };
    }
  }
  const { flag, dateKey, packKey, packContentVersion } = resolved;
  if (mode === "daily") {
    const existing = await database.findDailyBuildRun(sessionId, dateKey as string);
    if (existing) {
      return { serverNow: now.toISOString(), run: await buildRunView(existing, now), deduplicated: true };
    }
  }
  if (mode === "archive") {
    const existing = await database.findArchiveBuildRun(sessionId, dateKey as string);
    if (existing) {
      await requireBuildMutationAccess(existing, now);
      return { serverNow: now.toISOString(), run: await buildRunView(existing, now), deduplicated: true };
    }
  }
  const provenance = resolved.provenance ?? currentFlagModelProvenance(flag);
  const run: BuildRunRow = {
    id: clientRunId ?? randomUUID(),
    session_id: sessionId,
    puzzle_id: resolvedPuzzleId,
    date_key: dateKey,
    mode,
    pack_key: packKey,
    flag_code: flag.code,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    pack_content_version: packContentVersion,
    rules_version: CLASSIC_BUILD_RULES_VERSION,
    status: "active",
    attempts_used: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: now.getTime(),
    updated_at: now.getTime(),
    completed_at: null,
  };
  try {
    const inserted = await database.insertBuildRun(run);
    return { serverNow: now.toISOString(), run: await buildRunView(inserted, now), deduplicated: false };
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      const byId = await database.findBuildRun(sessionId, run.id);
      if (
        byId &&
        byId.mode === mode &&
        byId.puzzle_id === resolvedPuzzleId &&
        byId.pack_key === packKey
      ) {
        return { serverNow: now.toISOString(), run: await buildRunView(byId, now), deduplicated: true };
      }
    }
    if (mode === "daily" && error instanceof DatabaseConflictError) {
      const existing = await database.findDailyBuildRun(sessionId, dateKey as string);
      if (existing) {
        return { serverNow: now.toISOString(), run: await buildRunView(existing, now), deduplicated: true };
      }
    }
    if (mode === "archive" && error instanceof DatabaseConflictError) {
      const existing = await database.findArchiveBuildRun(sessionId, dateKey as string);
      if (existing) {
        await requireBuildMutationAccess(existing, now);
        return { serverNow: now.toISOString(), run: await buildRunView(existing, now), deduplicated: true };
      }
    }
    throw error;
  }
}

export async function getArchiveBuildState(
  sessionId: string,
  dateKey: string,
  now = new Date(),
): Promise<ArchiveBuildStateResponse> {
  const resolved = await resolveBuildPuzzle(sessionId, "archive", undefined, now, dateKey);
  const run = await getDatabase().findArchiveBuildRun(sessionId, dateKey);
  if (run) await requireBuildMutationAccess(run, now);
  const provenance = run
    ? buildRunModel(run).provenance
    : resolved.provenance;
  if (!provenance) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Historical Build flag revision is unavailable.",
    );
  }
  return {
    serverNow: now.toISOString(),
    dateKey,
    puzzle: {
      id: resolved.puzzleId,
      flagCode: resolved.flag.code,
      country: resolved.flag.country,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
    run: run ? await buildRunView(run, now) : null,
  };
}

export async function getBuildRun(
  sessionId: string,
  runId: string,
  now = new Date(),
): Promise<BuildRunResponse> {
  let run = await requireBuildRun(sessionId, runId);
  if (run.mode === "archive") await requireBuildMutationAccess(run, now);
  if (run.status !== "active" && run.growth_processed_at === null) {
    run = await processCompletedBuildGrowth(sessionId, run, now);
  }
  return { serverNow: now.toISOString(), run: await buildRunView(run, now), deduplicated: true };
}

async function processCompletedBuildGrowth(sessionId: string, run: BuildRunRow, now: Date) {
  if (run.growth_processed_at !== null) return run;
  const trustedMutationAtMs = run.completed_at;
  if ((run.pack_key || run.mode === "archive") && trustedMutationAtMs === null) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This completed Pack Build is missing its trusted completion time.",
    );
  }
  const packContentVersion = await requireBuildMutationAccess(
    run,
    now,
    trustedMutationAtMs ?? undefined,
  );
  const model = resolveFlagModel(
    run.flag_code,
    run.flag_model_version,
    run.canonical_asset_hash,
  );
  if (!model) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Build run uses a flag revision that is no longer available.",
    );
  }
  if (run.mode === "archive") {
    return getDatabase().updateBuildRun(sessionId, run.id, {
      growth_steps_awarded: 0,
      growth_reason: "archive_no_growth",
      growth_processed_at: now.getTime(),
      updated_at: now.getTime(),
    });
  }
  const mutationAtMs = trustedMutationAtMs ?? now.getTime();
  const elapsed = mutationAtMs - run.created_at;
  const eligibility = elapsed < MIN_VALID_BUILD_MS
    ? { requestedSteps: 0, reason: "response_too_fast" as const }
    : elapsed > MAX_VALID_BUILD_MS
      ? { requestedSteps: 0, reason: "response_timed_out" as const }
      : { requestedSteps: run.mode === "daily" ? 2 : 1, reason: "counted" as const };
  const award = await processGrowthPlay(sessionId, {
    sourceKey: `build-run:${run.id}`,
    sourceType: run.mode === "daily" ? "daily_build" : run.mode === "pack" ? "pack" : "practice_build",
    mode: run.mode === "daily" ? "daily" : "practice",
    dateKey: run.date_key ?? utcDateKey(new Date(mutationAtMs)),
    requestedSteps: eligibility.requestedSteps,
    reason: eligibility.reason,
  }, now);
  if (run.pack_key) {
    if (!packContentVersion) {
      throw new BuildServiceError(409, "PACK_CONTENT_EXPIRED", "This Pack revision is unavailable.");
    }
    const attempts = await getDatabase().listBuildAttempts(run.id);
    const bestScore = attempts.reduce((best, attempt) => Math.max(best, attempt.score), 0);
    await recordPackScore(sessionId, {
      packKey: run.pack_key,
      flagCode: run.flag_code,
      score: bestScore,
      activity: "build",
      sourceKey: `pack-build-run:${run.id}`,
      flagModelVersion: model.provenance.flagModelVersion,
      canonicalAssetHash: model.provenance.canonicalAssetHash,
      trustedRunCreatedAtMs: run.created_at,
      trustedMutationAtMs: mutationAtMs,
      trustedPackContentVersion: packContentVersion,
    }, now);
  }
  return getDatabase().updateBuildRun(sessionId, run.id, {
    growth_steps_awarded: award.steps,
    growth_reason: award.reason,
    growth_processed_at: now.getTime(),
    updated_at: now.getTime(),
  });
}

export async function submitBuildAttempt(
  sessionId: string,
  runId: string,
  input: {
    clientAttemptId: string;
    templateId: string;
    colorsByRegion: Record<string, string>;
  },
  now = new Date(),
): Promise<BuildRunResponse> {
  const database = getDatabase();
  let run = await requireBuildRun(sessionId, runId);
  const previousAttempts = await database.listBuildAttempts(run.id);
  const savedAttempt = previousAttempts.find((attempt) => attempt.id === input.clientAttemptId);
  if (savedAttempt) {
    await requireBuildMutationAccess(run, now, savedAttempt.submitted_at);
    if (run.status !== "active" && run.growth_processed_at === null) {
      run = await processCompletedBuildGrowth(sessionId, run, now);
    }
    return { serverNow: now.toISOString(), run: await buildRunView(run, now), deduplicated: true };
  }
  if (run.status !== "active") {
    throw new BuildServiceError(409, "BUILD_RUN_COMPLETE", "This Build run is already complete.");
  }
  requireBuildPackContent(run);
  const model = resolveFlagModel(
    run.flag_code,
    run.flag_model_version,
    run.canonical_asset_hash,
  );
  if (!model) {
    throw new BuildServiceError(
      409,
      "RUN_CONTENT_UNAVAILABLE",
      "This Build run uses a flag revision that is no longer available. Start a new run.",
    );
  }
  if (!isBuildTemplateId(input.templateId)) {
    throw new BuildServiceError(400, "INVALID_BUILD_TEMPLATE", "Choose one of the available flag structures.");
  }
  validateBuildColors(input.templateId, input.colorsByRegion);
  if (previousAttempts.length >= MAX_BUILD_ATTEMPTS || run.attempts_used >= MAX_BUILD_ATTEMPTS) {
    throw new BuildServiceError(409, "BUILD_ATTEMPTS_EXHAUSTED", "All six Build attempts have been used.");
  }
  await requireBuildMutationAccess(run, now);
  const evaluated = evaluateBuild(model.flag.pattern, input.templateId, input.colorsByRegion);
  const attemptIndex = previousAttempts.length + 1;
  const won = evaluated.score === 100;
  const failed = !won && attemptIndex >= MAX_BUILD_ATTEMPTS;
  const attempt: BuildAttemptRow = {
    id: input.clientAttemptId,
    run_id: run.id,
    attempt_index: attemptIndex,
    template_id: input.templateId,
    colors_by_region: input.colorsByRegion,
    score: evaluated.score,
    shape_correct: evaluated.shapeCorrect,
    feedback: evaluated.feedback,
    submitted_at: now.getTime(),
  };
  try {
    const committed = await database.commitBuildAttempt({
      sessionId,
      attempt,
      nextStatus: won ? "won" : failed ? "failed" : "active",
      now: now.getTime(),
    });
    run = committed.run;
    if (committed.deduplicated) {
      if (run.status !== "active" && run.growth_processed_at === null) {
        run = await processCompletedBuildGrowth(sessionId, run, now);
      }
      return { serverNow: now.toISOString(), run: await buildRunView(run, now), deduplicated: true };
    }
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      const attempts = await database.listBuildAttempts(run.id);
      if (attempts.some((candidate) => candidate.id === input.clientAttemptId)) {
        run = (await database.findBuildRun(sessionId, run.id)) ?? run;
        if (run.status !== "active" && run.growth_processed_at === null) {
          run = await processCompletedBuildGrowth(sessionId, run, now);
        }
        return { serverNow: now.toISOString(), run: await buildRunView(run, now), deduplicated: true };
      }
      throw new BuildServiceError(409, "BUILD_ATTEMPT_CONFLICT", "Another Build attempt was saved first. Refresh to continue.");
    }
    throw error;
  }
  if (run.status !== "active") run = await processCompletedBuildGrowth(sessionId, run, now);
  return { serverNow: now.toISOString(), run: await buildRunView(run, now), deduplicated: false };
}
