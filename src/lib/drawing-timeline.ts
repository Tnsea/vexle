import type { ShapeTool } from "@/lib/drawing-geometry";
import {
  applyCanvasFlagValidMask,
  clipCanvasToFlagValidMask,
  flagValidMaskContainsCanvasPoint,
  resetCanvasToFlagSurface,
} from "@/lib/flag-valid-mask";
import type { FlagValidMask, Point } from "@/types/game";

export const DRAWING_TIMELINE_VERSION = "drawing-timeline-v1" as const;
export const DRAWING_TIMELINE_CANVAS_WIDTH = 900;
export const DRAWING_TIMELINE_CANVAS_HEIGHT = 540;
export const DRAWING_TIMELINE_MAX_EVENTS = 500;
export const DRAWING_TIMELINE_MAX_POINTS_PER_STROKE = 2_048;
export const DRAWING_TIMELINE_MAX_TOTAL_POINTS = 20_000;
export const DRAWING_TIMELINE_MAX_DURATION_MS = 30 * 60_000;
export const DRAWING_TIMELINE_MAX_JSON_BYTES = 256 * 1_024;

export interface TimelinePoint {
  x: number;
  y: number;
  atMs: number;
}

interface TimelineEventBase {
  startedAtMs: number;
  endedAtMs: number;
  color: string;
  size: number;
}

export interface TimelineStrokeEvent extends TimelineEventBase {
  tool: "brush" | "eraser";
  points: TimelinePoint[];
}

export interface TimelineFillEvent extends TimelineEventBase {
  tool: "fill";
  point: TimelinePoint;
}

export interface TimelineShapeEvent extends TimelineEventBase {
  tool: ShapeTool;
  from: Omit<TimelinePoint, "atMs">;
  to: Omit<TimelinePoint, "atMs">;
}

export interface TimelineClearEvent extends TimelineEventBase {
  tool: "clear";
}

export type DrawingTimelineEvent =
  | TimelineStrokeEvent
  | TimelineFillEvent
  | TimelineShapeEvent
  | TimelineClearEvent;

export interface DrawingTimeline {
  version: typeof DRAWING_TIMELINE_VERSION;
  canvas: {
    width: typeof DRAWING_TIMELINE_CANVAS_WIDTH;
    height: typeof DRAWING_TIMELINE_CANVAS_HEIGHT;
  };
  durationMs: number;
  events: DrawingTimelineEvent[];
}

export class DrawingTimelineValidationError extends Error {}

