import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRecallStatsDashboard,
  isRecallStatsModeFilter,
  recallStatsShareText,
  type RecallStatsSourceRun,
} from "@/lib/recall-stats-dashboard";
import type { RecallPlayMode, StatsModeSummary } from "@/types/api";

const NOW = new Date("2026-07-17T12:00:00.000Z");

function run(
  mode: RecallPlayMode,
  dateKey: string,
  totalPoints: number,
  overrides: Partial<RecallStatsSourceRun> = {},
): RecallStatsSourceRun {
  return {
    dateKey: mode === "daily" ? dateKey : null,
    mode,
    rulesVersion: "recall-v1",
    totalPoints,
    completedAt: Date.parse(`${dateKey}T12:00:00.000Z`),
    ...overrides,
  };
}

test("empty Recall Stats has an explicit 0–450 domain and continuous UTC windows", () => {
  const dashboard = buildRecallStatsDashboard([], "all", NOW);

  assert.equal(dashboard.kind, "recall");
  assert.equal(dashboard.activeMode, "recall");
  assert.equal(dashboard.activeRecallMode, "all");
  assert.deepEqual(dashboard.scoreScale, {
    min: 0,
    max: 450,
    unit: "points",
    rulesVersion: "recall-v1",
  });
  assert.deepEqual(dashboard.overview, {
    completedRuns: 0,
    bestPoints: null,
    averagePoints: null,
    bestRank: null,
    currentDailyStreak: 0,
    longestDailyStreak: 0,
  });
  assert.equal(dashboard.periods.length, 4);
  assert.ok(dashboard.periods.every((period) => period.averagePoints === null));
  assert.equal(dashboard.recent30Days.length, 30);
  assert.equal(dashboard.recent30Days[0]?.dateKey, "2026-06-18");
  assert.equal(dashboard.recent30Days.at(-1)?.dateKey, "2026-07-17");
  assert.ok(dashboard.recent30Days.every((point) => point.completedRuns === 0));
  assert.equal(dashboard.currentWeek.days[0]?.dateKey, "2026-07-13");
  assert.equal(dashboard.currentWeek.days[6]?.dateKey, "2026-07-19");
  assert.equal(dashboard.currentWeek.completedDays, 0);
  assert.equal(dashboard.currentWeek.elapsedDays, 5);
  assert.equal(dashboard.weeklyGoal.targetActiveDays, null);
  assert.equal(
    dashboard.weeklyGoal.completedActiveDays,
    dashboard.currentWeek.completedDays,
  );
  assert.ok(dashboard.rankDistribution.every((entry) => entry.count === 0 && entry.percent === 0));
  assert.deepEqual(
    dashboard.recallModes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 0 },
      { key: "daily", count: 0 },
      { key: "practice", count: 0 },
      { key: "packs", count: 0 },
      { key: "archive", count: 0 },
    ],
  );
  assert.deepEqual(
    dashboard.modes.find((mode) => mode.key === "recall"),
    { key: "recall", label: "Recall", count: 0, available: true },
  );
});

test("aggregation accepts only current, completed, integral 0–450 runs with valid Daily dates", () => {
  const source: RecallStatsSourceRun[] = [
    run("daily", "2026-07-17", 450),
    run("practice", "2026-07-17", 300),
    run("pack", "2026-07-16", 150),
    run("practice", "2026-07-17", 200, { rulesVersion: "recall-v2" }),
    run("practice", "2026-07-17", 200, { completedAt: null }),
    run("practice", "2026-07-17", 451),
    run("practice", "2026-07-17", -1),
    run("practice", "2026-07-17", 10.5),
    run("daily", "2026-02-30", 200),
    run("daily", "2026-07-17", 200, { dateKey: null }),
  ];

  const all = buildRecallStatsDashboard(source, "all", NOW);
  const daily = buildRecallStatsDashboard(source, "daily", NOW);
  const practice = buildRecallStatsDashboard(source, "practice", NOW);
  const packs = buildRecallStatsDashboard(source, "packs", NOW);

  assert.equal(all.overview.completedRuns, 3);
  assert.equal(all.overview.bestPoints, 450);
  assert.equal(daily.overview.completedRuns, 1);
  assert.equal(daily.overview.bestPoints, 450);
  assert.equal(practice.overview.completedRuns, 1);
  assert.equal(practice.overview.bestPoints, 300);
  assert.equal(packs.overview.completedRuns, 1);
  assert.equal(packs.overview.bestPoints, 150);
  assert.deepEqual(
    all.recallModes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 3 },
      { key: "daily", count: 1 },
      { key: "practice", count: 1 },
      { key: "packs", count: 1 },
      { key: "archive", count: 0 },
    ],
  );
  assert.equal(all.modes.find((mode) => mode.key === "recall")?.count, 3);
});

