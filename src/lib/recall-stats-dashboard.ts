import { utcDateKey } from "@/lib/flag-catalog";
import {
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_RULES_VERSION,
  recallRank,
} from "@/lib/recall-mode";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import { buildWeeklyTrainingGoal } from "@/lib/training-goals";
import type {
  RecallPlayMode,
  RecallRankDistributionEntry,
  RecallRankLabel,
  RecallStatsDashboard,
  RecallStatsDayPoint,
  RecallStatsModeFilter,
  RecallStatsPeriodSummary,
  RecallStatsWeekDay,
  StatsModeFilter,
  StatsModeSummary,
} from "@/types/api";

const DAY_MS = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface RecallStatsSourceRun {
  dateKey: string | null;
  mode: RecallPlayMode;
  rulesVersion: string;
  totalPoints: number;
  completedAt: number | null;
}

interface RecallStatsRankTier {
  rank: RecallRankLabel;
  minimumPoints: number;
  maximumPoints: number;
}

export const RECALL_STATS_RANK_TIERS: readonly RecallStatsRankTier[] = [
  { rank: "Photographic Memory", minimumPoints: 405, maximumPoints: 450 },
  { rank: "Flag Whisperer", minimumPoints: 325, maximumPoints: 404 },
  { rank: "Sharp Recall", minimumPoints: 225, maximumPoints: 324 },
  { rank: "Fading Memory", minimumPoints: 135, maximumPoints: 224 },
  { rank: "Blink and Missed It", minimumPoints: 0, maximumPoints: 134 },
] as const;

const RECALL_MODE_LABELS: Record<RecallStatsModeFilter, string> = {
  all: "All Recall",
  daily: "Daily Recall",
  practice: "Practice Recall",
  packs: "Pack Recall",
  archive: "Archive Recall",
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
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function isValidCompletedAt(value: number | null): value is number {
  if (value === null || !Number.isFinite(value) || value < 0) return false;
  return !Number.isNaN(new Date(value).getTime());
}

function isValidSourceRun(run: RecallStatsSourceRun) {
  if (
    run.rulesVersion !== RECALL_RULES_VERSION ||
    !isValidCompletedAt(run.completedAt) ||
    !Number.isInteger(run.totalPoints) ||
    run.totalPoints < 0 ||
    run.totalPoints > RECALL_PRACTICE_MAX_POINTS ||
    (run.mode !== "daily" &&
      run.mode !== "practice" &&
      run.mode !== "pack" &&
      run.mode !== "archive")
  ) {
    return false;
  }
  return (run.mode !== "daily" && run.mode !== "archive") || isCalendarDateKey(run.dateKey);
}

function dateKeyForRun(run: RecallStatsSourceRun) {
  if (run.mode === "daily") return run.dateKey as string;
  return utcDateKey(new Date(run.completedAt as number));
}

function dayNumber(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / DAY_MS);
}

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function runsForMode(
  runs: readonly RecallStatsSourceRun[],
  mode: RecallStatsModeFilter,
) {
  if (mode === "all") return [...runs];
  if (mode === "packs") return runs.filter((run) => run.mode === "pack");
  return runs.filter((run) => run.mode === mode);
}

function averagePoints(runs: readonly RecallStatsSourceRun[]) {
  if (runs.length === 0) return null;
  return Math.round(runs.reduce((sum, run) => sum + run.totalPoints, 0) / runs.length);
}

function runsWithinDays(
  runs: readonly RecallStatsSourceRun[],
  startInclusive: number,
  endExclusive: number,
) {
  return runs.filter((run) => {
    const runDay = dayNumber(dateKeyForRun(run));
    return runDay >= startInclusive && runDay < endExclusive;
  });
}

