import assert from "node:assert/strict";
import test from "node:test";

import { buildBuildStatsDashboard } from "@/lib/build-stats-dashboard";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import { buildRecallStatsDashboard } from "@/lib/recall-stats-dashboard";
import { buildStatsDashboard, type StatsSourceResult } from "@/lib/stats-dashboard";

const now = new Date("2026-07-19T15:30:00.000Z");

test("long-term Draw projection returns twelve UTC months and exact rolling and year-over-year windows", () => {
  const trend = buildLongTermStatsTrend([
    { dateKey: "2025-07-10", primary: 70, secondary: 70 },
    { dateKey: "2025-08-01", primary: 40, secondary: 40 },
    { dateKey: "2026-03-01", primary: 50, secondary: 50 },
    { dateKey: "2026-06-10", primary: 60, secondary: 60 },
    { dateKey: "2026-07-01", primary: 80, secondary: 80 },
    { dateKey: "2026-07-19", primary: 100, secondary: 100 },
    { dateKey: "2026-07-20", primary: 99, secondary: 99 },
    { dateKey: "not-a-date", primary: 90, secondary: 90 },
    { dateKey: "2026-07-18", primary: 101, secondary: 101 },
  ], "draw", "all", now);

  assert.equal(trend.rulesVersion, "long-term-trends-v1");
  assert.equal(trend.months.length, 12);
  assert.equal(trend.months[0]?.monthKey, "2025-08");
  assert.equal(trend.months.at(-1)?.monthKey, "2026-07");
  assert.deepEqual(trend.months.at(-1), {
    monthKey: "2026-07",
    startsOn: "2026-07-01",
    endsOn: "2026-07-19",
    completed: 2,
    activeDays: 2,
    primary: 90,
    secondary: 100,
  });
  assert.deepEqual(trend.coverage, {
    firstActiveOn: "2025-07-10",
    lastActiveOn: "2026-07-19",
    totalCompleted: 6,
    activeMonths: 4,
  });
  assert.deepEqual(trend.rolling90, {
    key: "rolling-90",
    current: {
      startsOn: "2026-04-21",
      endsOn: "2026-07-19",
      completed: 3,
      primary: 80,
    },
    previous: {
      startsOn: "2026-01-21",
      endsOn: "2026-04-20",
      completed: 1,
      primary: 50,
    },
    change: 30,
  });
  assert.equal(trend.yearOverYear.current.primary, 90);
  assert.equal(trend.yearOverYear.previous.primary, 70);
  assert.equal(trend.yearOverYear.change, 20);
});

test("year-over-year uses the same comparable UTC days across a leap-day boundary", () => {
  const trend = buildLongTermStatsTrend([
    { dateKey: "2027-02-28", primary: 60, secondary: 60 },
    { dateKey: "2028-02-28", primary: 80, secondary: 80 },
    { dateKey: "2028-02-29", primary: 100, secondary: 100 },
  ], "draw", "daily", new Date("2028-02-29T23:59:00.000Z"));

  assert.equal(trend.months.at(-1)?.primary, 90);
  assert.equal(trend.yearOverYear.current.endsOn, "2028-02-28");
  assert.equal(trend.yearOverYear.previous.endsOn, "2027-02-28");
  assert.equal(trend.yearOverYear.current.primary, 80);
  assert.equal(trend.yearOverYear.previous.primary, 60);
  assert.equal(trend.yearOverYear.change, 20);
});

test("Recall keeps its 0–450 point domain and missing history never invents comparison", () => {
  const trend = buildLongTermStatsTrend([
    { dateKey: "2026-07-01", primary: 450, secondary: 450 },
    { dateKey: "2026-07-02", primary: 225, secondary: 225 },
    { dateKey: "2026-07-03", primary: 451, secondary: 451 },
  ], "recall", "practice", now);

  assert.equal(trend.primaryMetric.key, "average-points");
  assert.equal(trend.primaryMetric.maximum, 450);
  assert.equal(trend.months.at(-1)?.primary, 338);
  assert.equal(trend.months.at(-1)?.secondary, 450);
  assert.equal(trend.coverage.totalCompleted, 2);
  assert.equal(trend.rolling90.change, null);
  assert.equal(trend.yearOverYear.change, null);
});

