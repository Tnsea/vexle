import assert from "node:assert/strict";
import test from "node:test";

import {
  buildBuildStatsDashboard,
  isBuildStatsModeFilter,
  type BuildStatsSourceRun,
} from "@/lib/build-stats-dashboard";
import type { BuildPlayMode } from "@/types/api";

const NOW = new Date("2026-07-17T12:00:00.000Z");

function run(
  mode: BuildPlayMode,
  dateKey: string,
  status: "won" | "failed",
  attemptsUsed: number,
  bestScore: number,
  overrides: Partial<BuildStatsSourceRun> = {},
): BuildStatsSourceRun {
  return {
    dateKey: mode === "daily" || mode === "archive" ? dateKey : null,
    mode,
    status,
    attemptsUsed,
    bestScore,
    finalScore: status === "won" ? 100 : Math.min(99, bestScore),
    completedAt: Date.parse(`${dateKey}T12:00:00.000Z`),
    ...overrides,
  };
}

test("empty Build Stats keeps a discriminated attempt/score domain and continuous UTC windows", () => {
  const dashboard = buildBuildStatsDashboard([], "all", NOW);

  assert.equal(dashboard.kind, "build");
  assert.equal(dashboard.activeMode, "build");
  assert.equal(dashboard.activeBuildMode, "all");
  assert.deepEqual(dashboard.scoreScale, {
    attemptsMin: 1,
    attemptsMax: 6,
    scoreMin: 0,
    scoreMax: 100,
    rulesVersion: "classic-build-v1",
  });
  assert.deepEqual(dashboard.overview, {
    completedRuns: 0,
    wins: 0,
    winRate: null,
    averageAttempts: null,
    averageBestScore: null,
    firstTryWins: 0,
    excludedRuns: 0,
    legacyRuns: 0,
  });
  assert.equal(dashboard.periods.length, 4);
  assert.equal(dashboard.recent30Days.length, 30);
  assert.equal(dashboard.recent30Days[0]?.dateKey, "2026-06-18");
  assert.equal(dashboard.recent30Days.at(-1)?.dateKey, "2026-07-17");
  assert.equal(dashboard.currentWeek.days[0]?.dateKey, "2026-07-13");
  assert.equal(dashboard.currentWeek.days.at(-1)?.dateKey, "2026-07-19");
  assert.equal(dashboard.currentWeek.elapsedDays, 5);
  assert.equal(dashboard.weeklyGoal.targetActiveDays, null);
  assert.equal(dashboard.weeklyGoal.completedActiveDays, dashboard.currentWeek.completedDays);
  assert.equal(dashboard.attemptDistribution.reduce((sum, entry) => sum + entry.percent, 0), 0);
  assert.equal(dashboard.modes.find((mode) => mode.key === "build")?.count, 0);
});

test("Build Stats isolates all five scopes and uses best attempt without confusing final score", () => {
  const source = [
    run("daily", "2026-07-17", "won", 1, 100),
    run("practice", "2026-07-17", "won", 3, 100),
    run("pack", "2026-07-16", "failed", 6, 88, { finalScore: 42 }),
    run("archive", "2026-07-15", "won", 2, 100),
  ];
  const all = buildBuildStatsDashboard(source, "all", NOW, { excludedRuns: 2, legacyRuns: 1 });

  assert.deepEqual(all.overview, {
    completedRuns: 4,
    wins: 3,
    winRate: 75,
    averageAttempts: 3,
    averageBestScore: 97,
    firstTryWins: 1,
    excludedRuns: 2,
    legacyRuns: 1,
  });
  assert.equal(buildBuildStatsDashboard(source, "daily", NOW).overview.completedRuns, 1);
  assert.equal(buildBuildStatsDashboard(source, "practice", NOW).overview.completedRuns, 1);
  assert.equal(buildBuildStatsDashboard(source, "packs", NOW).overview.completedRuns, 1);
  assert.equal(buildBuildStatsDashboard(source, "archive", NOW).overview.completedRuns, 1);
  assert.deepEqual(
    all.buildModes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 4 },
      { key: "daily", count: 1 },
      { key: "practice", count: 1 },
      { key: "packs", count: 1 },
      { key: "archive", count: 1 },
    ],
  );
});

