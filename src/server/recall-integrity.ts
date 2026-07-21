import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import {
  currentFlagModelProvenance,
  resolveFlagModel,
} from "@/lib/flag-model";
import {
  RECALL_MAX_VALID_RESPONSE_MS,
  RECALL_MIN_VALID_RESPONSE_MS,
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_RULES_VERSION,
  recallMemoryStrength,
  recallRank,
  recallRoundsForSeed,
  recallRoundRules,
  scoreRecallRound,
} from "@/lib/recall-mode";
import type { RecallRoundRow, RecallRunRow } from "@/server/db";

const DAY_MS = 86_400_000;

export interface ValidatedDailyRecallRun {
  run: RecallRunRow;
  rounds: readonly RecallRoundRow[];
  totalResponseMs: number;
}

function isDateKey(value: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isFiniteInteger(value: number | null) {
  return value !== null && Number.isSafeInteger(value);
}

function arraysEqual(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function validateDailyRecallRankingRun(
  run: RecallRunRow,
  storedRounds: readonly RecallRoundRow[],
): ValidatedDailyRecallRun | null {
  if (
    run.mode !== "daily" ||
    run.status !== "completed" ||
    run.rules_version !== RECALL_RULES_VERSION ||
    run.current_round !== 3 ||
    !isDateKey(run.date_key) ||
    run.pack_key !== null ||
    (run.pack_content_version ?? null) !== null ||
    !isFiniteInteger(run.total_points) ||
    run.total_points < 0 ||
    run.total_points > RECALL_PRACTICE_MAX_POINTS ||
    !Number.isFinite(run.created_at) ||
    !Number.isFinite(run.completed_at) ||
    (run.completed_at ?? 0) < run.created_at ||
    storedRounds.length !== 3
  ) {
    return null;
  }

  const dayStartsAt = Date.parse(`${run.date_key}T00:00:00.000Z`);
  if (
    run.created_at < dayStartsAt ||
    run.created_at >= dayStartsAt + DAY_MS ||
    run.completed_at! < dayStartsAt ||
    run.completed_at! >= dayStartsAt + DAY_MS
  ) {
    return null;
  }

  const expectedRounds = recallRoundsForSeed(`daily:${run.date_key}`);
  const rounds = [...storedRounds].sort((left, right) => left.round_index - right.round_index);
  let totalPoints = 0;
  let totalResponseMs = 0;

  for (let index = 0; index < rounds.length; index += 1) {
    const row = rounds[index]!;
    const rule = recallRoundRules[index];
    const expected = expectedRounds[index];
    if (
      !rule ||
      !expected ||
      row.round_index !== index + 1 ||
      row.flag_code !== expected.flag.code ||
      row.difficulty !== rule.difficulty ||
      row.flash_ms !== rule.flashMs ||
      row.multiplier !== rule.multiplier ||
      !arraysEqual(row.template_choices, expected.templateChoices) ||
      row.selected_template_id === null ||
      !row.template_choices.includes(row.selected_template_id) ||
      row.colors_by_region === null ||
      Array.isArray(row.colors_by_region) ||
      row.flash_started_at === null ||
      row.flash_starts_at === null ||
      row.flash_ends_at === null ||
      row.submitted_at === null ||
      !isFiniteInteger(row.accuracy) ||
      !isFiniteInteger(row.memory_strength) ||
      !isFiniteInteger(row.base_points) ||
      !isFiniteInteger(row.final_points) ||
      !isFiniteInteger(row.response_ms) ||
      typeof row.shape_correct !== "boolean" ||
      !row.flag_model_version ||
      !row.canonical_asset_hash ||
      row.flash_started_at > row.flash_starts_at ||
      row.flash_starts_at > row.flash_ends_at ||
      row.flash_ends_at - row.flash_starts_at !== rule.flashMs ||
      row.submitted_at < row.flash_ends_at ||
      row.submitted_at - row.flash_ends_at !== row.response_ms ||
      row.submitted_at > run.completed_at! ||
      row.response_ms < RECALL_MIN_VALID_RESPONSE_MS ||
      row.response_ms > RECALL_MAX_VALID_RESPONSE_MS ||
      (row.accuracy ?? -1) < 0 ||
      (row.accuracy ?? 101) > 100 ||
      !flagCodeMayEnterPublicSurface(row.flag_code, "sharing")
    ) {
      return null;
    }

    const resolved = resolveFlagModel(
      row.flag_code,
      row.flag_model_version,
      row.canonical_asset_hash,
    );
    const currentProvenance = currentFlagModelProvenance(row.flag_code);
    if (
      !resolved ||
      row.flag_model_version !== currentProvenance.flagModelVersion ||
      row.canonical_asset_hash !== currentProvenance.canonicalAssetHash
    ) {
      return null;
    }

    let recomputed;
    try {
      recomputed = scoreRecallRound(
        { ...rule, flag: resolved.flag, templateChoices: row.template_choices },
        row.selected_template_id,
        row.colors_by_region,
        row.response_ms,
      );
    } catch {
      return null;
    }
    if (
      recallMemoryStrength(row.response_ms) !== row.memory_strength ||
      recomputed.accuracy !== row.accuracy ||
      recomputed.memoryStrength !== row.memory_strength ||
      recomputed.basePoints !== row.base_points ||
      recomputed.points !== row.final_points ||
      recomputed.evaluation.shapeCorrect !== row.shape_correct
    ) {
      return null;
    }
    totalPoints += row.final_points;
    totalResponseMs += row.response_ms;
  }

  const boundedTotal = Math.min(RECALL_PRACTICE_MAX_POINTS, totalPoints);
  if (run.total_points !== boundedTotal || run.rank !== recallRank(boundedTotal)) return null;
  return { run, rounds, totalResponseMs };
}
