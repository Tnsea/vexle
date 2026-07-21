import type {
  FlagMaskPoint,
  FlagMaskPolygon,
  FlagValidMask,
  FlagValidMaskCarrier,
} from "@/types/game";

export const FLAG_VALID_MASK_VERSION = "flag-valid-mask-v1" as const;
export const FLAG_DESIGN_WIDTH = 300;
export const FLAG_DESIGN_HEIGHT = 180;

const MAX_POLYGONS = 128;
const MAX_RINGS_PER_POLYGON = 128;
const MAX_POINTS_PER_RING = 4_096;
const MAX_TOTAL_POINTS = 50_000;
const GEOMETRY_EPSILON = 1e-9;

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== "object") return false;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null;
}

function assertOnlyKeys(
  value: Record<string, unknown>,
  allowed: readonly string[],
  context: string,
) {
  const unexpected = Object.keys(value).filter((key) => !allowed.includes(key));
  if (unexpected.length) {
    throw new TypeError(`${context} contains unsupported fields: ${unexpected.join(", ")}.`);
  }
}

function validatePoint(point: unknown, context: string): asserts point is FlagMaskPoint {
  if (
    !Array.isArray(point) ||
    point.length !== 2 ||
    !Number.isFinite(point[0]) ||
    !Number.isFinite(point[1]) ||
    point[0] < 0 ||
    point[0] > FLAG_DESIGN_WIDTH ||
    point[1] < 0 ||
    point[1] > FLAG_DESIGN_HEIGHT
  ) {
    throw new TypeError(
      `${context} must be a finite [x, y] point inside the 300 x 180 design viewport.`,
    );
  }
}

function signedDoubleArea(ring: readonly FlagMaskPoint[]) {
  let area = 0;
  ring.forEach(([x, y], index) => {
    const [nextX, nextY] = ring[(index + 1) % ring.length]!;
    area += x * nextY - nextX * y;
  });
  return area;
}

function validateRing(value: unknown, context: string): asserts value is readonly FlagMaskPoint[] {
  if (!Array.isArray(value) || value.length < 3 || value.length > MAX_POINTS_PER_RING) {
    throw new TypeError(`${context} must contain between 3 and ${MAX_POINTS_PER_RING} points.`);
  }
  for (let index = 0; index < value.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(value, index)) {
      throw new TypeError(`${context} cannot be sparse.`);
    }
    validatePoint(value[index], `${context}[${index}]`);
  }
  if (Math.abs(signedDoubleArea(value)) <= GEOMETRY_EPSILON) {
    throw new TypeError(`${context} must enclose a non-zero area.`);
  }
}

function validatePolygon(value: unknown, index: number): asserts value is FlagMaskPolygon {
  if (!isPlainObject(value)) {
    throw new TypeError(`Flag valid mask polygon ${index} must be a plain object.`);
  }
  assertOnlyKeys(value, ["outer", "holes"], `Flag valid mask polygon ${index}`);
  validateRing(value.outer, `Flag valid mask polygon ${index} outer ring`);
  if (value.holes === undefined) return;
  if (!Array.isArray(value.holes) || value.holes.length > MAX_RINGS_PER_POLYGON) {
    throw new TypeError(
      `Flag valid mask polygon ${index} holes must contain at most ${MAX_RINGS_PER_POLYGON} rings.`,
    );
  }
  value.holes.forEach((hole, holeIndex) =>
    validateRing(hole, `Flag valid mask polygon ${index} hole ${holeIndex}`)
  );
}

export function validateFlagValidMask(value: unknown): asserts value is FlagValidMask {
  if (!isPlainObject(value) || value.version !== FLAG_VALID_MASK_VERSION) {
    throw new TypeError(`Flag valid mask must use ${FLAG_VALID_MASK_VERSION}.`);
  }
  assertOnlyKeys(value, ["version", "polygons"], "Flag valid mask");
  if (
    !Array.isArray(value.polygons) ||
    value.polygons.length === 0 ||
    value.polygons.length > MAX_POLYGONS
  ) {
    throw new TypeError(`Flag valid mask must contain between 1 and ${MAX_POLYGONS} polygons.`);
  }
  value.polygons.forEach(validatePolygon);
  const polygons = value.polygons as unknown as readonly FlagMaskPolygon[];
  const totalPoints = polygons.reduce(
    (sum, polygon) => sum + polygon.outer.length +
      (polygon.holes ?? []).reduce((holeSum, hole) => holeSum + hole.length, 0),
    0,
  );
  if (totalPoints > MAX_TOTAL_POINTS) {
    throw new TypeError(`Flag valid mask cannot contain more than ${MAX_TOTAL_POINTS} total points.`);
  }
}

