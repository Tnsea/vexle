import assert from "node:assert/strict";
import test from "node:test";

import { parseDrawingTimeline } from "@/lib/drawing-timeline";
import {
  REPLAY_VIDEO_HEIGHT,
  REPLAY_VIDEO_MAX_RENDER_MS,
  REPLAY_VIDEO_WIDTH,
  createReplayVideoPlan,
  dailyReplayVideoRemainingMs,
  isDailyReplayVideoLocked,
  replayVideoFilename,
  replayVideoFrameState,
  renderReplayVideoFrame,
  selectReplayVideoCapability,
} from "@/lib/replay-video";
import type { GameMode } from "@/types/api";

const timeline = parseDrawingTimeline({
  version: "drawing-timeline-v1",
  canvas: { width: 900, height: 540 },
  durationMs: 100,
  events: [
    {
      tool: "line",
      color: "#171814",
      size: 8,
      startedAtMs: 0,
      endedAtMs: 100,
      from: { x: 0.1, y: 0.2 },
      to: { x: 0.9, y: 0.8 },
    },
  ],
});

function renderOutroText(mode: GameMode) {
  const text: string[] = [];
  const context = {
    save() {},
    restore() {},
    fillRect() {},
    strokeRect() {},
    fillText(value: string) {
      text.push(value);
    },
  } as unknown as CanvasRenderingContext2D;
  const replayCanvas = {
    getContext: () => null,
  } as unknown as HTMLCanvasElement;
  const options = {
    mode,
    country: "Testland",
    score: 88,
    grade: "A" as const,
    streak: 3,
    timeline,
    validMask: null,
    answerCanvas: null,
    replayCanvas,
    challengeToken: "private-token-123",
    challengeUrl: "https://vexle.net/challenge/private-token-123",
    resultId: "result-456",
    userId: "user-789",
  };
  const plan = createReplayVideoPlan(timeline);

  const state = renderReplayVideoFrame(context, options, plan.scenes.outro.startMs, plan);
  assert.equal(state.scene, "outro");
  return text;
}

test("Replay video plan is deterministic, portrait, and remains inside the local render budget", () => {
  const plan = createReplayVideoPlan(timeline);
  assert.equal(plan.width, REPLAY_VIDEO_WIDTH);
  assert.equal(plan.height, REPLAY_VIDEO_HEIGHT);
  assert.equal(plan.drawingDurationMs, 4_000);
  assert.equal(plan.scenes.intro.endMs, 800);
  assert.equal(plan.scenes.drawing.endMs, 4_800);
  assert.equal(plan.scenes.compare.endMs, 6_200);
  assert.equal(plan.scenes.score.endMs, 7_400);
  assert.equal(plan.totalDurationMs, 8_400);
  assert.ok(plan.totalDurationMs < REPLAY_VIDEO_MAX_RENDER_MS);
});

test("Replay frame state advances through drawing, comparison, animated score, and outro", () => {
  const plan = createReplayVideoPlan(timeline);
  assert.deepEqual(replayVideoFrameState(plan, 0, 88), {
    scene: "intro",
    sceneProgress: 0,
    drawingPlaybackMs: 0,
    scoreValue: 0,
  });
  assert.equal(replayVideoFrameState(plan, 2_800, 88).scene, "drawing");
  assert.equal(replayVideoFrameState(plan, 2_800, 88).drawingPlaybackMs, 2_000);
  assert.equal(replayVideoFrameState(plan, 4_800, 88).scene, "compare");
  const midScore = replayVideoFrameState(plan, 6_800, 88);
  assert.equal(midScore.scene, "score");
  assert.equal(midScore.scoreValue, 77);
  assert.equal(replayVideoFrameState(plan, 7_400, 88).scoreValue, 88);
  assert.equal(replayVideoFrameState(plan, 99_000, 88).scene, "outro");
});

test("Replay capability selects a real browser codec and explains every fallback", () => {
  const vp8 = selectReplayVideoCapability({
    hasMediaRecorder: true,
    hasCanvasCaptureStream: true,
    supportsMimeType: (mimeType) => mimeType === "video/webm;codecs=vp8",
  });
  assert.equal(vp8.supported, true);
  if (vp8.supported) {
    assert.equal(vp8.profile.extension, "webm");
    assert.equal(vp8.profile.codecLabel, "WebM VP8");
  }

  const noCapture = selectReplayVideoCapability({
    hasMediaRecorder: true,
    hasCanvasCaptureStream: false,
    supportsMimeType: () => true,
  });
  assert.equal(noCapture.supported, false);
  if (!noCapture.supported) assert.match(noCapture.reason, /capture a Canvas/);

  const noEncoder = selectReplayVideoCapability({
    hasMediaRecorder: false,
    hasCanvasCaptureStream: true,
    supportsMimeType: () => false,
  });
  assert.equal(noEncoder.supported, false);
  if (!noEncoder.supported) assert.match(noEncoder.reason, /local video encoder/);
});

test("Daily export stays locked until reset while Practice export and filenames remain available", () => {
  const resetAt = "2026-07-18T00:00:00.000Z";
  const calculatedAt = "2026-07-17T23:59:59.000Z";
  assert.equal(isDailyReplayVideoLocked("daily", resetAt, calculatedAt, 0), true);
  assert.equal(isDailyReplayVideoLocked("daily", resetAt, calculatedAt, 1_000), false);
  assert.equal(isDailyReplayVideoLocked("daily", null, calculatedAt, 0), true);
  assert.equal(isDailyReplayVideoLocked("practice", null, null, 0), false);
  assert.equal(dailyReplayVideoRemainingMs("daily", resetAt, calculatedAt, 250), 750);
  assert.equal(
    replayVideoFilename({ mode: "practice", country: "New Zealand" }, "webm"),
    "vexle-new-zealand-replay.webm",
  );
  assert.equal(
    replayVideoFilename({ mode: "daily", country: "Hidden" }, "mp4"),
    "vexle-daily-replay.mp4",
  );
});

test("Daily and Practice outro invite a generic Challenge without private identifiers", () => {
  for (const mode of ["daily", "practice"] as const) {
    const text = renderOutroText(mode);
    assert.ok(text.includes("Challenge a friend"));
    assert.ok(text.includes("WITH THIS FLAG AT VEXLE.NET"));
    assert.equal(text.includes("Draw the next one"), false);

    const rendered = text.join("\n");
    assert.doesNotMatch(rendered, /private-token-123|\/challenge\/|result-456|user-789/);
  }
});

test("Pack and Archive outro retain the generic draw invitation", () => {
  for (const mode of ["pack", "archive"] as const) {
    const text = renderOutroText(mode);
    assert.ok(text.includes("Draw the next one"));
    assert.ok(text.includes("FROM MEMORY AT VEXLE.NET"));
    assert.equal(text.includes("Challenge a friend"), false);
    assert.equal(text.includes("WITH THIS FLAG AT VEXLE.NET"), false);
  }
});