test("global mode summaries preserve Draw counts but force the authoritative Recall count", () => {
  const supplied: StatsModeSummary[] = [
    { key: "all", label: "All Draw", count: 12, available: true },
    { key: "daily", label: "Daily", count: 4, available: true },
    { key: "practice", label: "Practice", count: 5, available: true },
    { key: "recall", label: "Recall", count: 99, available: false },
    { key: "packs", label: "Packs", count: 2, available: true },
    { key: "archive", label: "Archive", count: 1, available: true },
  ];
  const dashboard = buildRecallStatsDashboard(
    [run("daily", "2026-07-17", 300), run("practice", "2026-07-17", 200)],
    "all",
    NOW,
    { modes: supplied },
  );

  assert.equal(dashboard.modes.find((mode) => mode.key === "all")?.count, 12);
  assert.equal(dashboard.modes.find((mode) => mode.key === "practice")?.count, 5);
  assert.deepEqual(
    dashboard.modes.find((mode) => mode.key === "recall"),
    { key: "recall", label: "Recall", count: 2, available: true },
  );
});

test("Daily buckets use dateKey while Practice and Pack use completedAt UTC", () => {
  const source: RecallStatsSourceRun[] = [
    run("daily", "2026-07-16", 100, {
      completedAt: Date.parse("2026-07-17T08:00:00.000Z"),
    }),
    run("practice", "2026-07-17", 300, { dateKey: "2026-07-16" }),
    run("pack", "2026-07-17", 200, { dateKey: "2026-07-16" }),
  ];
  const dashboard = buildRecallStatsDashboard(source, "all", NOW, { targetActiveDays: 2 });
  const yesterday = dashboard.recent30Days.find((point) => point.dateKey === "2026-07-16");
  const today = dashboard.recent30Days.find((point) => point.dateKey === "2026-07-17");
  const todayPeriod = dashboard.periods.find((period) => period.key === "today");

  assert.deepEqual(yesterday, {
    dateKey: "2026-07-16",
    bestPoints: 100,
    averagePoints: 100,
    completedRuns: 1,
  });
  assert.deepEqual(today, {
    dateKey: "2026-07-17",
    bestPoints: 300,
    averagePoints: 250,
    completedRuns: 2,
  });
  assert.deepEqual(todayPeriod, {
    key: "today",
    label: "Today",
    averagePoints: 250,
    completedRuns: 2,
    changePoints: 150,
  });
  assert.equal(dashboard.currentWeek.completedDays, 2);
  assert.equal(dashboard.currentWeek.elapsedDays, 5);
  assert.deepEqual(dashboard.weeklyGoal, {
    family: "recall",
    scope: "all",
    targetActiveDays: 2,
    completedActiveDays: dashboard.currentWeek.completedDays,
    achieved: true,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  });
});

test("period comparisons use equal UTC windows and All Time has no comparison", () => {
  const source: RecallStatsSourceRun[] = [
    run("practice", "2026-07-17", 300),
    run("practice", "2026-07-16", 200),
    run("practice", "2026-07-11", 100),
    run("practice", "2026-07-10", 50),
  ];
  const dashboard = buildRecallStatsDashboard(source, "all", NOW);
  const sevenDays = dashboard.periods.find((period) => period.key === "7-days");
  const allTime = dashboard.periods.find((period) => period.key === "all-time");

  assert.deepEqual(sevenDays, {
    key: "7-days",
    label: "7 Days",
    averagePoints: 200,
    completedRuns: 3,
    changePoints: 150,
  });
  assert.deepEqual(allTime, {
    key: "all-time",
    label: "All Time",
    averagePoints: 163,
    completedRuns: 4,
    changePoints: null,
  });
});

