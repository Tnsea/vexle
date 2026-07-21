import { utcDateKey } from "@/lib/flag-catalog";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import { buildWeeklyTrainingGoal } from "@/lib/training-goals";
import type {
  BuildPlayMode,
  BuildStatsAttemptDistributionEntry,
  BuildStatsDashboard,
  BuildStatsDayPoint,
  BuildStatsModeFilter,
  BuildStatsPeriodSummary,
  BuildStatsWeekDay,
  StatsModeFilter,
  StatsModeSummary,
} from "@/types/api";

const DAY_MS = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface BuildStatsSourceRun {
  dateKey: string | null;
  mode: BuildPlayMode;
  status: "won" | "failed";
  attemptsUsed: number;
  bestScore: number;
  finalScore: number;
  completedAt: number;
}

const BUILD_MODE_LABELS: Record<BuildStatsModeFilter, string> = {
  all: "All Build",
  daily: "Daily Build",
  practice: "Practice Build",
  packs: "Pack Build",
  archive: "Archive Build",
};

const STATS_MODE_ORDER: readonly StatsModeFilter[] = [
  "all",
  "daily",
  "practice",
  "recall",
  "build",
  "packs",
  "archive",
];

const STATS_MODE_LABELS: Record<StatsModeFilter, string> = {
  all: "All Draw",
  daily: "Daily",
  practice: "Practice",
  recall: "Recall",
  build: "Build",
  packs: "Packs",
  archive: "Archive",
};