test("Build reports solve rate with attempts as lower-is-better secondary context", () => {
  const trend = buildLongTermStatsTrend([
    { dateKey: "2026-03-01", primary: 100, secondary: 2 },
    { dateKey: "2026-03-02", primary: 100, secondary: 3 },
    { dateKey: "2026-07-01", primary: 100, secondary: 1 },
    { dateKey: "2026-07-02", primary: 0, secondary: 6 },
  ], "build", "packs", now);

  assert.equal(trend.primaryMetric.key, "solve-rate");
  assert.equal(trend.secondaryMetric.key, "average-attempts");
  assert.equal(trend.secondaryMetric.better, "lower");
  assert.equal(trend.months.at(-1)?.primary, 50);
  assert.equal(trend.months.at(-1)?.secondary, 3.5);
  assert.equal(trend.rolling90.current.primary, 50);
  assert.equal(trend.rolling90.previous.primary, 100);
  assert.equal(trend.rolling90.change, -50);
});

test("empty long-term projection is explicit, bounded, and JSON-small", () => {
  const trend = buildLongTermStatsTrend([], "draw", "archive", now);
  assert.equal(trend.months.length, 12);
  assert.ok(trend.months.every((month) => month.completed === 0 && month.primary === null));
  assert.deepEqual(trend.coverage, {
    firstActiveOn: null,
    lastActiveOn: null,
    totalCompleted: 0,
    activeMonths: 0,
  });
  assert.equal(trend.rolling90.change, null);
  assert.equal(trend.yearOverYear.change, null);
  assert.ok(Buffer.byteLength(JSON.stringify(trend), "utf8") < 8_000);
});

test("all three dashboard builders bind long-term projection to their verified active scope", () => {
  const drawRows: StatsSourceResult[] = [
    {
      dateKey: "2026-07-01",
      score: 40,
      mode: "daily",
      flagCode: "fr",
      createdAt: Date.parse("2026-07-01T12:00:00.000Z"),
    },
    {
      dateKey: null,
      score: 90,
      mode: "practice",
      flagCode: "de",
      createdAt: Date.parse("2026-07-02T12:00:00.000Z"),
    },
  ];
  const draw = buildStatsDashboard(drawRows, "practice", now);
  assert.equal(draw.longTerm.family, "draw");
  assert.equal(draw.longTerm.scope, "practice");
  assert.equal(draw.longTerm.coverage.totalCompleted, 1);
  assert.equal(draw.longTerm.months.at(-1)?.primary, 90);

  const recall = buildRecallStatsDashboard([
    {
      dateKey: null,
      mode: "practice",
      rulesVersion: "recall-v1",
      totalPoints: 300,
      completedAt: Date.parse("2026-07-03T12:00:00.000Z"),
    },
    {
      dateKey: "2026-07-04",
      mode: "daily",
      rulesVersion: "recall-v1",
      totalPoints: 400,
      completedAt: Date.parse("2026-07-04T12:00:00.000Z"),
    },
  ], "daily", now);
  assert.equal(recall.longTerm.family, "recall");
  assert.equal(recall.longTerm.scope, "daily");
  assert.equal(recall.longTerm.coverage.totalCompleted, 1);
  assert.equal(recall.longTerm.months.at(-1)?.primary, 400);

  const build = buildBuildStatsDashboard([
    {
      dateKey: null,
      mode: "practice",
      status: "won",
      attemptsUsed: 2,
      bestScore: 100,
      finalScore: 100,
      completedAt: Date.parse("2026-07-05T12:00:00.000Z"),
    },
    {
      dateKey: "2026-07-06",
      mode: "daily",
      status: "failed",
      attemptsUsed: 6,
      bestScore: 80,
      finalScore: 80,
      completedAt: Date.parse("2026-07-06T12:00:00.000Z"),
    },
  ], "practice", now);
  assert.equal(build.longTerm.family, "build");
  assert.equal(build.longTerm.scope, "practice");
  assert.equal(build.longTerm.coverage.totalCompleted, 1);
  assert.equal(build.longTerm.months.at(-1)?.primary, 100);
  assert.equal(build.longTerm.months.at(-1)?.secondary, 2);
});
