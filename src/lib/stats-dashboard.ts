import { utcDateKey } from "@/lib/flag-catalog";
import { gradeForScore, type GradeLabel } from "@/lib/grades";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import { buildWeeklyTrainingGoal } from "@/lib/training-goals";
import type {
  ApiStats,
  DrawStatsModeFilter,
  GameMode,
  StatsDashboard,
  StatsDayPoint,
  StatsModeFilter,
  StatsPeriodKey,
  StatsPeriodSummary,
  StatsWeekDay,
} from "@/types/api";

const DAY_MS = 86_400_000;

export interface StatsSourceResult {
  dateKey: string | null;
  score: number;
  grade?: GradeLabel;
  gradeConfigVersion?: string;
  mode: GameMode;
  flagCode: string;
  createdAt: number;
}

export const STATS_MODE_FILTERS: readonly StatsModeFilter[] = [
  "all",
  "daily",
  "practice",
  "recall",
  "build",
  "packs",
  "archive",
];

const MODE_LABELS: Record<StatsModeFilter, string> = {
  all: "All Draw",
  daily: "Daily",
  practice: "Practice",
  recall: "Recall",
  build: "Build",
  packs: "Packs",
  archive: "Archive",
};

function dayNumber(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / DAY_MS);
}

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function resultDateKey(result: StatsSourceResult) {
  return result.dateKey ?? utcDateKey(new Date(result.createdAt));
}

function eligibleStatsResults(results: readonly StatsSourceResult[]) {
  return results.filter((result) =>
    result.mode === "daily" ||
    result.mode === "practice" ||
    result.mode === "pack" ||
    result.mode === "archive",
  );
}

function resultsForMode(results: readonly StatsSourceResult[], mode: DrawStatsModeFilter) {
  const eligibleResults = eligibleStatsResults(results);
  if (mode === "all") return eligibleResults;
  if (mode === "daily" || mode === "practice" || mode === "archive") {
    return eligibleResults.filter((result) => result.mode === mode);
  }
  if (mode === "packs") return eligibleResults.filter((result) => result.mode === "pack");
  return [];
}

function averageScore(results: readonly StatsSourceResult[]) {
  if (results.length === 0) return null;
  return Math.round(results.reduce((sum, result) => sum + result.score, 0) / results.length);
}

function resultsWithinDays(
  results: readonly StatsSourceResult[],
  startInclusive: number,
  endExclusive: number,
) {
  return results.filter((result) => {
    const resultDay = dayNumber(resultDateKey(result));
    return resultDay >= startInclusive && resultDay < endExclusive;
  });
}

