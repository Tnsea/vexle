import { dailyFlagEntry } from "@/lib/flag-catalog";
import {
  evaluateBuild,
  getBuildTemplate,
  isBuildPaletteColor,
  isBuildTemplateId,
} from "@/lib/build-mode";
import { resolveFlagModel } from "@/lib/flag-model";
import { findPack, resolvePackContentFlag } from "@/lib/packs";
import type {
  BuildAttemptRow,
  BuildStatsRowsRecord,
  BuildStatsRunRow,
} from "@/server/db";
import type {
  BuildStatsHistoryItem,
  BuildStatsModeFilter,
} from "@/types/api";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PACK_KEY_PATTERN = /^[a-z0-9-]{3,80}$/;
const PACK_VERSION_PATTERN = /^[a-z0-9-]{1,80}$/;
const MAX_JS_DATE_MS = 8_640_000_000_000_000;
const ARCHIVED_PACK_TITLE = "Archived Pack";

export interface ValidatedBuildStatsRun {
  id: string;
  dateKey: string | null;
  mode: BuildStatsRunRow["mode"];
  status: BuildStatsRunRow["status"];
  attemptsUsed: number;
  bestScore: number;
  finalScore: number;
  completedAt: number;
  history: BuildStatsHistoryItem;
}

export interface BuildStatsAnalysisResult {
  validRuns: ValidatedBuildStatsRun[];
  excludedRuns: number;
  legacyRuns: number;
}

function isSafeTimestamp(value: number) {
  return Number.isSafeInteger(value) && value >= 0 && value <= MAX_JS_DATE_MS;
}

