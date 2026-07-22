import assert from "node:assert/strict";
import test from "node:test";

import {
  buildApiStats,
  buildApiStatsFromDailyResults,
  buildStatsDashboard,
  statsShareText,
  type StatsSourceResult,
} from "@/lib/stats-dashboard";
import {
  STATS_CARD_HEIGHT,
  STATS_CARD_WIDTH,
  statsCardFilename,
} from "@/lib/stats-share-card";

function result(
  dateKey: string,
  score: number,
  mode: "daily" | "practice",
  flagCode: string,
): StatsSourceResult {
  return {
    dateKey: mode === "daily" ? dateKey : null,
    score,
    mode,
    flagCode,
    createdAt: Date.parse(`${dateKey}T12:00:00.000Z`),
  };
}

const history: StatsSourceResult[] = [
  result("2026-07-17", 90, "daily", "fr"),
  result("2026-07-16", 80, "daily", "de"),
  result("2026-07-15", 70, "daily", "it"),
  result("2026-07-12", 60, "daily", "be"),
  result("2026-07-11", 50, "daily", "ie"),
  result("2026-07-10", 40, "daily", "nl"),
  result("2026-07-09", 30, "daily", "at"),
  result("2026-07-05", 20, "daily", "ua"),
  result("2026-07-17", 60, "practice", "jp"),
  result("2026-07-16", 95, "practice", "jp"),
  result("2026-07-01", 85, "practice", "jp"),
];

test("stats dashboard derives overview, periods, chart points and UTC week", () => {
  const now = new Date("2026-07-17T08:00:00.000Z");
  const dashboard = buildStatsDashboard(history, "all", now, { targetActiveDays: 3 });
  assert.deepEqual(dashboard.overview, {
    drawn: 11,
    best: 95,
    currentStreak: 3,
    longestStreak: 4,
    stickers: 2,
    grade: "S",
  });
  assert.equal(dashboard.periods.find((period) => period.key === "today")?.average, 75);
  assert.equal(dashboard.periods.find((period) => period.key === "today")?.change, -13);
  assert.equal(dashboard.periods.find((period) => period.key === "7-days")?.played, 7);
  assert.equal(dashboard.recent30Days.length, 30);
  assert.deepEqual(dashboard.recent30Days.at(-1), {
    dateKey: "2026-07-17",
    score: 90,
    average: 75,
    plays: 2,
  });
  assert.deepEqual(dashboard.weeklyGoal, {
    family: "draw",
    scope: "all",
    targetActiveDays: 3,
    completedActiveDays: dashboard.currentWeek.completedDays,
    achieved: true,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  });
  assert.equal(dashboard.currentWeek.days[0]?.dateKey, "2026-07-13");
  assert.equal(dashboard.currentWeek.days[6]?.dateKey, "2026-07-19");
  assert.equal(dashboard.currentWeek.completedDays, 3);
  assert.equal(dashboard.currentWeek.elapsedDays, 5);
  assert.deepEqual(
    dashboard.modes.map(({ key, count, available }) => ({ key, count, available })),
    [
      { key: "all", count: 11, available: true },
      { key: "daily", count: 8, available: true },
      { key: "practice", count: 3, available: true },
      { key: "recall", count: 0, available: true },
      { key: "build", count: 0, available: true },
      { key: "packs", count: 0, available: true },
      { key: "archive", count: 0, available: true },
    ],
  );
});

test("mode filtering changes activity metrics but keeps Daily streak continuity", () => {
  const now = new Date("2026-07-17T08:00:00.000Z");
  const daily = buildStatsDashboard(history, "daily", now);
  const practice = buildStatsDashboard(history, "practice", now);
  assert.equal(daily.overview.drawn, 8);
  assert.equal(daily.overview.best, 90);
  assert.equal(daily.overview.stickers, 1);
  assert.equal(practice.overview.drawn, 3);
  assert.equal(practice.overview.best, 95);
  assert.equal(practice.overview.currentStreak, 3);
  assert.equal(practice.recent30Days.at(-1)?.score, 60);
});

test("current streak survives until the next Daily window closes and longest stays historical", () => {
  const nextMorning = new Date("2026-07-18T08:00:00.000Z");
  const stats = buildApiStats(history, nextMorning);
  const dashboard = buildStatsDashboard(history, "all", nextMorning);
  assert.equal(stats.today, null);
  assert.equal(stats.streak, 3);
  assert.equal(dashboard.overview.longestStreak, 4);
});

test("compact game stats preserve the Daily summary without loading Practice history", () => {
  const now = new Date("2026-07-17T08:00:00.000Z");
  const expected = buildApiStats(history, now);
  const compact = buildApiStatsFromDailyResults(
    history
      .filter((item) => item.mode === "daily")
      .map((item) => ({ dateKey: item.dateKey, score: item.score })),
    history.filter((item) => item.mode === "practice").length,
    now,
  );
  assert.deepEqual(compact, expected);
});

test("stats share copy is aggregate-only and handles an empty period", () => {
  const empty = buildStatsDashboard([], "all", new Date("2026-07-17T08:00:00.000Z"), { targetActiveDays: 7 });
  assert.equal(empty.overview.grade, null);
  const copy = statsShareText(empty, "https://vexle.org/");
  assert.match(copy, /0 drawn · — best · Grade —/);
  assert.match(copy, /30-day average: —/);
  assert.doesNotMatch(copy, /country|drawing|session/i);
  assert.doesNotMatch(copy, /weekly|goal|active days/i);
  assert.equal(STATS_CARD_WIDTH, 1080);
  assert.equal(STATS_CARD_HEIGHT, 1350);
  assert.equal(statsCardFilename("all"), "vexle-stats-all.png");
});
