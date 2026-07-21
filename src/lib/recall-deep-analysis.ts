import {
  getBuildTemplate,
  isBuildPaletteColor,
  isBuildTemplateId,
} from "@/lib/build-mode";
import { resolveFlagModel } from "@/lib/flag-model";
import { findPack } from "@/lib/packs";
import {
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundRules,
  scoreRecallRound,
} from "@/lib/recall-mode";
import type { RecallRoundRow, RecallRunRow } from "@/server/db";
import type {
  RecallAnalysisFlagBreakdown,
  RecallAnalysisHistoryRound,
  RecallAnalysisHistoryRun,
  RecallAnalysisPackBreakdown,
  RecallAnalysisRoundBreakdown,
  RecallAnalysisSummary,
  RecallRankLabel,
  RecallStatsModeFilter,
} from "@/types/api";

const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const PACK_KEY_PATTERN = /^[a-z0-9-]{3,80}$/;
const PACK_VERSION_PATTERN = /^[a-z0-9-]{1,80}$/;
const ARCHIVED_PACK_TITLE = "Archived Pack";
const MAX_JS_DATE_MS = 8_640_000_000_000_000;

interface ValidatedRound {
  row: RecallRoundRow;
  country: string;
  flagCode: string;
  maxPoints: 100 | 150 | 200;
}

interface ValidatedRun {
  id: string;
  mode: RecallRunRow["mode"];
  packKey: string | null;
  packTitle: string | null;
  contentVersion: string | null;
  dateKey: string | null;
  totalPoints: number;
  rank: RecallRankLabel;
  streak: number;
  completedAt: number;
  rounds: ValidatedRound[];
}

export interface RecallDeepAnalysisResult {
  summary: RecallAnalysisSummary;
  roundBreakdown: RecallAnalysisRoundBreakdown[];
  flags: RecallAnalysisFlagBreakdown[];
  packs: RecallAnalysisPackBreakdown[];
  history: RecallAnalysisHistoryRun[];
  /** Internal pagination sidecar. Never include this field in the private API projection. */
  eligibleRunIds: string[];
}

function isSafeTimestamp(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value) && value >= 0 && value <= MAX_JS_DATE_MS;
}

function isFiniteInteger(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value);
}

