import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ResultPanel, type ResultPanelProps } from "@/components/ResultPanel";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type RecallRunInsert,
} from "@/server/db";
import { readDailyRecallHandoff } from "@/server/recall-handoff-service";
import type {
  DailyRecallHandoff,
  DailyRecallHandoffStatus,
  GameMode,
} from "@/types/api";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

const flagGameSource = readFileSync(
  new URL("../src/components/FlagGame.tsx", import.meta.url),
  "utf8",
);
const recallModeSource = readFileSync(
  new URL("../src/components/RecallMode.tsx", import.meta.url),
  "utf8",
);
const resultPanelSource = readFileSync(
  new URL("../src/components/ResultPanel.tsx", import.meta.url),
  "utf8",
);

function dailyRun(
  sessionId: string,
  dateKey: string,
  status: "active" | "completed",
  createdAt: number,
): RecallRunInsert {
  return {
    id: `${sessionId}-${status}`,
    session_id: sessionId,
    date_key: dateKey,
    mode: "daily",
    pack_key: null,
    pack_content_version: null,
    rules_version: "recall-v1",
    status,
    current_round: status === "completed" ? 3 : 1,
    total_points: status === "completed" ? 300 : 0,
    rank: status === "completed" ? "Sharp Recall" : null,
    streak: status === "completed" ? 1 : 0,
    growth_steps_awarded: status === "completed" ? 2 : 0,
    growth_reason: status === "completed" ? "counted" : null,
    growth_processed_at: status === "completed" ? createdAt + 2_000 : null,
    created_at: createdAt,
    updated_at: createdAt + 2_000,
    completed_at: status === "completed" ? createdAt + 2_000 : null,
  };
}

async function insertDailyDraw(sessionId: string, dateKey: string, createdAt: number) {
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: `daily:${dateKey}:fr`,
    date_key: dateKey,
    mode: "daily",
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: 80,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: null,
    canonical_asset_hash: null,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "dGVzdA==",
    created_at: createdAt,
  });
}

test("Daily Recall handoff projects locked, available, active, and completed from owner/day facts", async () => {
  const now = new Date("2026-07-18T12:34:56.000Z");
  const dateKey = "2026-07-18";
  const cases: Array<{
    sessionId: string;
    draw: boolean;
    run: "active" | "completed" | null;
    expected: DailyRecallHandoffStatus;
  }> = [
    { sessionId: "handoff-locked", draw: false, run: null, expected: "locked" },
    { sessionId: "handoff-available", draw: true, run: null, expected: "available" },
    { sessionId: "handoff-active", draw: true, run: "active", expected: "active" },
    { sessionId: "handoff-completed", draw: true, run: "completed", expected: "completed" },
  ];

  for (const item of cases) {
    await ensureSession(item.sessionId);
    if (item.draw) await insertDailyDraw(item.sessionId, dateKey, now.getTime());
    if (item.run) {
      await getDatabase().insertRecallRun(
        dailyRun(item.sessionId, dateKey, item.run, now.getTime()),
        [],
      );
    }

    const projection = await readDailyRecallHandoff(item.sessionId, now);
    assert.deepEqual(projection, {
      dateKey,
      status: item.expected,
      nextDailyAt: "2026-07-19T00:00:00.000Z",
    });
  }
});

test("Daily Recall handoff ignores yesterday and leaves all mutable product state unchanged", async () => {
  const sessionId = "handoff-zero-write";
  const now = new Date("2026-07-18T23:59:00.000Z");
  const database = getDatabase();
  await ensureSession(sessionId);
  await insertDailyDraw(sessionId, "2026-07-18", now.getTime());
  await database.insertRecallRun(
    dailyRun(sessionId, "2026-07-17", "completed", now.getTime() - 86_400_000),
    [],
  );

  async function mutableStateSnapshot() {
    return {
      results: await database.listResultsForSession(sessionId),
      todayRun: await database.findDailyRecallRun(sessionId, "2026-07-18"),
      yesterdayRun: await database.findDailyRecallRun(sessionId, "2026-07-17"),
      growth: await database.getGrowthProgress(sessionId),
      claims: await database.listGrowthClaims(sessionId),
      grants: await database.listAccessGrants(sessionId),
      packProgress: await database.listPackProgress(sessionId),
      archive: await database.listArchiveUnlocks(sessionId),
      trainingGoal: await database.getTrainingGoal(sessionId, "draw", "daily"),
      ranking: await database.getRankingProfile(sessionId),
      equippedSticker: await database.getEquippedSticker(sessionId),
      gallery: await database.getGalleryPage(sessionId, {
        visibility: "visible",
        snapshotAt: now.getTime(),
        limit: 24,
      }),
    };
  }

  const before = await mutableStateSnapshot();
  const projection = await readDailyRecallHandoff(sessionId, now);
  const after = await mutableStateSnapshot();

  assert.equal(projection.status, "available");
  assert.deepEqual(after, before);
});

