import assert from "node:assert/strict";
import test from "node:test";

import {
  BUILD_STATS_CARD_HEIGHT,
  BUILD_STATS_CARD_WIDTH,
  buildStatsCardFilename,
  buildStatsShareText,
  buildStatsThirtyDayAverageAttempts,
} from "@/lib/build-stats-share-card";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import type { BuildStatsDashboard } from "@/types/api";

const dashboard: BuildStatsDashboard = {
  kind: "build",
  generatedAt: "2026-07-18T12:00:00.000Z",
  activeMode: "build",
  activeBuildMode: "all",
  scoreScale: {
    attemptsMin: 1,
    attemptsMax: 6,
    scoreMin: 0,
    scoreMax: 100,
    rulesVersion: "classic-build-v1",
  },
  overview: {
    completedRuns: 3,
    wins: 2,
    winRate: 67,
    averageAttempts: 2.3,
    averageBestScore: 88,
    firstTryWins: 1,
    excludedRuns: 0,
    legacyRuns: 0,
  },
  periods: [
    {
      key: "30-days",
      label: "30 Days",
      completedRuns: 3,
      wins: 2,
      winRate: 67,
      averageAttempts: 2.7,
      averageBestScore: 88,
      changeWinRate: 17,
    },
  ],
  recent30Days: [
    {
      dateKey: "2026-07-16",
      completedRuns: 0,
      wins: 0,
      winRate: null,
      averageAttempts: null,
      averageBestScore: null,
    },
    {
      dateKey: "2026-07-17",
      completedRuns: 2,
      wins: 1,
      winRate: 50,
      averageAttempts: 2,
      averageBestScore: 85,
    },
    {
      dateKey: "2026-07-18",
      completedRuns: 1,
      wins: 1,
      winRate: 100,
      averageAttempts: 3.9,
      averageBestScore: 94,
    },
  ],
  currentWeek: {
    completedDays: 2,
    elapsedDays: 6,
    days: [],
  },
  weeklyGoal: {
    family: "build",
    scope: "all",
    targetActiveDays: 4,
    completedActiveDays: 2,
    achieved: false,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  },
  longTerm: buildLongTermStatsTrend([], "build", "all", new Date("2026-07-18T12:00:00.000Z")),
  attemptDistribution: [],
  buildModes: [
    { key: "all", label: "All Build", count: 3 },
    { key: "daily", label: "Daily", count: 1 },
    { key: "practice", label: "Practice", count: 1 },
    { key: "packs", label: "Packs", count: 1 },
  ],
  modes: [],
};

test("Build Stats share card keeps the fixed portrait contract and scope filename", () => {
  assert.equal(BUILD_STATS_CARD_WIDTH, 1080);
  assert.equal(BUILD_STATS_CARD_HEIGHT, 1350);
  assert.equal(buildStatsCardFilename("all"), "vexle-build-stats-all.png");
  assert.equal(buildStatsCardFilename("packs"), "vexle-build-stats-packs.png");
});

test("Build Stats share summary uses the authoritative aggregate-only 30-day attempt trend", () => {
  assert.equal(buildStatsThirtyDayAverageAttempts(dashboard), 2.7);

  const copy = buildStatsShareText(dashboard, "https://vexle.net/");
  assert.match(copy, /^Vexle Build Stats · All Build/m);
  assert.match(copy, /3 completed runs · 2 wins \(67%\) · 2\.3 average attempts/);
  assert.match(copy, /88\/100 average best score · 1 first-try win/);
  assert.match(copy, /30-day average attempts: 2\.7 · lower is stronger/);
  assert.match(copy, /https:\/\/vexle\.net\//);
  assert.doesNotMatch(
    copy,
    /country|flag|template|colou?r|feedback|timestamp|session|internal|model|hash|growth|right|reward|entitlement|weekly|goal|active days/i,
  );
});

test("Build Stats share summary handles an empty aggregate without fabricating zero rates", () => {
  const empty: BuildStatsDashboard = {
    ...dashboard,
    overview: {
      ...dashboard.overview,
      completedRuns: 0,
      wins: 0,
      winRate: null,
      averageAttempts: null,
      averageBestScore: null,
      firstTryWins: 0,
    },
    recent30Days: [],
    periods: dashboard.periods.map((period) => ({
      ...period,
      completedRuns: 0,
      wins: 0,
      winRate: null,
      averageAttempts: null,
      averageBestScore: null,
      changeWinRate: null,
    })),
  };

  assert.equal(buildStatsThirtyDayAverageAttempts(empty), null);
  const copy = buildStatsShareText(empty, "https://vexle.net/");
  assert.match(copy, /0 completed runs · 0 wins \(—\) · — average attempts/);
  assert.match(copy, /— average best score · 0 first-try wins/);
  assert.match(copy, /30-day average attempts: —/);
});
