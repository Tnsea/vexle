import type {
  LongTermStatsTrend,
  LongTermTrendComparison,
  LongTermTrendFamily,
  LongTermTrendMetric,
  LongTermTrendMonth,
  LongTermTrendScope,
} from "@/types/api";

const DAY_MS = 86_400_000;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export interface LongTermTrendSourceEntry {
  dateKey: string;
  primary: number;
  secondary: number;
}

interface TrendDefinition {
  family: LongTermTrendFamily;
  primaryMetric: LongTermTrendMetric;
  secondaryMetric: LongTermTrendMetric;
  secondaryAggregation: "average" | "maximum";
}

const DEFINITIONS: Record<LongTermTrendFamily, TrendDefinition> = {
  draw: {
    family: "draw",
    primaryMetric: {
      key: "average-score",
      label: "Average score",
      unit: "percent",
      minimum: 0,
      maximum: 100,
      precision: 0,
      better: "higher",
    },
    secondaryMetric: {
      key: "best-score",
      label: "Best score",
      unit: "percent",
      minimum: 0,
      maximum: 100,
      precision: 0,
      better: "higher",
    },
    secondaryAggregation: "maximum",
  },
  recall: {
    family: "recall",
    primaryMetric: {
      key: "average-points",
      label: "Average points",
      unit: "points",
      minimum: 0,
      maximum: 450,
      precision: 0,
      better: "higher",
    },
    secondaryMetric: {
      key: "best-points",
      label: "Best points",
      unit: "points",
      minimum: 0,
      maximum: 450,
      precision: 0,
      better: "higher",
    },
    secondaryAggregation: "maximum",
  },
  build: {
    family: "build",
    primaryMetric: {
      key: "solve-rate",
      label: "Solve rate",
      unit: "percent",
      minimum: 0,
      maximum: 100,
      precision: 1,
      better: "higher",
    },
    secondaryMetric: {
      key: "average-attempts",
      label: "Average attempts",
      unit: "attempts",
      minimum: 1,
      maximum: 6,
      precision: 1,
      better: "lower",
    },
    secondaryAggregation: "average",
  },
};

function parseDateKey(value: string) {
  if (!DATE_KEY_PATTERN.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp).toISOString().slice(0, 10) === value
    ? Math.floor(timestamp / DAY_MS)
    : null;
}

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function monthStartDay(year: number, monthIndex: number) {
  return Math.floor(Date.UTC(year, monthIndex, 1) / DAY_MS);
}

function addUtcMonths(year: number, monthIndex: number, offset: number) {
  const date = new Date(Date.UTC(year, monthIndex + offset, 1));
  return { year: date.getUTCFullYear(), monthIndex: date.getUTCMonth() };
}

function daysInUtcMonth(year: number, monthIndex: number) {
  return new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
}

function round(value: number, precision: 0 | 1) {
  const factor = precision === 1 ? 10 : 1;
  return Math.round(value * factor) / factor;
}

function average(values: readonly number[], precision: 0 | 1) {
  if (values.length === 0) return null;
  return round(values.reduce((sum, value) => sum + value, 0) / values.length, precision);
}

function validMetric(value: number, metric: LongTermTrendMetric) {
  return Number.isFinite(value) && value >= metric.minimum && value <= metric.maximum;
}

function aggregate(
  entries: readonly NormalizedEntry[],
  definition: TrendDefinition,
) {
  if (entries.length === 0) {
    return { completed: 0, activeDays: 0, primary: null, secondary: null };
  }
  const primary = average(
    entries.map((entry) => entry.primary),
    definition.primaryMetric.precision,
  );
  const secondaryValues = entries.map((entry) => entry.secondary);
  const secondary = definition.secondaryAggregation === "maximum"
    ? round(Math.max(...secondaryValues), definition.secondaryMetric.precision)
    : average(secondaryValues, definition.secondaryMetric.precision);
  return {
    completed: entries.length,
    activeDays: new Set(entries.map((entry) => entry.day)).size,
    primary,
    secondary,
  };
}

interface NormalizedEntry extends LongTermTrendSourceEntry {
  day: number;
}

function entriesInRange(
  entries: readonly NormalizedEntry[],
  startInclusive: number,
  endInclusive: number,
) {
  return entries.filter((entry) => entry.day >= startInclusive && entry.day <= endInclusive);
}