function isCalendarDateKey(value: string | null): value is string {
  if (!value || !DATE_KEY_PATTERN.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

function isValidSourceRun(run: BuildStatsSourceRun) {
  if (
    (run.mode !== "daily" && run.mode !== "practice" && run.mode !== "pack" && run.mode !== "archive") ||
    (run.status !== "won" && run.status !== "failed") ||
    !Number.isSafeInteger(run.attemptsUsed) ||
    run.attemptsUsed < 1 ||
    run.attemptsUsed > 6 ||
    !Number.isSafeInteger(run.completedAt) ||
    run.completedAt < 0 ||
    Number.isNaN(new Date(run.completedAt).getTime()) ||
    !Number.isInteger(run.bestScore) ||
    run.bestScore < 0 ||
    run.bestScore > 100 ||
    !Number.isInteger(run.finalScore) ||
    run.finalScore < 0 ||
    run.finalScore > 100
  ) {
    return false;
  }
  if (run.status === "won" && run.finalScore !== 100) return false;
  if (run.status === "failed" && (run.attemptsUsed !== 6 || run.finalScore === 100)) return false;
  return (run.mode !== "daily" && run.mode !== "archive") || isCalendarDateKey(run.dateKey);
}

function dateKeyForRun(run: BuildStatsSourceRun) {
  return run.mode === "daily" ? run.dateKey as string : utcDateKey(new Date(run.completedAt));
}

function dayNumber(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / DAY_MS);
}

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function roundedOne(value: number) {
  return Math.round(value * 10) / 10;
}

function average(values: readonly number[]) {
  if (values.length === 0) return null;
  return roundedOne(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function winRate(runs: readonly BuildStatsSourceRun[]) {
  if (runs.length === 0) return null;
  return roundedOne((runs.filter((run) => run.status === "won").length / runs.length) * 100);
}

function runsForMode(
  runs: readonly BuildStatsSourceRun[],
  mode: BuildStatsModeFilter,
) {
  if (mode === "all") return [...runs];
  if (mode === "packs") return runs.filter((run) => run.mode === "pack");
  return runs.filter((run) => run.mode === mode);
}

function runsWithinDays(
  runs: readonly BuildStatsSourceRun[],
  startInclusive: number,
  endExclusive: number,
) {
  return runs.filter((run) => {
    const runDay = dayNumber(dateKeyForRun(run));
    return runDay >= startInclusive && runDay < endExclusive;
  });
}

function summarizePeriod(
  runs: readonly BuildStatsSourceRun[],
  key: BuildStatsPeriodSummary["key"],
  label: string,
  changeWinRate: number | null,
): BuildStatsPeriodSummary {
  return {
    key,
    label,
    completedRuns: runs.length,
    wins: runs.filter((run) => run.status === "won").length,
    winRate: winRate(runs),
    averageAttempts: average(runs.map((run) => run.attemptsUsed)),
    averageBestScore: average(runs.map((run) => run.bestScore)),
    changeWinRate,
  };
}

function periodSummary(
  runs: readonly BuildStatsSourceRun[],
  today: number,
  key: Exclude<BuildStatsPeriodSummary["key"], "all-time">,
  label: string,
  length: number,
) {
  const currentStart = today - length + 1;
  const current = runsWithinDays(runs, currentStart, today + 1);
  const previous = runsWithinDays(runs, currentStart - length, currentStart);
  const currentRate = winRate(current);
  const previousRate = winRate(previous);
  return summarizePeriod(
    current,
    key,
    label,
    currentRate === null || previousRate === null ? null : roundedOne(currentRate - previousRate),
  );
}

function buildDayPoint(
  runs: readonly BuildStatsSourceRun[],
  day: number,
): BuildStatsDayPoint {
  const dateKey = dateKeyFromDay(day);
  const matches = runs.filter((run) => dateKeyForRun(run) === dateKey);
  return {
    dateKey,
    completedRuns: matches.length,
    wins: matches.filter((run) => run.status === "won").length,
    winRate: winRate(matches),
    averageAttempts: average(matches.map((run) => run.attemptsUsed)),
    averageBestScore: average(matches.map((run) => run.bestScore)),
  };
}

function exactPercentages(counts: readonly number[]) {
  const total = counts.reduce((sum, count) => sum + count, 0);
  if (total === 0) return counts.map(() => 0);
  const rawTenths = counts.map((count) => (count / total) * 1_000);
  const tenths = rawTenths.map(Math.floor);
  let remainder = 1_000 - tenths.reduce((sum, value) => sum + value, 0);
  const order = rawTenths
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((left, right) => right.fraction - left.fraction || left.index - right.index);
  for (let index = 0; index < remainder; index += 1) {
    tenths[order[index % order.length]!.index] += 1;
  }
  return tenths.map((value) => value / 10);
}

function attemptDistribution(
  runs: readonly BuildStatsSourceRun[],
): BuildStatsAttemptDistributionEntry[] {
  const definitions = [
    { key: "attempt-1", label: "Solved in 1", attempts: 1, status: "won" },
    { key: "attempt-2", label: "Solved in 2", attempts: 2, status: "won" },
    { key: "attempt-3", label: "Solved in 3", attempts: 3, status: "won" },
    { key: "attempt-4", label: "Solved in 4", attempts: 4, status: "won" },
    { key: "attempt-5", label: "Solved in 5", attempts: 5, status: "won" },
    { key: "attempt-6", label: "Solved in 6", attempts: 6, status: "won" },
    { key: "failed", label: "Not solved", attempts: 6, status: "failed" },
  ] as const;
  const counts = definitions.map((entry) =>
    runs.filter((run) => run.status === entry.status && run.attemptsUsed === entry.attempts).length,
  );
  const percentages = exactPercentages(counts);
  return definitions.map((entry, index) => ({
    ...entry,
    count: counts[index]!,
    percent: percentages[index]!,
  }));
}

function globalModeSummaries(
  buildCount: number,
  provided: readonly StatsModeSummary[] | undefined,
) {
  const byKey = new Map(provided?.map((mode) => [mode.key, mode]));
  return STATS_MODE_ORDER.map((key): StatsModeSummary => {
    const supplied = byKey.get(key);
    if (key === "build") {
      return {
        key,
        label: supplied?.label ?? STATS_MODE_LABELS[key],
        count: buildCount,
        available: true,
      };
    }
    return supplied
      ? { ...supplied }
      : { key, label: STATS_MODE_LABELS[key], count: 0, available: true };
  });
}

export function isBuildStatsModeFilter(value: string | null): value is BuildStatsModeFilter {
  return value === "all" || value === "daily" || value === "practice" || value === "packs" || value === "archive";
}

export function buildBuildStatsDashboard(
  sourceRuns: readonly BuildStatsSourceRun[],
  activeBuildMode: BuildStatsModeFilter = "all",
  now = new Date(),
  options: {
    modes?: readonly StatsModeSummary[];
    excludedRuns?: number;
    legacyRuns?: number;
    targetActiveDays?: number | null;
  } = {},
): BuildStatsDashboard {
  const today = dayNumber(utcDateKey(now));
  const validRuns = sourceRuns.filter(isValidSourceRun);
  const filtered = runsForMode(validRuns, activeBuildMode);
  const recent30Days = Array.from({ length: 30 }, (_, index) =>
    buildDayPoint(filtered, today - 29 + index),
  );
  const todayDate = new Date(today * DAY_MS);
  const mondayOffset = (todayDate.getUTCDay() + 6) % 7;
  const weekStart = today - mondayOffset;
  const weekDays: BuildStatsWeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const day = weekStart + index;
    return {
      ...buildDayPoint(filtered, day),
      isToday: day === today,
      isFuture: day > today,
    };
  });
  const elapsedWeekDays = weekDays.filter((day) => !day.isFuture);
  const completedWeekDays = elapsedWeekDays.filter((day) => day.completedRuns > 0).length;
  const wins = filtered.filter((run) => run.status === "won").length;

  return {
    kind: "build",
    generatedAt: now.toISOString(),
    activeMode: "build",
    activeBuildMode,
    scoreScale: {
      attemptsMin: 1,
      attemptsMax: 6,
      scoreMin: 0,
      scoreMax: 100,
      rulesVersion: "classic-build-v1",
    },
    overview: {
      completedRuns: filtered.length,
      wins,
      winRate: winRate(filtered),
      averageAttempts: average(filtered.map((run) => run.attemptsUsed)),
      averageBestScore: average(filtered.map((run) => run.bestScore)),
      firstTryWins: filtered.filter((run) => run.status === "won" && run.attemptsUsed === 1).length,
      excludedRuns: Math.max(0, options.excludedRuns ?? 0),
      legacyRuns: Math.max(0, options.legacyRuns ?? 0),
    },
    periods: [
      periodSummary(filtered, today, "today", "Today", 1),
      periodSummary(filtered, today, "7-days", "7 Days", 7),
      periodSummary(filtered, today, "30-days", "30 Days", 30),
      summarizePeriod(filtered, "all-time", "All Time", null),
    ],
    recent30Days,
    currentWeek: {
      completedDays: completedWeekDays,
      elapsedDays: elapsedWeekDays.length,
      days: weekDays,
    },
    weeklyGoal: buildWeeklyTrainingGoal(
      "build",
      activeBuildMode,
      completedWeekDays,
      options.targetActiveDays ?? null,
      now,
    ),
    longTerm: buildLongTermStatsTrend(
      filtered.map((run) => ({
        dateKey: dateKeyForRun(run),
        primary: run.status === "won" ? 100 : 0,
        secondary: run.attemptsUsed,
      })),
      "build",
      activeBuildMode,
      now,
    ),
    attemptDistribution: attemptDistribution(filtered),
    buildModes: (["all", "daily", "practice", "packs", "archive"] as const).map((key) => ({
      key,
      label: BUILD_MODE_LABELS[key],
      count: runsForMode(validRuns, key).length,
    })),
    modes: globalModeSummaries(validRuns.length, options.modes),
  };
}