test("Daily uses saved dateKey while Practice and Pack use completion UTC", () => {
  const source = [
    run("daily", "2026-07-16", "won", 2, 100, {
      completedAt: Date.parse("2026-07-17T08:00:00.000Z"),
    }),
    run("practice", "2026-07-17", "failed", 6, 70, { dateKey: "2026-07-16" }),
    run("pack", "2026-07-17", "won", 4, 100, { dateKey: "2026-07-16" }),
  ];
  const dashboard = buildBuildStatsDashboard(source, "all", NOW, { targetActiveDays: 2 });
  const yesterday = dashboard.recent30Days.find((point) => point.dateKey === "2026-07-16");
  const today = dashboard.recent30Days.find((point) => point.dateKey === "2026-07-17");

  assert.deepEqual(yesterday, {
    dateKey: "2026-07-16",
    completedRuns: 1,
    wins: 1,
    winRate: 100,
    averageAttempts: 2,
    averageBestScore: 100,
  });
  assert.deepEqual(today, {
    dateKey: "2026-07-17",
    completedRuns: 2,
    wins: 1,
    winRate: 50,
    averageAttempts: 5,
    averageBestScore: 85,
  });
  assert.equal(dashboard.currentWeek.completedDays, 2);
  assert.deepEqual(dashboard.weeklyGoal, {
    family: "build",
    scope: "all",
    targetActiveDays: 2,
    completedActiveDays: dashboard.currentWeek.completedDays,
    achieved: true,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  });
});

test("period comparisons use win-rate percentage points and distribution totals exactly 100", () => {
  const source = [
    run("practice", "2026-07-17", "won", 1, 100),
    run("practice", "2026-07-16", "won", 2, 100),
    run("practice", "2026-07-15", "failed", 6, 90),
    run("practice", "2026-07-14", "won", 4, 100),
    run("practice", "2026-07-13", "won", 5, 100),
    run("practice", "2026-07-12", "won", 6, 100),
    run("practice", "2026-07-11", "failed", 6, 80),
    run("practice", "2026-07-10", "won", 3, 100),
  ];
  const dashboard = buildBuildStatsDashboard(source, "all", NOW);
  const sevenDays = dashboard.periods.find((period) => period.key === "7-days");

  assert.equal(sevenDays?.completedRuns, 7);
  assert.equal(sevenDays?.wins, 5);
  assert.equal(sevenDays?.winRate, 71.4);
  assert.equal(sevenDays?.changeWinRate, -28.6);
  assert.deepEqual(dashboard.attemptDistribution.map((entry) => entry.count), [1, 1, 1, 1, 1, 1, 2]);
  assert.equal(dashboard.attemptDistribution.reduce((sum, entry) => sum + entry.percent, 0), 100);
});

test("invalid pure source rows fail closed and Build scope guard accepts only supported values", () => {
  const source = [
    run("practice", "2026-07-17", "won", 2, 100),
    run("practice", "2026-07-17", "won", 0, 100),
    run("practice", "2026-07-17", "failed", 5, 90),
    run("daily", "2026-02-30", "won", 1, 100),
    run("practice", "2026-07-17", "won", 2, 101),
  ];
  assert.equal(buildBuildStatsDashboard(source, "all", NOW).overview.completedRuns, 1);
  assert.equal(isBuildStatsModeFilter("all"), true);
  assert.equal(isBuildStatsModeFilter("daily"), true);
  assert.equal(isBuildStatsModeFilter("practice"), true);
  assert.equal(isBuildStatsModeFilter("packs"), true);
  assert.equal(isBuildStatsModeFilter("archive"), true);
  assert.equal(isBuildStatsModeFilter("pack"), false);
  assert.equal(isBuildStatsModeFilter("build"), false);
  assert.equal(isBuildStatsModeFilter(null), false);
});