export function flagValidMaskFor(value: object): FlagValidMask | null {
  const mask = (value as FlagValidMaskCarrier).validMask;
  if (mask === undefined) return null;
  validateFlagValidMask(mask);
  return mask;
}

function pointOnSegment(
  x: number,
  y: number,
  [startX, startY]: FlagMaskPoint,
  [endX, endY]: FlagMaskPoint,
) {
  const cross = (x - startX) * (endY - startY) - (y - startY) * (endX - startX);
  if (Math.abs(cross) > GEOMETRY_EPSILON) return false;
  return x >= Math.min(startX, endX) - GEOMETRY_EPSILON &&
    x <= Math.max(startX, endX) + GEOMETRY_EPSILON &&
    y >= Math.min(startY, endY) - GEOMETRY_EPSILON &&
    y <= Math.max(startY, endY) + GEOMETRY_EPSILON;
}

function pointInRing(ring: readonly FlagMaskPoint[], x: number, y: number) {
  let inside = false;
  for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
    const start = ring[previous]!;
    const end = ring[index]!;
    if (pointOnSegment(x, y, start, end)) return true;
    const intersects = (start[1] > y) !== (end[1] > y) &&
      x < ((end[0] - start[0]) * (y - start[1])) / (end[1] - start[1]) + start[0];
    if (intersects) inside = !inside;
  }
  return inside;
}

/** True when a design-space point belongs to the union minus polygon holes. */
export function flagValidMaskContains(mask: FlagValidMask | null, x: number, y: number) {
  if (mask === null) {
    return x >= 0 && x <= FLAG_DESIGN_WIDTH && y >= 0 && y <= FLAG_DESIGN_HEIGHT;
  }
  return mask.polygons.some((polygon) =>
    pointInRing(polygon.outer, x, y) &&
    !(polygon.holes ?? []).some((hole) => pointInRing(hole, x, y))
  );
}

function ringSvgPathData(ring: readonly FlagMaskPoint[]) {
  const [first, ...rest] = ring;
  if (!first) return "";
  return `M${first[0]} ${first[1]}${rest.map(([x, y]) => `L${x} ${y}`).join("")}Z`;
}

function orientedRing(ring: readonly FlagMaskPoint[], positive: boolean) {
  return (signedDoubleArea(ring) > 0) === positive ? ring : [...ring].reverse();
}

/**
 * One non-zero SVG path for the complete flag surface. Outer rings are given a
 * shared winding and holes the opposite winding, so overlapping polygons remain
 * a union rather than cancelling each other as they would under even-odd fill.
 */
export function flagValidMaskSvgPathData(mask: FlagValidMask) {
  validateFlagValidMask(mask);
  return mask.polygons.map((polygon) => [
    ringSvgPathData(orientedRing(polygon.outer, true)),
    ...(polygon.holes ?? []).map((hole) => ringSvgPathData(orientedRing(hole, false))),
  ].join("")).join("");
}

/** Convert a pixel-space canvas point to the shared design space before hit testing. */
export function flagValidMaskContainsCanvasPoint(
  mask: FlagValidMask | null,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return false;
  }
  return flagValidMaskContains(
    mask,
    (x / width) * FLAG_DESIGN_WIDTH,
    (y / height) * FLAG_DESIGN_HEIGHT,
  );
}

function traceRing(
  context: CanvasRenderingContext2D,
  ring: readonly FlagMaskPoint[],
  scaleX: number,
  scaleY: number,
  offsetX: number,
  offsetY: number,
) {
  const first = ring[0];
  if (!first) return;
  context.moveTo(offsetX + first[0] * scaleX, offsetY + first[1] * scaleY);
  for (const [x, y] of ring.slice(1)) {
    context.lineTo(offsetX + x * scaleX, offsetY + y * scaleY);
  }
  context.closePath();
}