function comparison(
  key: LongTermTrendComparison["key"],
  entries: readonly NormalizedEntry[],
  definition: TrendDefinition,
  currentStart: number,
  currentEnd: number,
  previousStart: number,
  previousEnd: number,
): LongTermTrendComparison {
  const current = aggregate(entriesInRange(entries, currentStart, currentEnd), definition);
  const previous = aggregate(entriesInRange(entries, previousStart, previousEnd), definition);
  return {
    key,
    current: {
      startsOn: dateKeyFromDay(currentStart),
      endsOn: dateKeyFromDay(currentEnd),
      completed: current.completed,
      primary: current.primary,
    },
    previous: {
      startsOn: dateKeyFromDay(previousStart),
      endsOn: dateKeyFromDay(previousEnd),
      completed: previous.completed,
      primary: previous.primary,
    },
    change:
      current.primary === null || previous.primary === null
        ? null
        : round(
            current.primary - previous.primary,
            definition.primaryMetric.precision,
          ),
  };
}

export function buildLongTermStatsTrend(
  sourceEntries: readonly LongTermTrendSourceEntry[],
  family: LongTermTrendFamily,
  scope: LongTermTrendScope,
  now = new Date(),
): LongTermStatsTrend {
  if (Number.isNaN(now.getTime())) throw new Error("A valid server time is required.");
  const definition = DEFINITIONS[family];
  const today = Math.floor(Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  ) / DAY_MS);
  const entries: NormalizedEntry[] = sourceEntries.flatMap((entry) => {
    const day = parseDateKey(entry.dateKey);
    if (
      day === null ||
      day > today ||
      !validMetric(entry.primary, definition.primaryMetric) ||
      !validMetric(entry.secondary, definition.secondaryMetric)
    ) {
      return [];
    }
    return [{ ...entry, day }];
  });

  const months: LongTermTrendMonth[] = Array.from({ length: 12 }, (_, index) => {
    const offset = index - 11;
    const month = addUtcMonths(now.getUTCFullYear(), now.getUTCMonth(), offset);
    const start = monthStartDay(month.year, month.monthIndex);
    const naturalEnd = monthStartDay(month.year, month.monthIndex + 1) - 1;
    const end = Math.min(naturalEnd, today);
    const summary = aggregate(entriesInRange(entries, start, end), definition);
    return {
      monthKey: `${month.year}-${String(month.monthIndex + 1).padStart(2, "0")}`,
      startsOn: dateKeyFromDay(start),
      endsOn: dateKeyFromDay(end),
      ...summary,
    };
  });

  const currentYear = now.getUTCFullYear();
  const currentMonth = now.getUTCMonth();
  const previousYear = currentYear - 1;
  const comparableDay = Math.min(
    now.getUTCDate(),
    daysInUtcMonth(previousYear, currentMonth),
  );
  const currentYearStart = monthStartDay(currentYear, currentMonth);
  const previousYearStart = monthStartDay(previousYear, currentMonth);
  const currentYearEnd = currentYearStart + comparableDay - 1;
  const previousYearEnd = previousYearStart + comparableDay - 1;
  const sortedDays = entries.map((entry) => entry.day).sort((left, right) => left - right);

  return {
    rulesVersion: "long-term-trends-v1",
    family,
    scope,
    generatedAt: now.toISOString(),
    primaryMetric: { ...definition.primaryMetric },
    secondaryMetric: { ...definition.secondaryMetric },
    coverage: {
      firstActiveOn: sortedDays.length ? dateKeyFromDay(sortedDays[0]!) : null,
      lastActiveOn: sortedDays.length ? dateKeyFromDay(sortedDays.at(-1)!) : null,
      totalCompleted: entries.length,
      activeMonths: months.filter((month) => month.completed > 0).length,
    },
    months,
    rolling90: comparison(
      "rolling-90",
      entries,
      definition,
      today - 89,
      today,
      today - 179,
      today - 90,
    ),
    yearOverYear: comparison(
      "year-over-year",
      entries,
      definition,
      currentYearStart,
      currentYearEnd,
      previousYearStart,
      previousYearEnd,
    ),
  };
}