function renderResult(mode: GameMode, status: DailyRecallHandoffStatus) {
  const handoff: DailyRecallHandoff = {
    dateKey: "2026-07-18",
    status,
    nextDailyAt: "2026-07-19T00:00:00.000Z",
  };
  const props: ResultPanelProps = {
    country: "France",
    resultId: null,
    score: 80,
    grade: "A",
    gradeConfigVersion: "grade-table-v1",
    playResultAnimation: false,
    algorithmVersion: "spatial-colour-v4",
    referenceExact: true,
    scoreBreakdown: null,
    message: "Saved.",
    mode,
    stats: { today: 80, best: 80, streak: 1 },
    dailyInsights: null,
    dailyRecallHandoff: handoff,
    growthAward: null,
    packProgress: null,
    packTitle: mode === "pack" ? "Test Pack" : null,
    packSlug: mode === "pack" ? "test-pack" : null,
    archiveDateKey: mode === "archive" ? "2026-07-17" : null,
    isEmpty: false,
    hidden: false,
    hasDailyResult: true,
    isLoading: false,
    yourCanvasRef: createRef<HTMLCanvasElement>(),
    answerCanvasRef: createRef<HTMLCanvasElement>(),
    drawingTimeline: null,
    validMask: null,
    sectionRef: createRef<HTMLElement>(),
    onPractice: () => undefined,
    onDaily: () => undefined,
    onRecall: () => undefined,
  };
  return renderToStaticMarkup(createElement(ResultPanel, props));
}

test("Daily result renders the state-specific Recall CTA and hides it for terminal states", () => {
  const available = renderResult("daily", "available");
  assert.match(available, />View today&#x27;s Top 100</);
  const active = renderResult("daily", "active");

  if (ADVANCED_SURFACES_ENABLED) {
    assert.match(available, />Continue to Daily Recall</);
    assert.match(active, />Resume Daily Recall</);
  } else {
    assert.doesNotMatch(available, />Continue to Daily Recall|>Resume Daily Recall/);
    assert.doesNotMatch(active, />Continue to Daily Recall|>Resume Daily Recall/);
  }

  for (const status of ["locked", "completed"] as const) {
    const html = renderResult("daily", status);
    assert.doesNotMatch(html, />Continue to Daily Recall|>Resume Daily Recall/);
  }
});

test("Practice, Pack, and Archive results never render the Daily Recall handoff", () => {
  for (const mode of ["practice", "pack", "archive"] as const) {
    const html = renderResult(mode, "available");
    assert.doesNotMatch(html, />Continue to Daily Recall|>Resume Daily Recall/);
    assert.doesNotMatch(html, />View today&#x27;s Top 100</);
    assert.match(
      html,
      new RegExp(`aria-label="${mode === "pack" ? "Pack" : mode === "archive" ? "Archive" : "Practice"} result for France"`),
    );
  }
});

test("handoff action delegates to the existing Recall surface and restores focus without auto-start", () => {
  assert.match(
    resultPanelSource,
    /\{dailyRecallAction \? \([\s\S]*?<button className="submit" type="button" onClick=\{onRecall\} disabled=\{isLoading\}>[\s\S]*?\{dailyRecallAction\}/,
  );
  assert.match(
    flagGameSource,
    /dailyRecallHandoff\?\.status !== "available"[\s\S]*?dailyRecallHandoff\?\.status !== "active"[\s\S]*?setRecallFocusRequested\(true\);\s*setExperience\("recall"\);/,
  );
  assert.match(
    recallModeSource,
    /className="recall-mode"[\s\S]{0,180}ref=\{entryRef\}[\s\S]{0,80}tabIndex=\{-1\}/,
  );

  const focusEffectStart = recallModeSource.indexOf("if (!focusOnMount) return;");
  const focusEffectEnd = recallModeSource.indexOf("}, [focusOnMount]);", focusEffectStart);
  assert.ok(focusEffectStart >= 0 && focusEffectEnd > focusEffectStart);
  const focusEffect = recallModeSource.slice(focusEffectStart, focusEffectEnd);
  assert.match(focusEffect, /entryRef\.current\?\.focus\(\{ preventScroll: true \}\)/);
  assert.doesNotMatch(focusEffect, /startRun|startRecallRound|click\(/);
});