function isCalendarDate(value: string | null): value is string {
  if (!value || !DATE_KEY_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function matchesMode(run: RecallRunRow, mode: RecallStatsModeFilter) {
  if (mode === "all") return true;
  if (mode === "packs") return run.mode === "pack";
  return run.mode === mode;
}

function average(values: readonly number[]) {
  if (values.length === 0) return null;
  return Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function percent(count: number, total: number) {
  if (total === 0) return null;
  return Math.round((count / total) * 1_000) / 10;
}

function maxPointsForRound(round: number): 100 | 150 | 200 {
  if (round === 1) return 100;
  if (round === 2) return 150;
  return 200;
}

function validRunMetadata(run: RecallRunRow) {
  if (
    run.status !== "completed" ||
    run.current_round !== 3 ||
    run.rules_version !== RECALL_RULES_VERSION ||
    !isFiniteInteger(run.total_points) ||
    run.total_points < 0 ||
    run.total_points > RECALL_PRACTICE_MAX_POINTS ||
    !isFiniteInteger(run.streak) ||
    run.streak < 0 ||
    !isSafeTimestamp(run.created_at) ||
    !isSafeTimestamp(run.updated_at) ||
    !isSafeTimestamp(run.completed_at) ||
    run.created_at > run.completed_at ||
    run.completed_at > run.updated_at
  ) {
    return false;
  }

  if (run.mode === "daily") {
    return isCalendarDate(run.date_key) && run.pack_key === null && (run.pack_content_version ?? null) === null;
  }
  if (run.mode === "archive") {
    return isCalendarDate(run.date_key) && run.pack_key === null && (run.pack_content_version ?? null) === null;
  }
  if (run.mode === "practice") {
    return run.date_key === null && run.pack_key === null && (run.pack_content_version ?? null) === null;
  }
  if (run.mode !== "pack" || run.date_key !== null || !run.pack_key || !PACK_KEY_PATTERN.test(run.pack_key)) {
    return false;
  }
  const contentVersion = run.pack_content_version ?? null;
  return contentVersion === null || PACK_VERSION_PATTERN.test(contentVersion);
}

function validSubmittedColors(round: RecallRoundRow) {
  if (
    !round.selected_template_id ||
    !isBuildTemplateId(round.selected_template_id) ||
    !round.colors_by_region ||
    Array.isArray(round.colors_by_region)
  ) {
    return false;
  }
  const template = getBuildTemplate(round.selected_template_id);
  const keys = Object.keys(round.colors_by_region);
  return (
    keys.length === template.regions.length &&
    template.regions.every((region) => {
      const color = round.colors_by_region?.[region.id];
      return typeof color === "string" && isBuildPaletteColor(color);
    }) &&
    keys.every((key) => template.regions.some((region) => region.id === key))
  );
}

function validateRound(
  row: RecallRoundRow,
  run: RecallRunRow,
  expectedIndex: number,
  previousSubmittedAt: number | null,
): ValidatedRound | null {
  const rule = recallRoundRules[expectedIndex - 1];
  if (
    !rule ||
    row.round_index !== expectedIndex ||
    row.difficulty !== rule.difficulty ||
    row.flash_ms !== rule.flashMs ||
    row.multiplier !== rule.multiplier ||
    !Array.isArray(row.template_choices) ||
    row.template_choices.length !== 6 ||
    new Set(row.template_choices).size !== 6 ||
    row.template_choices.some((choice) => !isBuildTemplateId(choice)) ||
    !row.selected_template_id ||
    !row.template_choices.includes(row.selected_template_id) ||
    !validSubmittedColors(row) ||
    !isSafeTimestamp(row.flash_started_at) ||
    !isSafeTimestamp(row.flash_starts_at) ||
    !isSafeTimestamp(row.flash_ends_at) ||
    !isSafeTimestamp(row.submitted_at) ||
    !isFiniteInteger(row.accuracy) ||
    !isFiniteInteger(row.memory_strength) ||
    !isFiniteInteger(row.base_points) ||
    !isFiniteInteger(row.final_points) ||
    !isFiniteInteger(row.response_ms) ||
    typeof row.shape_correct !== "boolean" ||
    !row.flag_model_version ||
    !row.canonical_asset_hash ||
    row.flash_started_at < run.created_at ||
    row.flash_started_at > row.flash_starts_at ||
    row.flash_starts_at > row.flash_ends_at ||
    row.flash_ends_at - row.flash_starts_at !== rule.flashMs ||
    row.submitted_at < row.flash_ends_at ||
    row.submitted_at - row.flash_ends_at !== row.response_ms ||
    row.submitted_at > run.completed_at! ||
    (previousSubmittedAt !== null && row.flash_started_at < previousSubmittedAt) ||
    row.response_ms < 0 ||
    row.accuracy < 0 ||
    row.accuracy > 100 ||
    row.memory_strength < 0 ||
    row.memory_strength > 100 ||
    row.base_points < 0 ||
    row.base_points > 100 ||
    row.final_points < 0 ||
    row.final_points > maxPointsForRound(expectedIndex)
  ) {
    return null;
  }

  const model = resolveFlagModel(
    row.flag_code,
    row.flag_model_version,
    row.canonical_asset_hash,
  );
  if (!model) return null;

  let recomputed;
  try {
    recomputed = scoreRecallRound(
      { ...rule, flag: model.flag, templateChoices: row.template_choices },
      row.selected_template_id,
      row.colors_by_region!,
      row.response_ms,
    );
  } catch {
    return null;
  }
  if (
    recomputed.accuracy !== row.accuracy ||
    recomputed.memoryStrength !== row.memory_strength ||
    recomputed.basePoints !== row.base_points ||
    recomputed.points !== row.final_points ||
    recomputed.evaluation.shapeCorrect !== row.shape_correct
  ) {
    return null;
  }

  return {
    row,
    country: model.flag.country,
    flagCode: model.flag.code,
    maxPoints: maxPointsForRound(expectedIndex),
  };
}

function validateRun(
  run: RecallRunRow,
  storedRounds: readonly RecallRoundRow[],
): ValidatedRun | null {
  if (!validRunMetadata(run) || storedRounds.length !== 3) return null;
  const ordered = [...storedRounds].sort((left, right) => left.round_index - right.round_index);
  const rounds: ValidatedRound[] = [];
  let previousSubmittedAt: number | null = null;
  for (let index = 0; index < ordered.length; index += 1) {
    const validated = validateRound(ordered[index]!, run, index + 1, previousSubmittedAt);
    if (!validated) return null;
    rounds.push(validated);
    previousSubmittedAt = validated.row.submitted_at;
  }
  const totalPoints = rounds.reduce((sum, round) => sum + round.row.final_points!, 0);
  if (totalPoints !== run.total_points || run.rank !== recallRank(totalPoints)) return null;

  const pack = run.pack_key ? findPack(run.pack_key) : null;
  return {
    id: run.id,
    mode: run.mode,
    packKey: run.pack_key,
    packTitle: run.pack_key ? pack?.title ?? ARCHIVED_PACK_TITLE : null,
    contentVersion: run.pack_content_version ?? null,
    dateKey: run.date_key,
    totalPoints: run.total_points,
    rank: run.rank as RecallRankLabel,
    streak: run.streak,
    completedAt: run.completed_at!,
    rounds,
  };
}

function buildSummary(validRuns: readonly ValidatedRun[], excludedRuns: number): RecallAnalysisSummary {
  const rounds = validRuns.flatMap((run) => run.rounds);
  return {
    analyzedRuns: validRuns.length,
    analyzedRounds: rounds.length,
    excludedRuns,
    averagePoints: average(validRuns.map((run) => run.totalPoints)),
    bestPoints: validRuns.length ? Math.max(...validRuns.map((run) => run.totalPoints)) : null,
    averageAccuracy: average(rounds.map((round) => round.row.accuracy!)),
    averageMemoryStrength: average(rounds.map((round) => round.row.memory_strength!)),
    averageResponseMs: average(rounds.map((round) => round.row.response_ms!)),
    shapeCorrectPercent: percent(
      rounds.filter((round) => round.row.shape_correct).length,
      rounds.length,
    ),
  };
}

function buildRoundBreakdown(validRuns: readonly ValidatedRun[]): RecallAnalysisRoundBreakdown[] {
  return recallRoundRules.map((rule): RecallAnalysisRoundBreakdown => {
    const rounds = validRuns.flatMap((run) => run.rounds).filter(
      (round) => round.row.round_index === rule.round,
    );
    return {
      round: rule.round,
      difficulty: rule.difficulty,
      maxPoints: maxPointsForRound(rule.round),
      attempts: rounds.length,
      averagePoints: average(rounds.map((round) => round.row.final_points!)),
      averageAccuracy: average(rounds.map((round) => round.row.accuracy!)),
      averageMemoryStrength: average(rounds.map((round) => round.row.memory_strength!)),
      averageResponseMs: average(rounds.map((round) => round.row.response_ms!)),
      shapeCorrectPercent: percent(
        rounds.filter((round) => round.row.shape_correct).length,
        rounds.length,
      ),
    };
  });
}

function buildFlagBreakdown(validRuns: readonly ValidatedRun[]): RecallAnalysisFlagBreakdown[] {
  const grouped = new Map<string, ValidatedRound[]>();
  for (const round of validRuns.flatMap((run) => run.rounds)) {
    grouped.set(round.flagCode, [...(grouped.get(round.flagCode) ?? []), round]);
  }
  return [...grouped.values()].map((rounds): RecallAnalysisFlagBreakdown => ({
    country: rounds[0]!.country,
    flagCode: rounds[0]!.flagCode,
    attempts: rounds.length,
    averageAccuracy: average(rounds.map((round) => round.row.accuracy!))!,
    bestAccuracy: Math.max(...rounds.map((round) => round.row.accuracy!)),
    averageMemoryStrength: average(rounds.map((round) => round.row.memory_strength!))!,
    averageResponseMs: average(rounds.map((round) => round.row.response_ms!))!,
    shapeCorrectPercent: percent(
      rounds.filter((round) => round.row.shape_correct).length,
      rounds.length,
    )!,
    lastSeenAt: new Date(Math.max(...rounds.map((round) => round.row.submitted_at!))).toISOString(),
  })).sort(
    (left, right) => right.attempts - left.attempts ||
      left.country.localeCompare(right.country) ||
      left.flagCode.localeCompare(right.flagCode),
  );
}

function buildPackBreakdown(validRuns: readonly ValidatedRun[]): RecallAnalysisPackBreakdown[] {
  const grouped = new Map<string, ValidatedRun[]>();
  for (const run of validRuns.filter((candidate) => candidate.mode === "pack")) {
    const key = `${run.packKey}\u0000${run.contentVersion ?? ""}`;
    grouped.set(key, [...(grouped.get(key) ?? []), run]);
  }
  return [...grouped.values()].map((runs): RecallAnalysisPackBreakdown => {
    const rounds = runs.flatMap((run) => run.rounds);
    return {
      packKey: runs[0]!.packKey!,
      packTitle: runs[0]!.packTitle ?? ARCHIVED_PACK_TITLE,
      contentVersion: runs[0]!.contentVersion,
      runs: runs.length,
      averagePoints: average(runs.map((run) => run.totalPoints))!,
      bestPoints: Math.max(...runs.map((run) => run.totalPoints)),
      averageAccuracy: average(rounds.map((round) => round.row.accuracy!))!,
      lastCompletedAt: new Date(Math.max(...runs.map((run) => run.completedAt))).toISOString(),
    };
  }).sort(
    (left, right) => right.runs - left.runs ||
      left.packTitle.localeCompare(right.packTitle) ||
      left.packKey.localeCompare(right.packKey) ||
      (left.contentVersion ?? "").localeCompare(right.contentVersion ?? ""),
  );
}

function historyRound(round: ValidatedRound): RecallAnalysisHistoryRound {
  return {
    round: round.row.round_index as 1 | 2 | 3,
    country: round.country,
    flagCode: round.flagCode,
    difficulty: round.row.difficulty,
    points: round.row.final_points!,
    maxPoints: round.maxPoints,
    accuracy: round.row.accuracy!,
    memoryStrength: round.row.memory_strength!,
    responseMs: round.row.response_ms!,
    shapeCorrect: round.row.shape_correct!,
  };
}

function historyRun(run: ValidatedRun): RecallAnalysisHistoryRun {
  return {
    completedAt: new Date(run.completedAt).toISOString(),
    mode: run.mode,
    packKey: run.packKey,
    packTitle: run.packTitle,
    dateKey: run.dateKey,
    totalPoints: run.totalPoints,
    rank: run.rank,
    streak: run.streak,
    rounds: run.rounds.map(historyRound),
  };
}

export function buildRecallDeepAnalysis(
  runs: readonly RecallRunRow[],
  roundRows: readonly RecallRoundRow[],
  mode: RecallStatsModeFilter = "all",
): RecallDeepAnalysisResult {
  const roundsByRun = new Map<string, RecallRoundRow[]>();
  for (const round of roundRows) {
    roundsByRun.set(round.run_id, [...(roundsByRun.get(round.run_id) ?? []), round]);
  }

  const candidates = runs.filter((run) => matchesMode(run, mode));
  const validRuns: ValidatedRun[] = [];
  for (const run of candidates) {
    const validated = validateRun(run, roundsByRun.get(run.id) ?? []);
    if (validated) validRuns.push(validated);
  }
  validRuns.sort(
    (left, right) => right.completedAt - left.completedAt || right.id.localeCompare(left.id),
  );

  return {
    summary: buildSummary(validRuns, candidates.length - validRuns.length),
    roundBreakdown: buildRoundBreakdown(validRuns),
    flags: buildFlagBreakdown(validRuns),
    packs: buildPackBreakdown(validRuns),
    history: validRuns.map(historyRun),
    eligibleRunIds: validRuns.map((run) => run.id),
  };
}