function fail(message: string): never {
  throw new DrawingTimelineValidationError(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function integer(value: unknown, label: string, minimum: number, maximum: number) {
  if (!Number.isInteger(value) || (value as number) < minimum || (value as number) > maximum) {
    fail(`${label} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value as number;
}

function coordinate(value: unknown, label: string) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0 || value > 1) {
    fail(`${label} must be a normalized coordinate between 0 and 1.`);
  }
  return value;
}

function color(value: unknown, label: string) {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value)) {
    fail(`${label} must be a six-digit hexadecimal colour.`);
  }
  return value.toLowerCase();
}

function parsePoint(
  value: unknown,
  label: string,
  startedAtMs: number,
  endedAtMs: number,
): TimelinePoint {
  if (!isRecord(value)) fail(`${label} must be a point.`);
  return {
    x: coordinate(value.x, `${label}.x`),
    y: coordinate(value.y, `${label}.y`),
    atMs: integer(value.atMs, `${label}.atMs`, startedAtMs, endedAtMs),
  };
}

function parseCoordinatePoint(value: unknown, label: string) {
  if (!isRecord(value)) fail(`${label} must be a point.`);
  return {
    x: coordinate(value.x, `${label}.x`),
    y: coordinate(value.y, `${label}.y`),
  };
}

function rawJsonSize(value: unknown) {
  try {
    return new TextEncoder().encode(JSON.stringify(value)).byteLength;
  } catch {
    fail("The drawing timeline must be JSON serializable.");
  }
}

export function parseDrawingTimeline(value: unknown): DrawingTimeline {
  if (rawJsonSize(value) > DRAWING_TIMELINE_MAX_JSON_BYTES) {
    fail("The drawing timeline is too large.");
  }
  if (!isRecord(value)) fail("The drawing timeline must be an object.");
  if (value.version !== DRAWING_TIMELINE_VERSION) {
    fail("The drawing timeline version is unsupported.");
  }
  if (
    !isRecord(value.canvas) ||
    value.canvas.width !== DRAWING_TIMELINE_CANVAS_WIDTH ||
    value.canvas.height !== DRAWING_TIMELINE_CANVAS_HEIGHT
  ) {
    fail("The drawing timeline canvas does not match the drawing surface.");
  }

  const durationMs = integer(
    value.durationMs,
    "durationMs",
    0,
    DRAWING_TIMELINE_MAX_DURATION_MS,
  );
  if (!Array.isArray(value.events) || value.events.length > DRAWING_TIMELINE_MAX_EVENTS) {
    fail(`events must contain at most ${DRAWING_TIMELINE_MAX_EVENTS} operations.`);
  }

  let previousEnd = 0;
  let totalPoints = 0;
  const events = value.events.map((candidate, eventIndex): DrawingTimelineEvent => {
    const label = `events[${eventIndex}]`;
    if (!isRecord(candidate)) fail(`${label} must be an object.`);
    const startedAtMs = integer(
      candidate.startedAtMs,
      `${label}.startedAtMs`,
      previousEnd,
      durationMs,
    );
    const endedAtMs = integer(
      candidate.endedAtMs,
      `${label}.endedAtMs`,
      startedAtMs,
      durationMs,
    );
    const eventColor = color(candidate.color, `${label}.color`);
    const size = integer(candidate.size, `${label}.size`, 2, 60);
    previousEnd = endedAtMs;

    if (candidate.tool === "brush" || candidate.tool === "eraser") {
      if (
        !Array.isArray(candidate.points) ||
        candidate.points.length < 1 ||
        candidate.points.length > DRAWING_TIMELINE_MAX_POINTS_PER_STROKE
      ) {
        fail(
          `${label}.points must contain between 1 and ${DRAWING_TIMELINE_MAX_POINTS_PER_STROKE} points.`,
        );
      }
      let previousPointTime = startedAtMs;
      const points = candidate.points.map((point, pointIndex) => {
        const parsed = parsePoint(
          point,
          `${label}.points[${pointIndex}]`,
          previousPointTime,
          endedAtMs,
        );
        previousPointTime = parsed.atMs;
        return parsed;
      });
      totalPoints += points.length;
      return {
        tool: candidate.tool,
        color: candidate.tool === "eraser" ? "#ffffff" : eventColor,
        size,
        startedAtMs,
        endedAtMs,
        points,
      };
    }

    if (candidate.tool === "fill") {
      const point = parsePoint(candidate.point, `${label}.point`, startedAtMs, endedAtMs);
      totalPoints += 1;
      return {
        tool: "fill",
        color: eventColor,
        size,
        startedAtMs,
        endedAtMs,
        point,
      };
    }

    if (
      candidate.tool === "rect" ||
      candidate.tool === "circle" ||
      candidate.tool === "line" ||
      candidate.tool === "star"
    ) {
      return {
        tool: candidate.tool,
        color: eventColor,
        size,
        startedAtMs,
        endedAtMs,
        from: parseCoordinatePoint(candidate.from, `${label}.from`),
        to: parseCoordinatePoint(candidate.to, `${label}.to`),
      };
    }

    if (candidate.tool === "clear") {
      return {
        tool: "clear",
        color: eventColor,
        size,
        startedAtMs,
        endedAtMs,
      };
    }

    fail(`${label}.tool is unsupported.`);
  });

  if (totalPoints > DRAWING_TIMELINE_MAX_TOTAL_POINTS) {
    fail(`The drawing timeline may contain at most ${DRAWING_TIMELINE_MAX_TOTAL_POINTS} points.`);
  }

  return {
    version: DRAWING_TIMELINE_VERSION,
    canvas: {
      width: DRAWING_TIMELINE_CANVAS_WIDTH,
      height: DRAWING_TIMELINE_CANVAS_HEIGHT,
    },
    durationMs,
    events,
  };
}

export function normalizeTimelinePoint(point: Point, atMs: number): TimelinePoint {
  return {
    x: Math.min(1, Math.max(0, point.x / DRAWING_TIMELINE_CANVAS_WIDTH)),
    y: Math.min(1, Math.max(0, point.y / DRAWING_TIMELINE_CANVAS_HEIGHT)),
    atMs: Math.min(DRAWING_TIMELINE_MAX_DURATION_MS, Math.max(0, Math.round(atMs))),
  };
}

export function normalizeTimelineCoordinate(point: Point) {
  const normalized = normalizeTimelinePoint(point, 0);
  return { x: normalized.x, y: normalized.y };
}

export function appendTimelinePoint(points: TimelinePoint[], point: TimelinePoint) {
  const previous = points.at(-1);
  if (
    previous &&
    Math.hypot(point.x - previous.x, point.y - previous.y) < 0.0005 &&
    point.atMs - previous.atMs < 16
  ) {
    return;
  }
  if (points.length >= DRAWING_TIMELINE_MAX_POINTS_PER_STROKE) {
    const compacted = points.filter((_, index) => index === 0 || index % 2 === 0);
    points.splice(0, points.length, ...compacted);
  }
  points.push(point);
}

export class DrawingTimelineRecorder {
  private events: DrawingTimelineEvent[] = [];
  private future: DrawingTimelineEvent[] = [];
  private invalidated = false;

  get isAvailable() {
    return !this.invalidated;
  }

  get eventCount() {
    return this.events.length;
  }

  reset(events: readonly DrawingTimelineEvent[] = []) {
    this.events = events.map((event) => structuredClone(event));
    this.future = [];
    this.invalidated = this.events.length > DRAWING_TIMELINE_MAX_EVENTS;
  }

  record(event: DrawingTimelineEvent) {
    if (this.invalidated) return false;
    if (this.events.length >= DRAWING_TIMELINE_MAX_EVENTS) {
      this.invalidated = true;
      this.events = [];
      this.future = [];
      return false;
    }
    this.events.push(structuredClone(event));
    this.future = [];
    return true;
  }

  undo() {
    if (this.invalidated) return null;
    const event = this.events.pop();
    if (!event) return null;
    this.future.push(event);
    return event;
  }

  redo() {
    if (this.invalidated) return null;
    const event = this.future.pop();
    if (!event) return null;
    this.events.push(event);
    return event;
  }

  replaceLast(event: DrawingTimelineEvent) {
    if (this.invalidated || this.events.length === 0) return false;
    this.events[this.events.length - 1] = structuredClone(event);
    return true;
  }

  build(durationMs: number): DrawingTimeline | null {
    if (this.invalidated) return null;
    const eventEnd = this.events.at(-1)?.endedAtMs ?? 0;
    try {
      return parseDrawingTimeline({
        version: DRAWING_TIMELINE_VERSION,
        canvas: {
          width: DRAWING_TIMELINE_CANVAS_WIDTH,
          height: DRAWING_TIMELINE_CANVAS_HEIGHT,
        },
        durationMs: Math.min(
          DRAWING_TIMELINE_MAX_DURATION_MS,
          Math.max(eventEnd, Math.round(durationMs)),
        ),
        events: this.events,
      });
    } catch (error) {
      if (error instanceof DrawingTimelineValidationError) {
        this.invalidated = true;
        this.events = [];
        this.future = [];
        return null;
      }
      throw error;
    }
  }
}

function hexToRgb(colorValue: string) {
  return [
    Number.parseInt(colorValue.slice(1, 3), 16),
    Number.parseInt(colorValue.slice(3, 5), 16),
    Number.parseInt(colorValue.slice(5, 7), 16),
  ];
}

function distance(left: number[], right: number[]) {
  return Math.sqrt(
    (left[0] - right[0]) ** 2 +
      (left[1] - right[1]) ** 2 +
      (left[2] - right[2]) ** 2,
  );
}

function floodFill(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: number[],
  validMask: FlagValidMask | null,
) {
  const { width, height } = context.canvas;
  const image = context.getImageData(0, 0, width, height);
  const { data } = image;
  const startX = Math.min(width - 1, Math.max(0, x));
  const startY = Math.min(height - 1, Math.max(0, y));
  if (!flagValidMaskContainsCanvasPoint(validMask, startX, startY, width, height)) return;
  const pixelAt = (pixelX: number, pixelY: number) => {
    const index = (pixelY * width + pixelX) * 4;
    return [data[index], data[index + 1], data[index + 2]];
  };
  const setPixel = (pixelX: number, pixelY: number) => {
    const index = (pixelY * width + pixelX) * 4;
    data[index] = fill[0];
    data[index + 1] = fill[1];
    data[index + 2] = fill[2];
    data[index + 3] = 255;
  };
  const target = pixelAt(startX, startY);
  if (distance(target, fill) < 8) return;
  const stack = [{ x: startX, y: startY }];
  const seen = new Uint8Array(width * height);
  while (stack.length) {
    const point = stack.pop();
    if (!point) break;
    if (point.x < 0 || point.y < 0 || point.x >= width || point.y >= height) continue;
    if (!flagValidMaskContainsCanvasPoint(validMask, point.x, point.y, width, height)) continue;
    const key = point.y * width + point.x;
    if (seen[key]) continue;
    seen[key] = 1;
    if (distance(pixelAt(point.x, point.y), target) > 34) continue;
    setPixel(point.x, point.y);
    stack.push(
      { x: point.x + 1, y: point.y },
      { x: point.x - 1, y: point.y },
      { x: point.x, y: point.y + 1 },
      { x: point.x, y: point.y - 1 },
    );
  }
  context.putImageData(image, 0, 0);
  applyCanvasFlagValidMask(context, validMask, width, height);
}

function drawStar(
  context: CanvasRenderingContext2D,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
) {
  const x = Math.min(fromX, toX);
  const y = Math.min(fromY, toY);
  const width = Math.abs(toX - fromX);
  const height = Math.abs(toY - fromY);
  const centerX = x + width / 2;
  const centerY = y + height / 2;
  context.beginPath();
  for (let index = 0; index < 10; index += 1) {
    const outer = index % 2 === 0;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    const pointX = centerX + Math.cos(angle) * (width / 2) * (outer ? 1 : 0.42);
    const pointY = centerY + Math.sin(angle) * (height / 2) * (outer ? 1 : 0.42);
    if (index === 0) context.moveTo(pointX, pointY);
    else context.lineTo(pointX, pointY);
  }
  context.closePath();
  context.fill();
}

function eventProgress(event: DrawingTimelineEvent, sourceTimeMs: number) {
  if (event.endedAtMs === event.startedAtMs) return sourceTimeMs >= event.endedAtMs ? 1 : 0;
  return Math.min(
    1,
    Math.max(0, (sourceTimeMs - event.startedAtMs) / (event.endedAtMs - event.startedAtMs)),
  );
}

export function renderDrawingTimeline(
  context: CanvasRenderingContext2D,
  timeline: DrawingTimeline,
  sourceTimeMs: number,
  options: { validMask?: FlagValidMask | null } = {},
) {
  const { width, height } = context.canvas;
  const validMask = options.validMask ?? null;
  const scaleX = width / timeline.canvas.width;
  const scaleY = height / timeline.canvas.height;
  const sizeScale = (scaleX + scaleY) / 2;
  const x = (value: number) => value * width;
  const y = (value: number) => value * height;
  const clampedTime = Math.min(timeline.durationMs, Math.max(0, sourceTimeMs));

  resetCanvasToFlagSurface(context, validMask, width, height);

  for (const event of timeline.events) {
    if (event.startedAtMs > clampedTime) break;
    const progress = eventProgress(event, clampedTime);

    if (event.tool === "clear") {
      if (progress === 1) {
        resetCanvasToFlagSurface(context, validMask, width, height);
      }
      continue;
    }

    if (event.tool === "fill") {
      if (progress === 1) {
        floodFill(
          context,
          Math.round(x(event.point.x)),
          Math.round(y(event.point.y)),
          hexToRgb(event.color),
          validMask,
        );
      }
      continue;
    }

    context.save();
    clipCanvasToFlagValidMask(context, validMask, width, height);
    context.lineCap = "round";
    context.lineJoin = "round";
    context.lineWidth = event.size * sizeScale;
    context.strokeStyle = event.tool === "eraser" ? "#ffffff" : event.color;
    context.fillStyle = event.color;

    if ("points" in event) {
      const visible: Array<{ x: number; y: number }> = [];
      for (let pointIndex = 0; pointIndex < event.points.length; pointIndex += 1) {
        const point = event.points[pointIndex];
        if (!point) continue;
        if (point.atMs <= clampedTime) {
          visible.push({ x: x(point.x), y: y(point.y) });
          continue;
        }
        const previous = event.points[pointIndex - 1];
        if (previous && clampedTime > previous.atMs) {
          const span = Math.max(1, point.atMs - previous.atMs);
          const partial = (clampedTime - previous.atMs) / span;
          visible.push({
            x: x(previous.x + (point.x - previous.x) * partial),
            y: y(previous.y + (point.y - previous.y) * partial),
          });
        }
        break;
      }
      if (visible.length === 0 && clampedTime >= event.startedAtMs && event.points[0]) {
        visible.push({ x: x(event.points[0].x), y: y(event.points[0].y) });
      }
      if (visible[0]) {
        context.beginPath();
        context.moveTo(visible[0].x, visible[0].y);
        for (const point of visible.slice(1)) context.lineTo(point.x, point.y);
        if (visible.length === 1) context.lineTo(visible[0].x + 0.01, visible[0].y);
        context.stroke();
      }
      context.restore();
      continue;
    }

    const fromX = x(event.from.x);
    const fromY = y(event.from.y);
    const toX = fromX + (x(event.to.x) - fromX) * progress;
    const toY = fromY + (y(event.to.y) - fromY) * progress;
    const left = Math.min(fromX, toX);
    const top = Math.min(fromY, toY);
    const shapeWidth = Math.abs(toX - fromX);
    const shapeHeight = Math.abs(toY - fromY);
    if (event.tool === "rect") context.fillRect(left, top, shapeWidth, shapeHeight);
    if (event.tool === "circle") {
      context.beginPath();
      context.ellipse(
        left + shapeWidth / 2,
        top + shapeHeight / 2,
        shapeWidth / 2,
        shapeHeight / 2,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();
    }
    if (event.tool === "line") {
      context.beginPath();
      context.moveTo(fromX, fromY);
      context.lineTo(toX, toY);
      context.stroke();
    }
    if (event.tool === "star") drawStar(context, fromX, fromY, toX, toY);
    context.restore();
  }
  applyCanvasFlagValidMask(context, validMask, width, height);
}

export function replayPlaybackDuration(timeline: DrawingTimeline) {
  if (timeline.events.length === 0 || timeline.durationMs === 0) return 0;
  return Math.min(10_000, Math.max(4_000, timeline.durationMs));
}

export function replaySourceTime(timeline: DrawingTimeline, playbackTimeMs: number) {
  const playbackDuration = replayPlaybackDuration(timeline);
  if (playbackDuration === 0) return 0;
  return Math.min(
    timeline.durationMs,
    Math.max(0, (playbackTimeMs / playbackDuration) * timeline.durationMs),
  );
}