/** Trace a mask into the current Canvas path at any output size. */
export function traceFlagValidMaskCanvasPath(
  context: CanvasRenderingContext2D,
  mask: FlagValidMask,
  width: number,
  height: number,
  offsetX = 0,
  offsetY = 0,
) {
  validateFlagValidMask(mask);
  const scaleX = width / FLAG_DESIGN_WIDTH;
  const scaleY = height / FLAG_DESIGN_HEIGHT;
  context.beginPath();
  for (const polygon of mask.polygons) {
    traceRing(context, orientedRing(polygon.outer, true), scaleX, scaleY, offsetX, offsetY);
    for (const hole of polygon.holes ?? []) {
      traceRing(context, orientedRing(hole, false), scaleX, scaleY, offsetX, offsetY);
    }
  }
}

/** Restrict subsequent Canvas paint operations to the flag surface. */
export function clipCanvasToFlagValidMask(
  context: CanvasRenderingContext2D,
  mask: FlagValidMask | null,
  width = context.canvas.width,
  height = context.canvas.height,
) {
  if (mask === null) return false;
  traceFlagValidMaskCanvasPath(context, mask, width, height);
  context.clip("nonzero");
  return true;
}

/**
 * Clear a Canvas and paint its usable flag surface. A masked flag therefore
 * starts white inside the silhouette and transparent everywhere else.
 */
export function resetCanvasToFlagSurface(
  context: CanvasRenderingContext2D,
  mask: FlagValidMask | null,
  width = context.canvas.width,
  height = context.canvas.height,
  color = "#ffffff",
) {
  context.clearRect(0, 0, width, height);
  context.save();
  context.fillStyle = color;
  if (mask) {
    traceFlagValidMaskCanvasPath(context, mask, width, height);
    context.fill("nonzero");
  } else {
    context.fillRect(0, 0, width, height);
  }
  context.restore();
}

/**
 * Remove any pixels outside the flag surface, including pixels introduced by
 * putImageData or untrusted stored images (both ignore an active Canvas clip).
 */
export function applyCanvasFlagValidMask(
  context: CanvasRenderingContext2D,
  mask: FlagValidMask | null,
  width = context.canvas.width,
  height = context.canvas.height,
) {
  if (mask === null) return;
  context.save();
  context.globalCompositeOperation = "destination-in";
  context.fillStyle = "#000000";
  traceFlagValidMaskCanvasPath(context, mask, width, height);
  context.fill("nonzero");
  context.restore();
}

/** Draw an image through the same normalized flag silhouette at its destination. */
export function drawImageWithinFlagValidMask(
  context: CanvasRenderingContext2D,
  source: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
  mask: FlagValidMask | null,
) {
  context.save();
  if (mask) {
    traceFlagValidMaskCanvasPath(context, mask, width, height, x, y);
    context.clip("nonzero");
  }
  context.drawImage(source, x, y, width, height);
  context.restore();
}

/** Draw a border inside the valid surface so no stroke leaks outside it. */
export function strokeCanvasFlagSurface(
  context: CanvasRenderingContext2D,
  mask: FlagValidMask | null,
  width = context.canvas.width,
  height = context.canvas.height,
  strokeStyle: string | CanvasGradient | CanvasPattern = "rgba(0, 0, 0, 0.18)",
  lineWidth = 2,
) {
  context.save();
  context.strokeStyle = strokeStyle;
  context.lineWidth = lineWidth;
  if (!mask) {
    context.strokeRect(lineWidth / 2, lineWidth / 2, width - lineWidth, height - lineWidth);
    context.restore();
    return;
  }
  traceFlagValidMaskCanvasPath(context, mask, width, height);
  context.clip("nonzero");
  traceFlagValidMaskCanvasPath(context, mask, width, height);
  context.stroke();
  context.restore();
}

/** Plain, default-normalized data suitable for inclusion in a canonical hash. */
export function canonicalFlagValidMask(mask: FlagValidMask) {
  validateFlagValidMask(mask);
  return {
    coordinateSpace: { height: FLAG_DESIGN_HEIGHT, width: FLAG_DESIGN_WIDTH },
    polygons: mask.polygons.map((polygon) => ({
      holes: (polygon.holes ?? []).map((ring) => ring.map(([x, y]) => [x, y])),
      outer: polygon.outer.map(([x, y]) => [x, y]),
    })),
    version: FLAG_VALID_MASK_VERSION,
  };
}

export function withFlagValidMask<T extends object>(pattern: T, validMask: FlagValidMask) {
  validateFlagValidMask(validMask);
  return { ...pattern, validMask } satisfies T & FlagValidMaskCarrier;
}