test("Daily Recall streaks deduplicate dates, retain the one-day grace, and ignore other modes", () => {
  const source: RecallStatsSourceRun[] = [
    run("daily", "2026-07-17", 300),
    run("daily", "2026-07-17", 250),
    run("daily", "2026-07-16", 200),
    run("daily", "2026-07-15", 180),
    run("daily", "2026-07-12", 170),
    run("daily", "2026-07-11", 160),
    run("daily", "2026-07-10", 150),
    run("daily", "2026-07-09", 140),
    run("practice", "2026-07-18", 450),
    run("pack", "2026-07-14", 450),
  ];
  const nextDay = new Date("2026-07-18T12:00:00.000Z");
  const practice = buildRecallStatsDashboard(source, "practice", nextDay);

  assert.equal(practice.overview.completedRuns, 1);
  assert.equal(practice.overview.currentDailyStreak, 3);
  assert.equal(practice.overview.longestDailyStreak, 4);
});

test("rank distribution covers every inclusive 0–450 boundary without percentages as scores", () => {
  const points = [0, 134, 135, 224, 225, 324, 325, 404, 405, 450];
  const dashboard = buildRecallStatsDashboard(
    points.map((value) => run("practice", "2026-07-17", value)),
    "all",
    NOW,
  );

  assert.equal(dashboard.overview.completedRuns, 10);
  assert.equal(dashboard.overview.bestPoints, 450);
  assert.equal(dashboard.overview.averagePoints, 263);
  assert.equal(dashboard.overview.bestRank, "Photographic Memory");
  assert.deepEqual(
    dashboard.rankDistribution.map(({ rank, minimumPoints, maximumPoints, count, percent }) => ({
      rank,
      minimumPoints,
      maximumPoints,
      count,
      percent,
    })),
    [
      { rank: "Photographic Memory", minimumPoints: 405, maximumPoints: 450, count: 2, percent: 20 },
      { rank: "Flag Whisperer", minimumPoints: 325, maximumPoints: 404, count: 2, percent: 20 },
      { rank: "Sharp Recall", minimumPoints: 225, maximumPoints: 324, count: 2, percent: 20 },
      { rank: "Fading Memory", minimumPoints: 135, maximumPoints: 224, count: 2, percent: 20 },
      { rank: "Blink and Missed It", minimumPoints: 0, maximumPoints: 134, count: 2, percent: 20 },
    ],
  );
  assert.equal(
    dashboard.rankDistribution.reduce((sum, entry) => sum + entry.count, 0),
    dashboard.overview.completedRuns,
  );
});

test("Recall Stats share copy stays aggregate-only and uses points out of 450", () => {
  const dashboard = buildRecallStatsDashboard(
    [
      run("daily", "2026-07-17", 450),
      run("practice", "2026-07-17", 300),
      run("pack", "2026-07-16", 150),
    ],
    "all",
    NOW,
    { targetActiveDays: 2 },
  );
  const copy = recallStatsShareText(dashboard, "https://vexle.net/");

  assert.match(copy, /^Vexle Recall Stats · All Recall/m);
  assert.match(copy, /3 completed runs · 450\/450 best · Best rank Photographic Memory/);
  assert.match(copy, /30-day average: 300\/450/);
  assert.match(copy, /https:\/\/vexle\.net\//);
  assert.doesNotMatch(copy, /%|country|drawing|session|growth|unlock|entitlement/i);
  assert.doesNotMatch(copy, /weekly|goal|active days/i);

  const empty = recallStatsShareText(buildRecallStatsDashboard([], "all", NOW), "https://vexle.net/");
  assert.match(empty, /0 completed runs · — best · Best rank —/);
  assert.match(empty, /30-day average: —/);
});

test("Recall Stats mode guard accepts only the five supported private scopes", () => {
  assert.equal(isRecallStatsModeFilter("all"), true);
  assert.equal(isRecallStatsModeFilter("daily"), true);
  assert.equal(isRecallStatsModeFilter("practice"), true);
  assert.equal(isRecallStatsModeFilter("packs"), true);
  assert.equal(isRecallStatsModeFilter("archive"), true);
  assert.equal(isRecallStatsModeFilter("pack"), false);
  assert.equal(isRecallStatsModeFilter("recall"), false);
  assert.equal(isRecallStatsModeFilter(null), false);
});