function periodSummary(
  runs: readonly RecallStatsSourceRun[],
  today: number,
  key: Exclude<RecallStatsPeriodSummary["key"], "all-time">,
  label: string,
  length: number,
): RecallStatsPeriodSummary {
  const currentStart = today - length + 1;
  const current = runsWithinDays(runs, currentStart, today + 1);
  const previous = runsWithinDays(runs, currentStart - length, currentStart);
  const average = averagePoints(current);
  const previousAverage = averagePoints(previous);
  return {
    key,
    label,
    averagePoints: average,
    completedRuns: current.length,
    changePoints:
      average === null || previousAverage === null ? null : average - previousAverage,
  };
}

function buildDayPoint(
  runs: readonly RecallStatsSourceRun[],
  day: number,
): RecallStatsDayPoint {
  const dateKey = dateKeyFromDay(day);
  const matches = runs.filter((run) => dateKeyForRun(run) === dateKey);
  return {
    dateKey,
    bestPoints: matches.length
      ? Math.max(...matches.map((run) => run.totalPoints))
      : null,
    averagePoints: averagePoints(matches),
    completedRuns: matches.length,
  };
}

function dailyRecallDays(runs: readonly RecallStatsSourceRun[]) {
  return [
    ...new Set(
      runs
        .filter((run) => run.mode === "daily")
        .map((run) => dayNumber(run.dateKey as string)),
    ),
  ].sort((left, right) => left - right);
}

