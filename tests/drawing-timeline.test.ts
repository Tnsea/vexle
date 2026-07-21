import assert from "node:assert/strict";
import test from "node:test";

import {
  DRAWING_TIMELINE_MAX_POINTS_PER_STROKE,
  DrawingTimelineRecorder,
  DrawingTimelineValidationError,
  appendTimelinePoint,
  normalizeTimelineCoordinate,
  normalizeTimelinePoint,
  parseDrawingTimeline,
  renderDrawingTimeline,
  replayPlaybackDuration,
  replaySourceTime,
  type DrawingTimeline,
  type TimelinePoint,
} from "@/lib/drawing-timeline";
import type { FlagValidMask } from "@/types/game";

function timelineFixture(): DrawingTimeline {
  return parseDrawingTimeline({
    version: "drawing-timeline-v1",
    canvas: { width: 900, height: 540 },
    durationMs: 240,
    events: [
      {
        tool: "brush",
        color: "#d64b35",
        size: 16,
        startedAtMs: 0,
        endedAtMs: 100,
        points: [
          { x: 0.1, y: 0.2, atMs: 0 },
          { x: 0.8, y: 0.7, atMs: 100 },
        ],
      },
      {
        tool: "fill",
        color: "#2b55a3",
        size: 16,
        startedAtMs: 100,
        endedAtMs: 120,
        point: { x: 0.4, y: 0.5, atMs: 120 },
      },
      {
        tool: "star",
        color: "#e5b93d",
        size: 8,
        startedAtMs: 120,
        endedAtMs: 220,
        from: { x: 0.25, y: 0.2 },
        to: { x: 0.55, y: 0.7 },
      },
      {
        tool: "clear",
        color: "#ffffff",
        size: 8,
        startedAtMs: 220,
        endedAtMs: 220,
      },
    ],
  });
}

test("drawing timelines normalize coordinates and preserve versioned operation data", () => {
  const timeline = timelineFixture();
  assert.equal(timeline.version, "drawing-timeline-v1");
  assert.equal(timeline.events.length, 4);
  assert.equal(timeline.events[0]?.tool, "brush");
  assert.deepEqual(normalizeTimelineCoordinate({ x: 450, y: 270 }), { x: 0.5, y: 0.5 });
  assert.deepEqual(normalizeTimelinePoint({ x: 900, y: 540 }, 84.4), {
    x: 1,
    y: 1,
    atMs: 84,
  });
  assert.equal(replayPlaybackDuration(timeline), 4_000);
  assert.equal(replaySourceTime(timeline, 2_000), 120);
});

test("timeline validation rejects overlap, invalid coordinates, and oversized stroke logs", () => {
  const fixture = timelineFixture();
  const overlapping = structuredClone(fixture) as unknown as {
    events: Array<{ startedAtMs: number }>;
  };
  overlapping.events[1]!.startedAtMs = 99;
  assert.throws(() => parseDrawingTimeline(overlapping), DrawingTimelineValidationError);

  const invalidPoint = structuredClone(fixture) as unknown as {
    events: Array<{ points?: Array<{ x: number }> }>;
  };
  invalidPoint.events[0]!.points![0]!.x = 1.1;
  assert.throws(() => parseDrawingTimeline(invalidPoint), /normalized coordinate/);

  const oversized = structuredClone(fixture) as unknown as {
    events: Array<{ points?: TimelinePoint[] }>;
  };
  oversized.events[0]!.points = Array.from(
    { length: DRAWING_TIMELINE_MAX_POINTS_PER_STROKE + 1 },
    (_, index) => ({ x: index % 2, y: 0.5, atMs: Math.min(100, index) }),
  );
  assert.throws(() => parseDrawingTimeline(oversized), /at most 2048 points|between 1 and 2048/);
});

test("the recorder follows undo, redo, branching, and bounded point compaction", () => {
  const recorder = new DrawingTimelineRecorder();
  const [stroke, , shape] = timelineFixture().events;
  assert.ok(stroke && shape);
  recorder.record(stroke);
  recorder.record(shape);
  assert.equal(recorder.eventCount, 2);
  assert.equal(recorder.undo()?.tool, "star");
  assert.equal(recorder.redo()?.tool, "star");
  recorder.undo();
  recorder.record({
    tool: "line",
    color: "#171814",
    size: 6,
    startedAtMs: 100,
    endedAtMs: 130,
    from: { x: 0.1, y: 0.1 },
    to: { x: 0.9, y: 0.9 },
  });
  assert.equal(recorder.redo(), null);
  assert.equal(recorder.build(0)?.events.at(-1)?.tool, "line");

  const points: TimelinePoint[] = Array.from(
    { length: DRAWING_TIMELINE_MAX_POINTS_PER_STROKE },
    (_, index) => ({
      x: index / DRAWING_TIMELINE_MAX_POINTS_PER_STROKE,
      y: 0.5,
      atMs: index,
    }),
  );
  appendTimelinePoint(points, { x: 1, y: 1, atMs: 3_000 });
  assert.ok(points.length < DRAWING_TIMELINE_MAX_POINTS_PER_STROKE);
  assert.deepEqual(points.at(-1), { x: 1, y: 1, atMs: 3_000 });
});

test("timeline rendering clips every drawing operation to the shared flag mask", () => {
  const mask = {
    version: "flag-valid-mask-v1",
    polygons: [{ outer: [[0, 0], [150, 0], [150, 180], [0, 180]] }],
  } as const satisfies FlagValidMask;
  const lineTimeline = parseDrawingTimeline({
    version: "drawing-timeline-v1",
    canvas: { width: 900, height: 540 },
    durationMs: 100,
    events: [{
      tool: "line",
      color: "#171814",
      size: 8,
      startedAtMs: 0,
      endedAtMs: 100,
      from: { x: 0.1, y: 0.5 },
      to: { x: 0.9, y: 0.5 },
    }],
  });
  const operations: string[] = [];
  const context = {
    canvas: { width: 900, height: 540 },
    beginPath: () => operations.push("beginPath"),
    clearRect: () => operations.push("clearRect"),
    clip: (rule: CanvasFillRule) => operations.push(`clip:${rule}`),
    closePath: () => operations.push("closePath"),
    fill: (rule: CanvasFillRule) => operations.push(`fill:${rule}`),
    fillRect: () => operations.push("fillRect"),
    lineTo: () => operations.push("lineTo"),
    moveTo: () => operations.push("moveTo"),
    restore: () => operations.push("restore"),
    save: () => operations.push("save"),
    stroke: () => operations.push("stroke"),
  } as unknown as CanvasRenderingContext2D;

  renderDrawingTimeline(context, lineTimeline, lineTimeline.durationMs, { validMask: mask });

  assert.equal(operations[0], "clearRect");
  assert.equal(operations.includes("fillRect"), false, "masked reset never paints the rectangle");
  assert.equal(
    operations.filter((operation) => operation === "clip:nonzero").length,
    1,
    "the replayed line is clipped before it is stroked",
  );
  assert.ok(operations.indexOf("clip:nonzero") < operations.indexOf("stroke"));
  assert.equal(
    operations.filter((operation) => operation === "fill:nonzero").length,
    2,
    "surface reset and final destination-in sanitation use the same mask path",
  );
});
