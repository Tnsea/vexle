import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement, createRef } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ReplayPlayer } from "@/components/ReplayPlayer";
import { parseDrawingTimeline } from "@/lib/drawing-timeline";
import type { GameMode } from "@/types/api";

const replayPlayerSource = readFileSync(
  new URL("../src/components/ReplayPlayer.tsx", import.meta.url),
  "utf8",
);

const timeline = parseDrawingTimeline({
  version: "drawing-timeline-v1",
  canvas: { width: 900, height: 540 },
  durationMs: 100,
  events: [
    {
      tool: "brush",
      color: "#d64b35",
      size: 16,
      startedAtMs: 0,
      endedAtMs: 100,
      points: [
        { x: 0.1, y: 0.1, atMs: 0 },
        { x: 0.9, y: 0.9, atMs: 100 },
      ],
    },
  ],
});

function renderReplay(
  currentTimeline: typeof timeline | null,
  mode: GameMode,
  referenceExact = true,
  onChallenge?: () => void,
) {
  return renderToStaticMarkup(
    createElement(ReplayPlayer, {
      timeline: currentTimeline,
      mode,
      country: "Ireland",
      score: 88,
      grade: "A",
      streak: 4,
      yourCanvasRef: createRef<HTMLCanvasElement>(),
      answerCanvasRef: createRef<HTMLCanvasElement>(),
      referenceExact,
      dailyResetAt: mode === "daily" ? "2099-07-18T00:00:00.000Z" : null,
      dailyCalculatedAt: mode === "daily" ? "2099-07-17T12:00:00.000Z" : null,
      disabled: false,
      onChallenge,
    }),
  );
}

test("Replay player exposes local playback, seeking, Daily privacy, and static fallback", () => {
  const html = renderReplay(timeline, "daily");
  assert.match(html, /Watch replay/);
  assert.match(html, /Local timeline/);
  assert.match(html, /No screen recording or drawing video is uploaded/);
  assert.match(html, /Public Daily shares remain spoiler-safe until reset/);
  assert.match(html, /type="range"/);
  assert.match(html, /Download static card/);
  assert.match(html, /Daily video unlocks after reset/);
  assert.match(html, /Video locked until reset/);
  assert.match(html, /full 1080 × 1920 video stays locked/);
  assert.match(html, /modal-backdrop/);
});

test("legacy results keep Replay options open and clearly offer the PNG path", () => {
  const html = renderReplay(null, "practice");
  assert.match(html, /Replay options/);
  assert.match(html, /Static fallback/);
  assert.match(html, /legacy or oversized result/);
  assert.doesNotMatch(html, /Public Daily shares remain spoiler-safe/);
});

test("Practice Replay exposes the local vertical export while capability is hydrating", () => {
  const html = renderReplay(timeline, "practice");
  assert.match(html, /Local vertical Replay/);
  assert.match(html, /Checking whether this browser can create a local 1080 × 1920 video/);
  assert.match(html, /Export replay video/);
  assert.doesNotMatch(html, /Video locked until reset/);
});

test("legacy model provenance labels the answer as a current reference", () => {
  const html = renderReplay(timeline, "practice", false);
  assert.match(html, /Current reference/);
  assert.doesNotMatch(html, />Correct flag</);
});

test("eligible Replay exposes one private Challenge handoff for a usable timeline", () => {
  const html = renderReplay(timeline, "practice", true, () => undefined);
  assert.match(html, /Challenge a friend with this flag/);
  assert.match(html, />Challenge from this replay</);
  assert.match(html, /Nothing is created until you confirm/);
  assert.equal(html.match(/Challenge from this replay/g)?.length, 1);
});

test("static Replay fallback retains the private Challenge handoff", () => {
  const html = renderReplay(null, "daily", true, () => undefined);
  assert.match(html, /Static fallback/);
  assert.match(html, /Challenge a friend with this flag/);
  assert.match(html, />Challenge from this replay</);
});

test("Replay does not invent a Challenge handoff when its parent omits the callback", () => {
  for (const mode of ["pack", "archive"] as const) {
    const html = renderReplay(timeline, mode);
    assert.doesNotMatch(html, /Challenge a friend with this flag/);
    assert.doesNotMatch(html, />Challenge from this replay</);
  }
});

test("Replay closes before scheduling the shared Challenge creator", () => {
  const handoffStart = replayPlayerSource.indexOf("function openChallenge");
  assert.ok(handoffStart >= 0, "Replay should define an explicit Challenge handoff");

  const handoffEnd = replayPlayerSource.indexOf("\n  function ", handoffStart + 1);
  const handoff = replayPlayerSource.slice(
    handoffStart,
    handoffEnd >= 0 ? handoffEnd : replayPlayerSource.length,
  );
  const closeIndex = handoff.indexOf("closeDialog()");
  const animationFrameIndex = handoff.indexOf("window.requestAnimationFrame");
  assert.ok(closeIndex >= 0, "Replay should close its dialog before handoff");
  assert.ok(
    animationFrameIndex > closeIndex,
    "Challenge should open on the next frame only after Replay closes",
  );
  assert.match(
    handoff,
    /window\.requestAnimationFrame\((?:\(\)\s*=>\s*)?onChallenge(?:\?\.)?(?:\(\))?\)/,
  );
});

test("Replay end card mounts its Challenge action only after playback completes", () => {
  assert.match(replayPlayerSource, /\{onChallenge && isComplete && \(/);
});