function isCalendarDate(value: string | null): value is string {
  if (!value || !DATE_KEY_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function buildStatsModeMatches(
  mode: BuildStatsRunRow["mode"],
  filter: BuildStatsModeFilter,
) {
  if (filter === "all") return true;
  if (filter === "packs") return mode === "pack";
  return mode === filter;
}

function validRunMetadata(run: BuildStatsRunRow) {
  if (
    run.rules_version !== "classic-build-v1" ||
    (run.status !== "won" && run.status !== "failed") ||
    !Number.isSafeInteger(run.attempts_used) ||
    run.attempts_used < 1 ||
    run.attempts_used > 6 ||
    !isSafeTimestamp(run.created_at) ||
    !isSafeTimestamp(run.updated_at) ||
    !isSafeTimestamp(run.completed_at) ||
    run.created_at > run.completed_at ||
    run.completed_at > run.updated_at ||
    !/^[a-z]{2}$/.test(run.flag_code)
  ) {
    return false;
  }

  if (run.mode === "daily") {
    return (
      isCalendarDate(run.date_key) &&
      run.puzzle_id === `daily:${run.date_key}:${run.flag_code}` &&
      dailyFlagEntry(run.date_key).code === run.flag_code &&
      run.pack_key === null &&
      run.pack_content_version === null
    );
  }
  if (run.mode === "practice") {
    return (
      run.date_key === null &&
      run.puzzle_id === `practice:${run.flag_code}` &&
      run.pack_key === null &&
      run.pack_content_version === null
    );
  }
  if (run.mode === "archive") {
    return (
      isCalendarDate(run.date_key) &&
      run.puzzle_id === `archive:${run.date_key}:${run.flag_code}` &&
      dailyFlagEntry(run.date_key).code === run.flag_code &&
      run.pack_key === null &&
      run.pack_content_version === null
    );
  }
  if (
    run.mode !== "pack" ||
    run.date_key !== null ||
    !run.pack_key ||
    !PACK_KEY_PATTERN.test(run.pack_key) ||
    !run.pack_content_version ||
    !PACK_VERSION_PATTERN.test(run.pack_content_version)
  ) {
    return false;
  }
  const match = /^pack:([a-z0-9-]{3,80}):(\d{1,3}):([a-z]{2})$/.exec(run.puzzle_id);
  const position = Number(match?.[2]);
  const resolved = match && run.pack_key && run.pack_content_version
    ? resolvePackContentFlag(run.pack_key, run.pack_content_version, position)
    : null;
  return Boolean(
    match &&
    match[1] === run.pack_key &&
    resolved &&
    resolved.flag.code === run.flag_code &&
    match[3] === run.flag_code,
  );
}

function validColors(attempt: BuildAttemptRow) {
  if (
    !isBuildTemplateId(attempt.template_id) ||
    !attempt.colors_by_region ||
    Array.isArray(attempt.colors_by_region)
  ) {
    return false;
  }
  const template = getBuildTemplate(attempt.template_id);
  const keys = Object.keys(attempt.colors_by_region);
  return (
    keys.length === template.regions.length &&
    template.regions.every((region) => {
      const color = attempt.colors_by_region[region.id];
      return typeof color === "string" && isBuildPaletteColor(color);
    }) &&
    keys.every((key) => template.regions.some((region) => region.id === key))
  );
}

function feedbackMatches(
  stored: BuildAttemptRow["feedback"],
  expected: ReturnType<typeof evaluateBuild>["feedback"],
) {
  return (
    Array.isArray(stored) &&
    stored.length === expected.length &&
    stored.every((entry, index) => {
      const target = expected[index];
      return Boolean(
        target &&
        entry.regionId === target.regionId &&
        entry.label === target.label &&
        entry.color === target.color &&
        entry.status === target.status,
      );
    })
  );
}

function validateAttempts(
  run: BuildStatsRunRow,
  attempts: readonly BuildAttemptRow[],
) {
  if (attempts.length !== run.attempts_used) return null;
  const model = resolveFlagModel(
    run.flag_code,
    run.flag_model_version,
    run.canonical_asset_hash,
  );
  if (!model) return null;

  const ordered = [...attempts].sort((left, right) => left.attempt_index - right.attempt_index);
  let previousSubmittedAt = run.created_at;
  const recomputedScores: number[] = [];
  for (let index = 0; index < ordered.length; index += 1) {
    const attempt = ordered[index]!;
    if (
      attempt.run_id !== run.id ||
      attempt.attempt_index !== index + 1 ||
      !validColors(attempt) ||
      !Number.isSafeInteger(attempt.score) ||
      attempt.score < 0 ||
      attempt.score > 100 ||
      typeof attempt.shape_correct !== "boolean" ||
      !isSafeTimestamp(attempt.submitted_at) ||
      attempt.submitted_at < run.created_at ||
      attempt.submitted_at < previousSubmittedAt ||
      attempt.submitted_at > run.completed_at
    ) {
      return null;
    }

    let recomputed;
    try {
      recomputed = evaluateBuild(
        model.flag.pattern,
        attempt.template_id,
        attempt.colors_by_region,
      );
    } catch {
      return null;
    }
    if (
      recomputed.score !== attempt.score ||
      recomputed.shapeCorrect !== attempt.shape_correct ||
      !feedbackMatches(attempt.feedback, recomputed.feedback)
    ) {
      return null;
    }
    recomputedScores.push(recomputed.score);
    previousSubmittedAt = attempt.submitted_at;
  }

  if (ordered.at(-1)?.submitted_at !== run.completed_at) return null;
  const finalScore = recomputedScores.at(-1)!;
  if (
    (run.status === "won" &&
      (finalScore !== 100 || recomputedScores.slice(0, -1).some((score) => score === 100))) ||
    (run.status === "failed" &&
      (run.attempts_used !== 6 || recomputedScores.some((score) => score === 100)))
  ) {
    return null;
  }

  return {
    model,
    ordered,
    bestScore: Math.max(...recomputedScores),
    finalScore,
  };
}

function historyItem(
  run: BuildStatsRunRow,
  validated: NonNullable<ReturnType<typeof validateAttempts>>,
): BuildStatsHistoryItem {
  const pack = run.pack_key ? findPack(run.pack_key) : null;
  return {
    country: validated.model.flag.country,
    flagCode: validated.model.flag.code,
    mode: run.mode,
    dateKey: run.date_key,
    packTitle: run.mode === "pack" ? pack?.title ?? ARCHIVED_PACK_TITLE : null,
    contentVersion: run.mode === "pack" ? run.pack_content_version : null,
    status: run.status,
    attemptsUsed: run.attempts_used,
    bestScore: validated.bestScore,
    finalScore: validated.finalScore,
    completedAt: new Date(run.completed_at).toISOString(),
    attempts: validated.ordered.map((attempt) => ({
      attempt: attempt.attempt_index,
      score: attempt.score,
      shapeCorrect: attempt.shape_correct,
      feedback: {
        correct: attempt.feedback.filter((entry) => entry.status === "correct").length,
        misplaced: attempt.feedback.filter((entry) => entry.status === "misplaced").length,
        absent: attempt.feedback.filter((entry) => entry.status === "absent").length,
      },
    })),
  };
}

export function analyzeBuildStatsRows(
  source: BuildStatsRowsRecord,
  mode: BuildStatsModeFilter = "all",
): BuildStatsAnalysisResult {
  const attemptsByRun = new Map<string, BuildAttemptRow[]>();
  for (const attempt of source.attempts) {
    attemptsByRun.set(attempt.run_id, [
      ...(attemptsByRun.get(attempt.run_id) ?? []),
      attempt,
    ]);
  }

  const candidates = source.runs.filter((run) => buildStatsModeMatches(run.mode, mode));
  const validRuns: ValidatedBuildStatsRun[] = [];
  let excludedRuns = 0;
  let legacyRuns = 0;
  for (const run of candidates) {
    const missingProvenance = run.flag_model_version === null && run.canonical_asset_hash === null;
    if (missingProvenance) {
      legacyRuns += 1;
      continue;
    }
    if (
      !validRunMetadata(run) ||
      (run.flag_model_version === null) !== (run.canonical_asset_hash === null)
    ) {
      excludedRuns += 1;
      continue;
    }
    const validated = validateAttempts(run, attemptsByRun.get(run.id) ?? []);
    if (!validated) {
      excludedRuns += 1;
      continue;
    }
    validRuns.push({
      id: run.id,
      dateKey: run.date_key,
      mode: run.mode,
      status: run.status,
      attemptsUsed: run.attempts_used,
      bestScore: validated.bestScore,
      finalScore: validated.finalScore,
      completedAt: run.completed_at,
      history: historyItem(run, validated),
    });
  }
  validRuns.sort(
    (left, right) => right.completedAt - left.completedAt || right.id.localeCompare(left.id),
  );
  return { validRuns, excludedRuns, legacyRuns };
}
