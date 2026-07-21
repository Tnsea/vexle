import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BuildStatsShareCenter } from "@/components/BuildStatsShareCenter";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";
import type { BuildStatsDashboard } from "@/types/api";

const dashboard: BuildStatsDashboard = {
  kind: "build",
  generatedAt: "2026-07-18T12:00:00.000Z",
  activeMode: "build",
  activeBuildMode: "practice",
  scoreScale: {
    attemptsMin: 1,
    attemptsMax: 6,
    scoreMin: 0,
    scoreMax: 100,
    rulesVersion: "classic-build-v1",
  },
  overview: {
    completedRuns: 4,
    wins: 3,
    winRate: 75,
    averageAttempts: 2.5,
    averageBestScore: 91,
    firstTryWins: 1,
    excludedRuns: 0,
    legacyRuns: 0,
  },
  periods: [],
  recent30Days: [],
  currentWeek: { completedDays: 0, elapsedDays: 6, days: [] },
  weeklyGoal: {
    family: "build",
    scope: "practice",
    targetActiveDays: 4,
    completedActiveDays: 0,
    achieved: false,
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
    rulesVersion: "weekly-active-days-v1",
  },
  longTerm: buildLongTermStatsTrend([], "build", "practice", new Date("2026-07-18T12:00:00.000Z")),
  attemptDistribution: [],
  buildModes: [
    { key: "all", label: "All Build", count: 5 },
    { key: "daily", label: "Daily", count: 1 },
    { key: "practice", label: "Practice", count: 4 },
    { key: "packs", label: "Packs", count: 0 },
  ],
  modes: [],
};

test("Build Stats share center exposes local, aggregate-only sharing controls", () => {
  const html = renderToStaticMarkup(
    createElement(BuildStatsShareCenter, { dashboard, disabled: false }),
  );

  assert.match(html, /Share Build stats/);
  assert.match(html, /Build Stats share center · Practice/);
  assert.match(html, /Share progress without sharing the build/);
  assert.match(html, /aria-label="Build win rate">75%/);
  assert.match(html, /Copy summary/);
  assert.match(html, /Download 1080 × 1350 PNG/);
  assert.match(html, /Build Stats sharing options/);
  assert.match(html, /excludes countries, flags, templates, colours, feedback, exact timestamps/);
  assert.match(html, /Generated on this device/);
  assert.doesNotMatch(html, /System share/);
  assert.doesNotMatch(html, /weekly goal|active days/i);
});

test("Build Stats share center keeps Clipboard fallback, preview cleanup and modal scroll reset", async () => {
  const source = await readFile(
    new URL("../src/components/BuildStatsShareCenter.tsx", import.meta.url),
    "utf8",
  );

  assert.match(source, /navigator\.clipboard\?\.writeText/);
  assert.match(source, /setManualCopy\(text\)/);
  assert.match(source, /URL\.revokeObjectURL\(previewRef\.current\)/);
  assert.match(source, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(objectUrl\), 1_000\)/);
  assert.match(source, /modalBoxRef\.current\?\.scrollTo\(\{ top: 0 \}\)/);
  assert.match(source, /navigator\.canShare\?\.\(\{ files: \[file\] \}\)/);
});