function currentDailyStreak(
  results: readonly Pick<StatsSourceResult, "mode" | "dateKey">[],
  today: number,
) {
  const dailyDays = new Set(
    results
      .filter((result) => result.mode === "daily" && result.dateKey)
      .map((result) => dayNumber(result.dateKey as string)),
  );
  let cursor = dailyDays.has(today) ? today : today - 1;
  let streak = 0;
  while (dailyDays.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

function longestDailyStreak(results: readonly StatsSourceResult[]) {
  const days = [
    ...new Set(
      results
        .filter((result) => result.mode === "daily" && result.dateKey)
        .map((result) => dayNumber(result.dateKey as string)),
    ),
  ].sort((left, right) => left - right);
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

function buildDayPoint(results: readonly StatsSourceResult[], day: number): StatsDayPoint {
  const dateKey = dateKeyFromDay(day);
  const matches = results.filter((result) => resultDateKey(result) === dateKey);
  return {
    dateKey,
    score: matches.length ? Math.max(...matches.map((result) => result.score)) : null,
    average: averageScore(matches),
    plays: matches.length,
  };
}

function periodSummary(
  results: readonly StatsSourceResult[],
  today: number,
  key: Exclude<StatsPeriodKey, "all-time">,
  label: string,
  length: number,
): StatsPeriodSummary {
  const currentStart = today - length + 1;
  const current = resultsWithinDays(results, currentStart, today + 1);
  const previous = resultsWithinDays(results, currentStart - length, currentStart);
  const average = averageScore(current);
  const previousAverage = averageScore(previous);
  return {
    key,
    label,
    average,
    played: current.length,
    change: average === null || previousAverage === null ? null : average - previousAverage,
  };
}

export function isStatsModeFilter(value: string | null): value is StatsModeFilter {
  return value !== null && STATS_MODE_FILTERS.includes(value as StatsModeFilter);
}

export function buildApiStats(
  results: readonly StatsSourceResult[],
  now = new Date(),
): ApiStats {
  return buildApiStatsFromDailyResults(
    results.filter((result) => result.mode === "daily"),
    results.filter((result) => result.mode === "practice").length,
    now,
  );
}

export function buildApiStatsFromDailyResults(
  dailyResults: readonly Pick<StatsSourceResult, "dateKey" | "score">[],
  practiceCount: number,
  now = new Date(),
): ApiStats {
  const dateKey = utcDateKey(now);
  const today = dayNumber(dateKey);
  const daily = dailyResults.filter((result) => result.dateKey);
  const todayResult = daily.find((result) => result.dateKey === dateKey);
  return {
    today: todayResult?.score ?? null,
    best: daily.length ? Math.max(...daily.map((result) => result.score)) : 0,
    streak: currentDailyStreak(
      daily.map((result) => ({ mode: "daily" as const, dateKey: result.dateKey })),
      today,
    ),
    playedDaily: daily.length,
    practiceCount,
  };
}

export function buildStatsDashboard(
  results: readonly StatsSourceResult[],
  mode: DrawStatsModeFilter = "all",
  now = new Date(),
  options: {
    recallCount?: number;
    buildCount?: number;
    targetActiveDays?: number | null;
  } = {},
): StatsDashboard {
  const today = dayNumber(utcDateKey(now));
  const eligibleResults = eligibleStatsResults(results);
  const filtered = resultsForMode(results, mode);
  const bestResult = filtered.reduce<StatsSourceResult | null>((current, result) => {
    if (!current || result.score > current.score) return result;
    if (result.score === current.score && result.createdAt > current.createdAt) return result;
    return current;
  }, null);
  const best = bestResult?.score ?? 0;
  const stickers = new Set(
    filtered.filter((result) => result.score >= 85).map((result) => result.flagCode),
  ).size;
  const periods: StatsPeriodSummary[] = [
    periodSummary(filtered, today, "today", "Today", 1),
    periodSummary(filtered, today, "7-days", "7 Days", 7),
    periodSummary(filtered, today, "30-days", "30 Days", 30),
    {
      key: "all-time",
      label: "All Time",
      average: averageScore(filtered),
      played: filtered.length,
      change: null,
    },
  ];
  const recent30Days = Array.from({ length: 30 }, (_, index) =>
    buildDayPoint(filtered, today - 29 + index),
  );

  const todayDate = new Date(today * DAY_MS);
  const mondayOffset = (todayDate.getUTCDay() + 6) % 7;
  const weekStart = today - mondayOffset;
  const weekDays: StatsWeekDay[] = Array.from({ length: 7 }, (_, index) => {
    const day = weekStart + index;
    return {
      ...buildDayPoint(filtered, day),
      isToday: day === today,
      isFuture: day > today,
    };
  });
  const elapsedWeekDays = weekDays.filter((day) => !day.isFuture);
  const completedWeekDays = elapsedWeekDays.filter((day) => day.plays > 0).length;

  return {
    kind: "draw",
    generatedAt: now.toISOString(),
    activeMode: mode,
    scoreScale: { min: 0, max: 100, unit: "percent" },
    overview: {
      drawn: filtered.length,
      best,
      currentStreak: currentDailyStreak(results, today),
      longestStreak: longestDailyStreak(results),
      stickers,
      grade: bestResult ? (bestResult.grade ?? gradeForScore(bestResult.score)) : null,
    },
    periods,
    recent30Days,
    currentWeek: {
      completedDays: completedWeekDays,
      elapsedDays: elapsedWeekDays.length,
      days: weekDays,
    },
    weeklyGoal: buildWeeklyTrainingGoal(
      "draw",
      mode,
      completedWeekDays,
      options.targetActiveDays ?? null,
      now,
    ),
    longTerm: buildLongTermStatsTrend(
      filtered.map((result) => ({
        dateKey: resultDateKey(result),
        primary: result.score,
        secondary: result.score,
      })),
      "draw",
      mode,
      now,
    ),
    modes: STATS_MODE_FILTERS.map((key) => ({
      key,
      label: MODE_LABELS[key],
      count:
        key === "all"
          ? eligibleResults.length
          : key === "daily" || key === "practice" || key === "archive"
            ? eligibleResults.filter((result) => result.mode === key).length
            : key === "packs"
              ? eligibleResults.filter((result) => result.mode === "pack").length
            : key === "recall"
              ? options.recallCount ?? 0
              : options.buildCount ?? 0,
      available: true,
    })),
  };
}

export function statsShareText(dashboard: StatsDashboard, siteUrl: string) {
  const average30 = dashboard.periods.find((period) => period.key === "30-days")?.average;
  const modeLabel = MODE_LABELS[dashboard.activeMode];
  const best = dashboard.overview.drawn > 0 ? `${dashboard.overview.best}% best` : "— best";
  const grade = dashboard.overview.grade ?? "—";
  return [
    `Vexle Stats · ${modeLabel}`,
    `${dashboard.overview.drawn} drawn · ${best} · Grade ${grade}`,
    `${dashboard.overview.currentStreak}-day current streak · ${dashboard.overview.longestStreak}-day longest streak`,
    `30-day average: ${average30 === null || average30 === undefined ? "—" : `${average30}%`}`,
    siteUrl,
  ].join("\n");
}