function currentDailyStreak(runs: readonly RecallStatsSourceRun[], today: number) {
  const days = new Set(dailyRecallDays(runs));
  let cursor = days.has(today) ? today : today - 1;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

function longestDailyStreak(runs: readonly RecallStatsSourceRun[]) {
  const days = dailyRecallDays(runs);
  let longest = 0;
  let running = 0;
  let previous: number | null = null;
  for (const day of days) {
    running = previous !== null && day === previous + 1 ? running + 1 : 1;
    longest = Math.max(longest, running);
    previous = day;
  }
  return longest;
}

function rankForPoints(points: number): RecallRankLabel {
  return recallRank(points) as RecallRankLabel;
}

function rankDistribution(
  runs: readonly RecallStatsSourceRun[],
): RecallRankDistributionEntry[] {
  const counts = new Map<RecallRankLabel, number>();
  for (const run of runs) {
    const rank = rankForPoints(run.totalPoints);
    counts.set(rank, (counts.get(rank) ?? 0) + 1);
  }
  return RECALL_STATS_RANK_TIERS.map((tier) => {
    const count = counts.get(tier.rank) ?? 0;
    return {
      ...tier,
      count,
      percent: runs.length === 0 ? 0 : Math.round((count / runs.length) * 1_000) / 10,
    };
  });
}

function recallModeSummaries(runs: readonly RecallStatsSourceRun[]) {
  const keys: readonly RecallStatsModeFilter[] = ["all", "daily", "practice", "packs", "archive"];
  return keys.map((key) => ({
    key,
    label: RECALL_MODE_LABELS[key],
    count: runsForMode(runs, key).length,
  }));
}

function globalModeSummaries(
  recallCount: number,
  provided: readonly StatsModeSummary[] | undefined,
) {
  const byKey = new Map(provided?.map((mode) => [mode.key, mode]));
  return STATS_MODE_ORDER.map((key): StatsModeSummary => {
    const supplied = byKey.get(key);
    if (key === "recall") {
      return {
        key,
        label: supplied?.label ?? STATS_MODE_LABELS[key],
        count: recallCount,
        available: true,
      };
    }
    return supplied
      ? { ...supplied }
      : {
          key,
          label: STATS_MODE_LABELS[key],
          count: 0,
          available: true,
        };
  });
}

export function isRecallStatsModeFilter(value: string | null): value is RecallStatsModeFilter {
  return value === "all" ||
    value === "daily" ||
    value === "practice" ||
    value === "packs" ||
    value === "archive";
}

export function buildRecallStatsDashboard(
  sourceRuns: readonly RecallStatsSourceRun[],
  activeRecallMode: RecallStatsModeFilter = "all",
  now = new Date(),
  options: {
    modes?: readonly StatsModeSummary[];
    targetActiveDays?: number | null;
  } = {},
): RecallStatsDashboard {
  const today = dayNumber(utcDateKey(now));
  const validRuns = sourceRuns.filter(isValidSourceRun);
  const filtered = runsForMode(validRuns, activeRecallMode);
  const bestPoints = filtered.length
    ? Math.max(...filtered.map((run) => run.totalPoints))
    : null;
  const periods: RecallStatsPeriodSummary[] = [
    periodSummary(filtered, today, "today", "Today", 1),
    periodSummary(filtered, today, "7-days", "7 Days", 7),
    periodSummary(filtered, today, "30-days", "30 Days", 30),
    {
      key: "all-time",
      label: "All Time",
      averagePoints: averagePoints(filtered),
      completedRuns: filtered.length,
      changePoints: null,
    },
  ];
  const recent30Days = Array.from({ length: 30 }, (_, index) =>
    buildDayPoint(filtered, today - 29 + index),
  );

  const todayDate = new Date(today * DAY_MS);
  const mondayOffset = (todayDate.getUTCDay() + 6) % 7;
  const weekStart = today - mondayOffset;
  const weekDays: RecallStatsWeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const day = weekStart + index;
    return {
      ...buildDayPoint(filtered, day),
      isToday: day === today,
      isFuture: day > today,
    };
  });
  const elapsedWeekDays = weekDays.filter((day) => !day.isFuture);
  const completedWeekDays = elapsedWeekDays.filter((day) => day.completedRuns > 0).length;

  return {
    kind: "recall",
    generatedAt: now.toISOString(),
    activeMode: "recall",
    activeRecallMode,
    scoreScale: {
      min: 0,
      max: RECALL_PRACTICE_MAX_POINTS,
      unit: "points",
      rulesVersion: RECALL_RULES_VERSION,
    },
    overview: {
      completedRuns: filtered.length,
      bestPoints,
      averagePoints: averagePoints(filtered),
      bestRank: bestPoints === null ? null : rankForPoints(bestPoints),
      currentDailyStreak: currentDailyStreak(validRuns, today),
      longestDailyStreak: longestDailyStreak(validRuns),
    },
    periods,
    recent30Days,
    currentWeek: {
      completedDays: completedWeekDays,
      elapsedDays: elapsedWeekDays.length,
      days: weekDays,
    },
    weeklyGoal: buildWeeklyTrainingGoal(
      "recall",
      activeRecallMode,
      completedWeekDays,
      options.targetActiveDays ?? null,
      now,
    ),
    longTerm: buildLongTermStatsTrend(
      filtered.map((run) => ({
        dateKey: dateKeyForRun(run),
        primary: run.totalPoints,
        secondary: run.totalPoints,
      })),
      "recall",
      activeRecallMode,
      now,
    ),
    rankDistribution: rankDistribution(filtered),
    recallModes: recallModeSummaries(validRuns),
    modes: globalModeSummaries(validRuns.length, options.modes),
  };
}

export function recallStatsShareText(dashboard: RecallStatsDashboard, siteUrl: string) {
  const modeLabel =
    dashboard.recallModes.find((mode) => mode.key === dashboard.activeRecallMode)?.label ??
    "Recall";
  const average30 = dashboard.periods.find((period) => period.key === "30-days")?.averagePoints;
  const best = dashboard.overview.bestPoints === null
    ? "— best"
    : `${dashboard.overview.bestPoints}/${dashboard.scoreScale.max} best`;
  const bestRank = dashboard.overview.bestRank ?? "—";
  return [
    `Vexle Recall Stats · ${modeLabel}`,
    `${dashboard.overview.completedRuns} completed ${dashboard.overview.completedRuns === 1 ? "run" : "runs"} · ${best} · Best rank ${bestRank}`,
    `${dashboard.overview.currentDailyStreak}-day current Daily Recall streak · ${dashboard.overview.longestDailyStreak}-day longest`,
    `30-day average: ${average30 === null || average30 === undefined ? "—" : `${average30}/${dashboard.scoreScale.max}`}`,
    siteUrl,
  ].join("\n");
}
