export type FlagSymbolRole = "emblem" | "geometry";
export type FlagSymbolScoringRole = "structural" | "key-emblem" | "decorative";
export type FlagSymbolColorRef = `region-${number}`;
export type FlagSymbolPoint = readonly [x: number, y: number];
export type FlagSymbolFillRule = "nonzero" | "evenodd";
export type FlagSymbolLineCap = "butt" | "round" | "square";
export type FlagSymbolLineJoin = "bevel" | "round" | "miter";

/**
 * Normalized, absolute SVG path commands. Keeping commands structured avoids
 * evaluating arbitrary SVG strings and gives Canvas, SVG, hit testing, and
 * bounds calculation one canonical source of geometry.
 */
export type FlagSymbolPathSegment =
  | { command: "M"; x: number; y: number }
  | { command: "L"; x: number; y: number }
  | { command: "H"; x: number }
  | { command: "V"; y: number }
  | { command: "C"; control1X: number; control1Y: number; control2X: number; control2Y: number; x: number; y: number }
  | { command: "Q"; controlX: number; controlY: number; x: number; y: number }
  | { command: "A"; radiusX: number; radiusY: number; rotation: number; largeArc: boolean; sweep: boolean; x: number; y: number }
  | { command: "Z" };

export interface FlagSymbolPathGeometry {
  segments: readonly FlagSymbolPathSegment[];
  fillRule?: FlagSymbolFillRule;
  transform?: FlagSymbolTransform;
}

/**
 * Binary scene stencils deliberately share one path representation. `mask`
 * is an alpha-on/alpha-off mask in this first version, so it is equivalent to
 * a clip while rendering; the purpose remains distinct for later asset and
 * scoring pipelines. `valid-mask` is reserved for non-rectangular flag area.
 */
export interface FlagSceneStencil extends FlagSymbolPathGeometry {
  purpose: "clip" | "mask" | "valid-mask";
  id?: string;
}

export interface FlagSymbolTransform {
  translateX?: number;
  translateY?: number;
  rotate?: number;
  scaleX?: number;
  scaleY?: number;
  originX?: number;
  originY?: number;
}

interface FlagFixedSymbolBase {
  color: string;
  colorRef?: FlagSymbolColorRef;
  role: FlagSymbolRole;
  scoringRole: FlagSymbolScoringRole;
  scoringGroup?: string;
  transform?: FlagSymbolTransform;
  stencils?: readonly FlagSceneStencil[];
}

export type FlagFixedSymbol =
  | (FlagFixedSymbolBase & {
      kind: "star";
      x: number;
      y: number;
      radius: number;
      innerRadius: number;
      points: number;
      rotation: number;
    })
  | (FlagFixedSymbolBase & {
      kind: "ellipse";
      x: number;
      y: number;
      radiusX: number;
      radiusY: number;
    })
  | (FlagFixedSymbolBase & {
      kind: "rect";
      x: number;
      y: number;
      width: number;
      height: number;
    })
  | (FlagFixedSymbolBase & {
      kind: "polygon";
      points: readonly FlagSymbolPoint[];
    })
  | (FlagFixedSymbolBase & {
      kind: "polyline";
      points: readonly FlagSymbolPoint[];
      strokeWidth: number;
    })
  | (FlagFixedSymbolBase & {
      kind: "path";
      segments: readonly FlagSymbolPathSegment[];
      fill?: boolean;
      fillRule?: FlagSymbolFillRule;
      strokeWidth?: number;
      lineCap?: FlagSymbolLineCap;
      lineJoin?: FlagSymbolLineJoin;
    });

export interface FlagSymbolGroup {
  kind: "group";
  children: readonly FlagSceneNode[];
  id?: string;
  transform?: FlagSymbolTransform;
  stencils?: readonly FlagSceneStencil[];
}

export interface FlagSymbolRepeat {
  kind: "repeat";
  child: FlagSceneNode;
  transforms: readonly FlagSymbolTransform[];
  id?: string;
  transform?: FlagSymbolTransform;
  stencils?: readonly FlagSceneStencil[];
}

export type FlagSceneNode = FlagFixedSymbol | FlagSymbolGroup | FlagSymbolRepeat;

export type FlagAffineMatrix = readonly [
  a: number,
  b: number,
  c: number,
  d: number,
  e: number,
  f: number,
];

export interface CompiledFlagSymbol {
  symbol: FlagFixedSymbol;
  matrix: FlagAffineMatrix;
  inverse: FlagAffineMatrix;
  color: string;
  role: FlagSymbolRole;
  scoringRole: FlagSymbolScoringRole;
  scoringGroup: string;
  stencils: readonly CompiledFlagSceneStencil[];
  path?: CompiledFlagPathGeometry;
}

export interface CompiledFlagSceneStencil {
  stencil: FlagSceneStencil;
  matrix: FlagAffineMatrix;
  inverse: FlagAffineMatrix;
  path: CompiledFlagPathGeometry;
}

export interface CompiledFlagPathGeometry {
  segments: readonly FlagSymbolPathSegment[];
  fillRule: FlagSymbolFillRule;
  subpaths: readonly FlattenedFlagSubpath[];
}

interface FlagSymbolOptions {
  colorRef?: FlagSymbolColorRef;
  role?: FlagSymbolRole;
  scoringRole?: FlagSymbolScoringRole;
  scoringGroup?: string;
  transform?: FlagSymbolTransform;
  stencils?: readonly FlagSceneStencil[];
}

const HEX_COLOR = /^#[0-9a-f]{6}$/i;
/** Reviewed flag-scene-v2 budget for locally manifested complex emblems. */
const MAX_FIXED_SYMBOLS = 512;
const MAX_STAR_POINTS = 64;
const MAX_PATH_POINTS = 8_192;
const MAX_PATH_SEGMENTS = 2_048;
const MAX_SCENE_DEPTH = 12;
const MAX_REPEAT_INSTANCES = 64;
const MAX_STENCILS_PER_NODE = 8;
const MAX_ABS_COORDINATE = 10_000;
const MAX_STROKE_WIDTH = 600;
const COLOR_REF = /^region-[1-9][0-9]*$/;
const SEMANTIC_ID = /^[a-z0-9][a-z0-9._:-]{0,63}$/i;

function defaultScoringRole(role: FlagSymbolRole): FlagSymbolScoringRole {
  return role === "geometry" ? "structural" : "key-emblem";
}

function symbolMetadata(
  role: FlagSymbolRole,
  options: Omit<FlagSymbolOptions, "role">,
) {
  return {
    role,
    scoringRole: options.scoringRole ?? defaultScoringRole(role),
    ...(options.colorRef ? { colorRef: options.colorRef } : {}),
    ...(options.scoringGroup ? { scoringGroup: options.scoringGroup } : {}),
    ...(options.transform ? { transform: options.transform } : {}),
    ...(options.stencils ? { stencils: options.stencils } : {}),
  };
}

export function fixedStar(
  x: number,
  y: number,
  radius: number,
  color: string,
  options: {
    innerRadius?: number;
    points?: number;
    rotation?: number;
    role?: FlagSymbolRole;
    colorRef?: FlagSymbolColorRef;
    scoringRole?: FlagSymbolScoringRole;
    scoringGroup?: string;
    transform?: FlagSymbolTransform;
    stencils?: readonly FlagSceneStencil[];
  } = {},
): FlagFixedSymbol {
  const role = options.role ?? "emblem";
  return {
    kind: "star",
    x,
    y,
    radius,
    innerRadius: options.innerRadius ?? radius * 0.382,
    points: options.points ?? 5,
    rotation: options.rotation ?? -90,
    color,
    ...symbolMetadata(role, options),
  };
}

export function fixedEllipse(
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
  color: string,
  role: FlagSymbolRole = "emblem",
  options: Omit<FlagSymbolOptions, "role"> = {},
): FlagFixedSymbol {
  return { kind: "ellipse", x, y, radiusX, radiusY, color, ...symbolMetadata(role, options) };
}

export function fixedRect(
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
  role: FlagSymbolRole = "geometry",
  options: Omit<FlagSymbolOptions, "role"> = {},
): FlagFixedSymbol {
  return { kind: "rect", x, y, width, height, color, ...symbolMetadata(role, options) };
}

export function fixedPolygon(
  points: readonly FlagSymbolPoint[],
  color: string,
  role: FlagSymbolRole = "emblem",
  options: Omit<FlagSymbolOptions, "role"> = {},
): FlagFixedSymbol {
  return { kind: "polygon", points, color, ...symbolMetadata(role, options) };
}

export function fixedPolyline(
  points: readonly FlagSymbolPoint[],
  strokeWidth: number,
  color: string,
  role: FlagSymbolRole = "emblem",
  options: Omit<FlagSymbolOptions, "role"> = {},
): FlagFixedSymbol {
  return { kind: "polyline", points, strokeWidth, color, ...symbolMetadata(role, options) };
}

export function fixedPath(
  segments: readonly FlagSymbolPathSegment[],
  color: string,
  role: FlagSymbolRole = "emblem",
  options: Omit<FlagSymbolOptions, "role"> & {
    fill?: boolean;
    fillRule?: FlagSymbolFillRule;
    strokeWidth?: number;
    lineCap?: FlagSymbolLineCap;
    lineJoin?: FlagSymbolLineJoin;
  } = {},
): FlagFixedSymbol {
  const {
    fill,
    fillRule,
    strokeWidth,
    lineCap,
    lineJoin,
    ...metadata
  } = options;
  return {
    kind: "path",
    segments,
    color,
    ...(fill === undefined ? {} : { fill }),
    ...(fillRule ? { fillRule } : {}),
    ...(strokeWidth === undefined ? {} : { strokeWidth }),
    ...(lineCap ? { lineCap } : {}),
    ...(lineJoin ? { lineJoin } : {}),
    ...symbolMetadata(role, metadata),
  };
}

export function fixedStencil(
  purpose: FlagSceneStencil["purpose"],
  segments: readonly FlagSymbolPathSegment[],
  options: Omit<FlagSceneStencil, "purpose" | "segments"> = {},
): FlagSceneStencil {
  return { purpose, segments, ...options };
}

export function fixedGroup(
  children: readonly FlagSceneNode[],
  options: {
    id?: string;
    transform?: FlagSymbolTransform;
    stencils?: readonly FlagSceneStencil[];
  } = {},
): FlagSymbolGroup {
  return { kind: "group", children, ...options };
}

export function fixedRepeat(
  child: FlagSceneNode,
  transforms: readonly FlagSymbolTransform[],
  options: {
    id?: string;
    transform?: FlagSymbolTransform;
    stencils?: readonly FlagSceneStencil[];
  } = {},
): FlagSymbolRepeat {
  return { kind: "repeat", child, transforms, ...options };
}

export function fixedStarPoints(symbol: Extract<FlagFixedSymbol, { kind: "star" }>) {
  const vertices: FlagSymbolPoint[] = [];
  const step = Math.PI / symbol.points;
  const rotation = (symbol.rotation * Math.PI) / 180;
  for (let index = 0; index < symbol.points * 2; index += 1) {
    const radius = index % 2 === 0 ? symbol.radius : symbol.innerRadius;
    const angle = rotation + index * step;
    vertices.push([
      symbol.x + Math.cos(angle) * radius,
      symbol.y + Math.sin(angle) * radius,
    ]);
  }
  return vertices;
}

function finiteCoordinate(value: number) {
  return Number.isFinite(value) && Math.abs(value) <= MAX_ABS_COORDINATE;
}

function segmentNumbers(segment: FlagSymbolPathSegment) {
  if (segment.command === "Z") return [];
  if (segment.command === "H") return [segment.x];
  if (segment.command === "V") return [segment.y];
  if (segment.command === "C") {
    return [
      segment.control1X,
      segment.control1Y,
      segment.control2X,
      segment.control2Y,
      segment.x,
      segment.y,
    ];
  }
  if (segment.command === "Q") {
    return [segment.controlX, segment.controlY, segment.x, segment.y];
  }
  if (segment.command === "A") {
    return [segment.radiusX, segment.radiusY, segment.rotation, segment.x, segment.y];
  }
  return [segment.x, segment.y];
}

export function validateFlagPathSegments(segments: readonly FlagSymbolPathSegment[]) {
  if (
    !Array.isArray(segments) ||
    segments.length < 2 ||
    segments.length > MAX_PATH_SEGMENTS ||
    segments[0]?.command !== "M"
  ) return false;

  let hasDrawableSegment = false;
  let hasOpenSubpath = false;
  for (const segment of segments) {
    if (!segment || !["M", "L", "H", "V", "C", "Q", "A", "Z"].includes(segment.command)) {
      return false;
    }
    if (!segmentNumbers(segment).every(finiteCoordinate)) return false;
    if (segment.command === "M") {
      hasOpenSubpath = true;
      continue;
    }
    if (segment.command === "Z") {
      if (!hasOpenSubpath) return false;
      hasOpenSubpath = false;
      continue;
    }
    if (!hasOpenSubpath) return false;
    if (segment.command === "A") {
      if (
        segment.radiusX <= 0 ||
        segment.radiusY <= 0 ||
        typeof segment.largeArc !== "boolean" ||
        typeof segment.sweep !== "boolean"
      ) return false;
    }
    hasDrawableSegment = true;
  }
  return hasDrawableSegment;
}

function formatPathNumber(value: number) {
  if (Object.is(value, -0)) return "0";
  return String(value);
}

export function flagPathData(segments: readonly FlagSymbolPathSegment[]) {
  if (!validateFlagPathSegments(segments)) return "";
  return segments.map((segment) => {
    if (segment.command === "Z") return "Z";
    if (segment.command === "H") return `H${formatPathNumber(segment.x)}`;
    if (segment.command === "V") return `V${formatPathNumber(segment.y)}`;
    if (segment.command === "C") {
      return `C${formatPathNumber(segment.control1X)} ${formatPathNumber(segment.control1Y)} ${formatPathNumber(segment.control2X)} ${formatPathNumber(segment.control2Y)} ${formatPathNumber(segment.x)} ${formatPathNumber(segment.y)}`;
    }
    if (segment.command === "Q") {
      return `Q${formatPathNumber(segment.controlX)} ${formatPathNumber(segment.controlY)} ${formatPathNumber(segment.x)} ${formatPathNumber(segment.y)}`;
    }
    if (segment.command === "A") {
      return `A${formatPathNumber(segment.radiusX)} ${formatPathNumber(segment.radiusY)} ${formatPathNumber(segment.rotation)} ${segment.largeArc ? 1 : 0} ${segment.sweep ? 1 : 0} ${formatPathNumber(segment.x)} ${formatPathNumber(segment.y)}`;
    }
    return `${segment.command}${formatPathNumber(segment.x)} ${formatPathNumber(segment.y)}`;
  }).join(" ");
}

export interface FlattenedFlagSubpath {
  points: FlagSymbolPoint[];
  closed: boolean;
}

interface ArcCenterParameters {
  centerX: number;
  centerY: number;
  radiusX: number;
  radiusY: number;
  rotation: number;
  startAngle: number;
  deltaAngle: number;
}

function vectorAngle(ux: number, uy: number, vx: number, vy: number) {
  const magnitude = Math.hypot(ux, uy) * Math.hypot(vx, vy);
  if (magnitude === 0) return 0;
  const cosine = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / magnitude));
  const angle = Math.acos(cosine);
  return ux * vy - uy * vx < 0 ? -angle : angle;
}

function arcCenterParameters(
  start: FlagSymbolPoint,
  segment: Extract<FlagSymbolPathSegment, { command: "A" }>,
): ArcCenterParameters | null {
  const end: FlagSymbolPoint = [segment.x, segment.y];
  if (start[0] === end[0] && start[1] === end[1]) return null;

  const rotation = (segment.rotation * Math.PI) / 180;
  const cosine = Math.cos(rotation);
  const sine = Math.sin(rotation);
  const halfX = (start[0] - end[0]) / 2;
  const halfY = (start[1] - end[1]) / 2;
  const rotatedX = cosine * halfX + sine * halfY;
  const rotatedY = -sine * halfX + cosine * halfY;
  let radiusX = Math.abs(segment.radiusX);
  let radiusY = Math.abs(segment.radiusY);
  const radiusScale = (rotatedX ** 2) / (radiusX ** 2) + (rotatedY ** 2) / (radiusY ** 2);
  if (radiusScale > 1) {
    const scale = Math.sqrt(radiusScale);
    radiusX *= scale;
    radiusY *= scale;
  }

  const numerator = Math.max(
    0,
    radiusX ** 2 * radiusY ** 2 - radiusX ** 2 * rotatedY ** 2 - radiusY ** 2 * rotatedX ** 2,
  );
  const denominator = radiusX ** 2 * rotatedY ** 2 + radiusY ** 2 * rotatedX ** 2;
  const direction = segment.largeArc === segment.sweep ? -1 : 1;
  const factor = denominator === 0 ? 0 : direction * Math.sqrt(numerator / denominator);
  const centerRotatedX = factor * ((radiusX * rotatedY) / radiusY);
  const centerRotatedY = factor * (-(radiusY * rotatedX) / radiusX);
  const centerX = cosine * centerRotatedX - sine * centerRotatedY + (start[0] + end[0]) / 2;
  const centerY = sine * centerRotatedX + cosine * centerRotatedY + (start[1] + end[1]) / 2;
  const startVectorX = (rotatedX - centerRotatedX) / radiusX;
  const startVectorY = (rotatedY - centerRotatedY) / radiusY;
  const endVectorX = (-rotatedX - centerRotatedX) / radiusX;
  const endVectorY = (-rotatedY - centerRotatedY) / radiusY;
  const startAngle = vectorAngle(1, 0, startVectorX, startVectorY);
  let deltaAngle = vectorAngle(startVectorX, startVectorY, endVectorX, endVectorY);
  if (!segment.sweep && deltaAngle > 0) deltaAngle -= Math.PI * 2;
  if (segment.sweep && deltaAngle < 0) deltaAngle += Math.PI * 2;
  return { centerX, centerY, radiusX, radiusY, rotation, startAngle, deltaAngle };
}

function pointOnArc(parameters: ArcCenterParameters, angle: number): FlagSymbolPoint {
  const cosine = Math.cos(parameters.rotation);
  const sine = Math.sin(parameters.rotation);
  const ellipseX = parameters.radiusX * Math.cos(angle);
  const ellipseY = parameters.radiusY * Math.sin(angle);
  return [
    parameters.centerX + cosine * ellipseX - sine * ellipseY,
    parameters.centerY + sine * ellipseX + cosine * ellipseY,
  ];
}

function flattenFlagPath(segments: readonly FlagSymbolPathSegment[]) {
  if (!validateFlagPathSegments(segments)) return [] as FlattenedFlagSubpath[];
  const subpaths: FlattenedFlagSubpath[] = [];
  let current: FlagSymbolPoint = [0, 0];
  let currentSubpath: FlattenedFlagSubpath | null = null;

  const appendCurve = (pointAt: (position: number) => FlagSymbolPoint, steps: number) => {
    for (let index = 1; index <= steps; index += 1) {
      currentSubpath?.points.push(pointAt(index / steps));
    }
  };

  for (const segment of segments) {
    if (segment.command === "M") {
      current = [segment.x, segment.y];
      currentSubpath = { points: [current], closed: false };
      subpaths.push(currentSubpath);
    } else if (segment.command === "L") {
      current = [segment.x, segment.y];
      currentSubpath?.points.push(current);
    } else if (segment.command === "H") {
      current = [segment.x, current[1]];
      currentSubpath?.points.push(current);
    } else if (segment.command === "V") {
      current = [current[0], segment.y];
      currentSubpath?.points.push(current);
    } else if (segment.command === "C") {
      const start = current;
      appendCurve((position) => {
        const inverse = 1 - position;
        return [
          inverse ** 3 * start[0] + 3 * inverse ** 2 * position * segment.control1X + 3 * inverse * position ** 2 * segment.control2X + position ** 3 * segment.x,
          inverse ** 3 * start[1] + 3 * inverse ** 2 * position * segment.control1Y + 3 * inverse * position ** 2 * segment.control2Y + position ** 3 * segment.y,
        ];
      }, 24);
      current = [segment.x, segment.y];
    } else if (segment.command === "Q") {
      const start = current;
      appendCurve((position) => {
        const inverse = 1 - position;
        return [
          inverse ** 2 * start[0] + 2 * inverse * position * segment.controlX + position ** 2 * segment.x,
          inverse ** 2 * start[1] + 2 * inverse * position * segment.controlY + position ** 2 * segment.y,
        ];
      }, 20);
      current = [segment.x, segment.y];
    } else if (segment.command === "A") {
      const parameters = arcCenterParameters(current, segment);
      if (parameters) {
        const steps = Math.max(8, Math.ceil(Math.abs(parameters.deltaAngle) / (Math.PI / 24)));
        appendCurve(
          (position) => pointOnArc(
            parameters,
            parameters.startAngle + parameters.deltaAngle * position,
          ),
          steps,
        );
      } else {
        currentSubpath?.points.push([segment.x, segment.y]);
      }
      current = [segment.x, segment.y];
    } else if (segment.command === "Z" && currentSubpath) {
      currentSubpath.closed = true;
      current = currentSubpath.points[0] ?? current;
    }
  }
  return subpaths;
}

function pathHasFillArea(segments: readonly FlagSymbolPathSegment[]) {
  return flattenFlagPath(segments).some(({ points }) => {
    if (points.length < 3) return false;
    let doubleArea = 0;
    for (let index = 0; index < points.length; index += 1) {
      const [startX, startY] = points[index]!;
      const [endX, endY] = points[(index + 1) % points.length]!;
      doubleArea += startX * endY - endX * startY;
    }
    return Math.abs(doubleArea) > 1e-6;
  });
}

function compileFlagPathGeometry(
  segments: readonly FlagSymbolPathSegment[],
  fillRule: FlagSymbolFillRule = "nonzero",
): CompiledFlagPathGeometry {
  return { segments, fillRule, subpaths: flattenFlagPath(segments) };
}

function pointInPolygon(x: number, y: number, points: readonly FlagSymbolPoint[]) {
  let inside = false;
  for (let index = 0, previous = points.length - 1; index < points.length; previous = index++) {
    const [currentX, currentY] = points[index]!;
    const [previousX, previousY] = points[previous]!;
    const crosses = (currentY > y) !== (previousY > y) &&
      x < ((previousX - currentX) * (y - currentY)) / (previousY - currentY) + currentX;
    if (crosses) inside = !inside;
  }
  return inside;
}

function windingNumber(x: number, y: number, points: readonly FlagSymbolPoint[]) {
  let winding = 0;
  for (let index = 0; index < points.length; index += 1) {
    const [startX, startY] = points[index]!;
    const [endX, endY] = points[(index + 1) % points.length]!;
    const side = (endX - startX) * (y - startY) - (x - startX) * (endY - startY);
    if (startY <= y && endY > y && side > 0) winding += 1;
    if (startY > y && endY <= y && side < 0) winding -= 1;
  }
  return winding;
}

function distanceToSegment(
  x: number,
  y: number,
  [startX, startY]: FlagSymbolPoint,
  [endX, endY]: FlagSymbolPoint,
) {
  const deltaX = endX - startX;
  const deltaY = endY - startY;
  const lengthSquared = deltaX * deltaX + deltaY * deltaY;
  if (lengthSquared === 0) return Math.hypot(x - startX, y - startY);
  const position = Math.max(
    0,
    Math.min(1, ((x - startX) * deltaX + (y - startY) * deltaY) / lengthSquared),
  );
  return Math.hypot(x - (startX + position * deltaX), y - (startY + position * deltaY));
}

function pathFillContains(
  segments: readonly FlagSymbolPathSegment[],
  fillRule: FlagSymbolFillRule,
  x: number,
  y: number,
) {
  return flattenedPathFillContains(flattenFlagPath(segments), fillRule, x, y);
}

function flattenedPathFillContains(
  source: readonly FlattenedFlagSubpath[],
  fillRule: FlagSymbolFillRule,
  x: number,
  y: number,
) {
  const subpaths = source.filter(({ points }) => points.length >= 3);
  if (fillRule === "evenodd") {
    return subpaths.reduce(
      (inside, subpath) => pointInPolygon(x, y, subpath.points) ? !inside : inside,
      false,
    );
  }
  return subpaths.reduce(
    (winding, subpath) => winding + windingNumber(x, y, subpath.points),
    0,
  ) !== 0;
}

function pathStrokeContains(
  segments: readonly FlagSymbolPathSegment[],
  strokeWidth: number,
  x: number,
  y: number,
) {
  return flattenedPathStrokeContains(flattenFlagPath(segments), strokeWidth, x, y);
}

function flattenedPathStrokeContains(
  subpaths: readonly FlattenedFlagSubpath[],
  strokeWidth: number,
  x: number,
  y: number,
) {
  return subpaths.some(({ points, closed }) => {
    const edges = points.slice(1).some((point, index) =>
      distanceToSegment(x, y, points[index]!, point) <= strokeWidth / 2,
    );
    if (edges || !closed || points.length < 2) return edges;
    return distanceToSegment(x, y, points.at(-1)!, points[0]!) <= strokeWidth / 2;
  });
}

export function fixedSymbolContains(symbol: FlagFixedSymbol, x: number, y: number) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  if (symbol.kind === "star") return pointInPolygon(x, y, fixedStarPoints(symbol));
  if (symbol.kind === "ellipse") {
    return ((x - symbol.x) / symbol.radiusX) ** 2 + ((y - symbol.y) / symbol.radiusY) ** 2 <= 1;
  }
  if (symbol.kind === "rect") {
    return x >= symbol.x && x <= symbol.x + symbol.width &&
      y >= symbol.y && y <= symbol.y + symbol.height;
  }
  if (symbol.kind === "polygon") return pointInPolygon(x, y, symbol.points);
  if (symbol.kind === "polyline") {
    return symbol.points.slice(1).some((point, index) =>
      distanceToSegment(x, y, symbol.points[index]!, point) <= symbol.strokeWidth / 2,
    );
  }
  const fillHit = symbol.fill !== false && pathFillContains(
    symbol.segments,
    symbol.fillRule ?? "nonzero",
    x,
    y,
  );
  return fillHit || (
    symbol.strokeWidth !== undefined &&
    pathStrokeContains(symbol.segments, symbol.strokeWidth, x, y)
  );
}

const IDENTITY_MATRIX: FlagAffineMatrix = [1, 0, 0, 1, 0, 0];

function multiplyMatrix(
  left: FlagAffineMatrix,
  right: FlagAffineMatrix,
): FlagAffineMatrix {
  return [
    left[0] * right[0] + left[2] * right[1],
    left[1] * right[0] + left[3] * right[1],
    left[0] * right[2] + left[2] * right[3],
    left[1] * right[2] + left[3] * right[3],
    left[0] * right[4] + left[2] * right[5] + left[4],
    left[1] * right[4] + left[3] * right[5] + left[5],
  ];
}

function translationMatrix(x: number, y: number): FlagAffineMatrix {
  return [1, 0, 0, 1, x, y];
}

export function flagTransformMatrix(transform?: FlagSymbolTransform): FlagAffineMatrix {
  if (!transform) return IDENTITY_MATRIX;
  const translateX = transform.translateX ?? 0;
  const translateY = transform.translateY ?? 0;
  const originX = transform.originX ?? 0;
  const originY = transform.originY ?? 0;
  const scaleX = transform.scaleX ?? 1;
  const scaleY = transform.scaleY ?? scaleX;
  const radians = ((transform.rotate ?? 0) * Math.PI) / 180;
  const rotationScale: FlagAffineMatrix = [
    Math.cos(radians) * scaleX,
    Math.sin(radians) * scaleX,
    -Math.sin(radians) * scaleY,
    Math.cos(radians) * scaleY,
    0,
    0,
  ];
  return multiplyMatrix(
    translationMatrix(translateX + originX, translateY + originY),
    multiplyMatrix(rotationScale, translationMatrix(-originX, -originY)),
  );
}

function invertMatrix(matrix: FlagAffineMatrix): FlagAffineMatrix | null {
  const determinant = matrix[0] * matrix[3] - matrix[1] * matrix[2];
  if (!Number.isFinite(determinant) || Math.abs(determinant) < 1e-9) return null;
  return [
    matrix[3] / determinant,
    -matrix[1] / determinant,
    -matrix[2] / determinant,
    matrix[0] / determinant,
    (matrix[2] * matrix[5] - matrix[3] * matrix[4]) / determinant,
    (matrix[1] * matrix[4] - matrix[0] * matrix[5]) / determinant,
  ];
}

export function transformFlagPoint(
  matrix: FlagAffineMatrix,
  point: FlagSymbolPoint,
): FlagSymbolPoint {
  return [
    matrix[0] * point[0] + matrix[2] * point[1] + matrix[4],
    matrix[1] * point[0] + matrix[3] * point[1] + matrix[5],
  ];
}

export function resolveFixedSymbolColor(
  symbol: FlagFixedSymbol,
  regionColors?: Readonly<Record<string, string>>,
) {
  return symbol.colorRef ? regionColors?.[symbol.colorRef] ?? symbol.color : symbol.color;
}

export function compileFixedSymbols(
  nodes: readonly FlagSceneNode[] | undefined,
  regionColors?: Readonly<Record<string, string>>,
) {
  if (!nodes?.length || !validateFixedSymbols(nodes)) return [] as CompiledFlagSymbol[];
  if (
    regionColors &&
    Object.values(regionColors).some((color) => !HEX_COLOR.test(color))
  ) return [] as CompiledFlagSymbol[];
  const compiled: CompiledFlagSymbol[] = [];

  const compileStencils = (
    stencils: readonly FlagSceneStencil[] | undefined,
    parentMatrix: FlagAffineMatrix,
  ) => (stencils ?? []).flatMap((stencil): CompiledFlagSceneStencil[] => {
    const matrix = multiplyMatrix(parentMatrix, flagTransformMatrix(stencil.transform));
    const inverse = invertMatrix(matrix);
    return inverse ? [{
      stencil,
      matrix,
      inverse,
      path: compileFlagPathGeometry(stencil.segments, stencil.fillRule),
    }] : [];
  });

  const visit = (
    node: FlagSceneNode,
    parentMatrix: FlagAffineMatrix,
    path: string,
    inheritedGroup?: string,
    inheritedStencils: readonly CompiledFlagSceneStencil[] = [],
  ) => {
    const nodeMatrix = multiplyMatrix(parentMatrix, flagTransformMatrix(node.transform));
    const stencils = [
      ...inheritedStencils,
      ...compileStencils(node.stencils, nodeMatrix),
    ];
    if (node.kind === "group") {
      const group = node.id ?? inheritedGroup;
      node.children.forEach((child, index) =>
        visit(child, nodeMatrix, `${path}.${index}`, group, stencils));
      return;
    }
    if (node.kind === "repeat") {
      const group = node.id ?? inheritedGroup;
      node.transforms.forEach((transform, index) => {
        visit(
          node.child,
          multiplyMatrix(nodeMatrix, flagTransformMatrix(transform)),
          `${path}.${index}`,
          group,
          stencils,
        );
      });
      return;
    }
    const inverse = invertMatrix(nodeMatrix);
    if (!inverse) return;
    compiled.push({
      symbol: node,
      matrix: nodeMatrix,
      inverse,
      color: resolveFixedSymbolColor(node, regionColors),
      role: node.role,
      scoringRole: node.scoringRole,
      scoringGroup: node.scoringGroup ?? inheritedGroup ?? path,
      stencils,
      ...(node.kind === "path"
        ? { path: compileFlagPathGeometry(node.segments, node.fillRule) }
        : {}),
    });
  };

  nodes.forEach((node, index) => visit(node, IDENTITY_MATRIX, `symbol-${index + 1}`));
  return compiled;
}

export function compiledFixedSymbolContains(
  compiled: CompiledFlagSymbol,
  x: number,
  y: number,
) {
  if (!Number.isFinite(x) || !Number.isFinite(y)) return false;
  const insideStencils = compiled.stencils.every(({ inverse, path }) => {
    const [stencilX, stencilY] = transformFlagPoint(inverse, [x, y]);
    return flattenedPathFillContains(path.subpaths, path.fillRule, stencilX, stencilY);
  });
  if (!insideStencils) return false;
  const [localX, localY] = transformFlagPoint(compiled.inverse, [x, y]);
  if (compiled.symbol.kind === "path" && compiled.path) {
    const fillHit = compiled.symbol.fill !== false && flattenedPathFillContains(
      compiled.path.subpaths,
      compiled.path.fillRule,
      localX,
      localY,
    );
    return fillHit || (
      compiled.symbol.strokeWidth !== undefined &&
      flattenedPathStrokeContains(
        compiled.path.subpaths,
        compiled.symbol.strokeWidth,
        localX,
        localY,
      )
    );
  }
  return fixedSymbolContains(compiled.symbol, localX, localY);
}

/**
 * Pixel renderers call `fixedSymbolAt` hundreds of thousands of times for the
 * same immutable scene. Compiling and validating the scene for every pixel is
 * pure duplicate work, especially for repeated/path-heavy flags. Keep the
 * exported compiler uncached so explicit compiler calls retain their current
 * behaviour, while the hot hit-testing path reuses an equivalent compilation.
 */
const fixedSymbolHitTestCache = new WeakMap<
  readonly FlagSceneNode[],
  Map<string, CachedFixedSymbolScene>
>();

interface CachedFixedSymbolHit {
  compiled: CompiledFlagSymbol;
  bounds: FlagSymbolBounds;
}

interface CachedFixedSymbolScene {
  hits: readonly CachedFixedSymbolHit[];
  cells: readonly (readonly CachedFixedSymbolHit[])[];
}

const HIT_GRID_COLUMNS = 30;
const HIT_GRID_ROWS = 18;
const HIT_GRID_CELL_WIDTH = 300 / HIT_GRID_COLUMNS;
const HIT_GRID_CELL_HEIGHT = 180 / HIT_GRID_ROWS;

function regionColorSignature(regionColors?: Readonly<Record<string, string>>) {
  if (!regionColors) return "";
  return Object.entries(regionColors)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, color]) => `${key}:${color}`)
    .join("|");
}

function cachedCompiledFixedSymbols(
  nodes: readonly FlagSceneNode[],
  regionColors?: Readonly<Record<string, string>>,
) {
  let variants = fixedSymbolHitTestCache.get(nodes);
  if (!variants) {
    variants = new Map<string, CachedFixedSymbolScene>();
    fixedSymbolHitTestCache.set(nodes, variants);
  }
  const signature = regionColorSignature(regionColors);
  const cached = variants.get(signature);
  if (cached) return cached;
  const hits = compileFixedSymbols(nodes, regionColors).map((symbol) => ({
    compiled: symbol,
    bounds: compiledFixedSymbolBounds(symbol),
  }));
  const cells = Array.from(
    { length: HIT_GRID_COLUMNS * HIT_GRID_ROWS },
    () => [] as CachedFixedSymbolHit[],
  );
  for (const hit of hits) {
    const minimumColumn = Math.max(0, Math.min(
      HIT_GRID_COLUMNS - 1,
      Math.floor(hit.bounds.minX / HIT_GRID_CELL_WIDTH),
    ));
    const maximumColumn = Math.max(0, Math.min(
      HIT_GRID_COLUMNS - 1,
      Math.floor(hit.bounds.maxX / HIT_GRID_CELL_WIDTH),
    ));
    const minimumRow = Math.max(0, Math.min(
      HIT_GRID_ROWS - 1,
      Math.floor(hit.bounds.minY / HIT_GRID_CELL_HEIGHT),
    ));
    const maximumRow = Math.max(0, Math.min(
      HIT_GRID_ROWS - 1,
      Math.floor(hit.bounds.maxY / HIT_GRID_CELL_HEIGHT),
    ));
    for (let row = minimumRow; row <= maximumRow; row += 1) {
      for (let column = minimumColumn; column <= maximumColumn; column += 1) {
        cells[row * HIT_GRID_COLUMNS + column]!.push(hit);
      }
    }
  }
  const scene = { hits, cells };
  variants.set(signature, scene);
  return scene;
}

export function fixedSymbolAt(
  nodes: readonly FlagSceneNode[] | undefined,
  xRatio: number,
  yRatio: number,
  regionColors?: Readonly<Record<string, string>>,
) {
  if (!nodes?.length) return null;
  const x = Math.max(0, Math.min(1, xRatio)) * 300;
  const y = Math.max(0, Math.min(1, yRatio)) * 180;
  const scene = cachedCompiledFixedSymbols(nodes, regionColors);
  const column = Math.min(HIT_GRID_COLUMNS - 1, Math.floor(x / HIT_GRID_CELL_WIDTH));
  const row = Math.min(HIT_GRID_ROWS - 1, Math.floor(y / HIT_GRID_CELL_HEIGHT));
  const hits = scene.cells[row * HIT_GRID_COLUMNS + column] ?? scene.hits;
  for (let index = hits.length - 1; index >= 0; index -= 1) {
    const { compiled, bounds } = hits[index]!;
    if (
      x < bounds.minX || x > bounds.maxX ||
      y < bounds.minY || y > bounds.maxY
    ) continue;
    if (compiledFixedSymbolContains(compiled, x, y)) return compiled;
  }
  return null;
}

export function fixedSymbolColorAt(
  symbols: readonly FlagSceneNode[] | undefined,
  xRatio: number,
  yRatio: number,
  regionColors?: Readonly<Record<string, string>>,
) {
  return fixedSymbolAt(symbols, xRatio, yRatio, regionColors)?.color ?? null;
}

export interface FlagSymbolBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function boundsFromPoints(points: readonly FlagSymbolPoint[]): FlagSymbolBounds {
  return points.reduce<FlagSymbolBounds>(
    (bounds, [x, y]) => ({
      minX: Math.min(bounds.minX, x),
      minY: Math.min(bounds.minY, y),
      maxX: Math.max(bounds.maxX, x),
      maxY: Math.max(bounds.maxY, y),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}

function conservativePathPoints(path: CompiledFlagPathGeometry) {
  const points = path.subpaths.flatMap((subpath) => subpath.points);
  let current: FlagSymbolPoint = [0, 0];
  for (const segment of path.segments) {
    if (segment.command === "M" || segment.command === "L") {
      current = [segment.x, segment.y];
    } else if (segment.command === "H") {
      current = [segment.x, current[1]];
    } else if (segment.command === "V") {
      current = [current[0], segment.y];
    } else if (segment.command === "C") {
      points.push(
        [segment.control1X, segment.control1Y],
        [segment.control2X, segment.control2Y],
      );
      current = [segment.x, segment.y];
    } else if (segment.command === "Q") {
      points.push([segment.controlX, segment.controlY]);
      current = [segment.x, segment.y];
    } else if (segment.command === "A") {
      const parameters = arcCenterParameters(current, segment);
      if (parameters) {
        const cosine = Math.cos(parameters.rotation);
        const sine = Math.sin(parameters.rotation);
        const extentX = Math.hypot(parameters.radiusX * cosine, parameters.radiusY * sine);
        const extentY = Math.hypot(parameters.radiusX * sine, parameters.radiusY * cosine);
        points.push(
          [parameters.centerX - extentX, parameters.centerY - extentY],
          [parameters.centerX + extentX, parameters.centerY - extentY],
          [parameters.centerX + extentX, parameters.centerY + extentY],
          [parameters.centerX - extentX, parameters.centerY + extentY],
        );
      }
      current = [segment.x, segment.y];
    }
  }
  return points;
}

function transformedPathBounds(
  path: CompiledFlagPathGeometry,
  matrix: FlagAffineMatrix,
  strokeWidth = 0,
): FlagSymbolBounds | null {
  const points = conservativePathPoints(path)
    .map((point) => transformFlagPoint(matrix, point));
  if (points.length === 0) return null;
  const scale = Math.max(
    Math.hypot(matrix[0], matrix[1]),
    Math.hypot(matrix[2], matrix[3]),
  );
  // Control points and a conservative full-ellipse box keep sampled curve
  // extrema from being excluded from semantic scoring windows.
  const padding = strokeWidth > 0 ? (strokeWidth * scale) / 2 + 0.1 : 0.1;
  const bounds = boundsFromPoints(points);
  if (![bounds.minX, bounds.minY, bounds.maxX, bounds.maxY].every(Number.isFinite)) return null;
  return {
    minX: bounds.minX - padding,
    minY: bounds.minY - padding,
    maxX: bounds.maxX + padding,
    maxY: bounds.maxY + padding,
  };
}

function intersectBounds(
  left: FlagSymbolBounds,
  right: FlagSymbolBounds,
): FlagSymbolBounds | null {
  const intersection = {
    minX: Math.max(left.minX, right.minX),
    minY: Math.max(left.minY, right.minY),
    maxX: Math.min(left.maxX, right.maxX),
    maxY: Math.min(left.maxY, right.maxY),
  };
  return intersection.minX <= intersection.maxX && intersection.minY <= intersection.maxY
    ? intersection
    : null;
}

export function compiledFixedSymbolBounds(
  compiled: CompiledFlagSymbol,
): FlagSymbolBounds {
  const { symbol, matrix } = compiled;
  let symbolBounds: FlagSymbolBounds = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
  if (symbol.kind === "ellipse") {
    const [centerX, centerY] = transformFlagPoint(matrix, [symbol.x, symbol.y]);
    const radiusX = Math.hypot(matrix[0] * symbol.radiusX, matrix[2] * symbol.radiusY);
    const radiusY = Math.hypot(matrix[1] * symbol.radiusX, matrix[3] * symbol.radiusY);
    symbolBounds = {
      minX: centerX - radiusX,
      minY: centerY - radiusY,
      maxX: centerX + radiusX,
      maxY: centerY + radiusY,
    };
  } else {
    let points: readonly FlagSymbolPoint[];
    let padding = 0;
    if (symbol.kind === "star") {
      points = fixedStarPoints(symbol);
    } else if (symbol.kind === "rect") {
      points = [
        [symbol.x, symbol.y],
        [symbol.x + symbol.width, symbol.y],
        [symbol.x + symbol.width, symbol.y + symbol.height],
        [symbol.x, symbol.y + symbol.height],
      ];
    } else if (symbol.kind === "path") {
      symbolBounds = transformedPathBounds(
        compiled.path ?? compileFlagPathGeometry(symbol.segments, symbol.fillRule),
        matrix,
        symbol.strokeWidth ?? 0,
      ) ?? { minX: 0, minY: 0, maxX: 0, maxY: 0 };
      points = [];
    } else {
      points = symbol.points;
      if (symbol.kind === "polyline") {
        const scale = Math.max(
          Math.hypot(matrix[0], matrix[1]),
          Math.hypot(matrix[2], matrix[3]),
        );
        padding = (symbol.strokeWidth * scale) / 2;
      }
    }
    if (symbol.kind !== "path") {
      const bounds = boundsFromPoints(points.map((point) => transformFlagPoint(matrix, point)));
      symbolBounds = {
        minX: bounds.minX - padding,
        minY: bounds.minY - padding,
        maxX: bounds.maxX + padding,
        maxY: bounds.maxY + padding,
      };
    }
  }

  for (const { path, matrix: stencilMatrix } of compiled.stencils) {
    const stencilBounds = transformedPathBounds(path, stencilMatrix);
    if (!stencilBounds) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    const intersection = intersectBounds(symbolBounds, stencilBounds);
    if (!intersection) return { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    symbolBounds = intersection;
  }
  return symbolBounds;
}

function tracePolygon(
  context: CanvasRenderingContext2D,
  points: readonly FlagSymbolPoint[],
) {
  const [first, ...rest] = points;
  if (!first) return;
  context.moveTo(first[0], first[1]);
  rest.forEach(([x, y]) => context.lineTo(x, y));
}

export function traceFlagPath(
  context: CanvasRenderingContext2D,
  segments: readonly FlagSymbolPathSegment[],
) {
  if (!validateFlagPathSegments(segments)) return false;
  let current: FlagSymbolPoint = [0, 0];
  for (const segment of segments) {
    if (segment.command === "M") {
      context.moveTo(segment.x, segment.y);
      current = [segment.x, segment.y];
    } else if (segment.command === "L") {
      context.lineTo(segment.x, segment.y);
      current = [segment.x, segment.y];
    } else if (segment.command === "H") {
      context.lineTo(segment.x, current[1]);
      current = [segment.x, current[1]];
    } else if (segment.command === "V") {
      context.lineTo(current[0], segment.y);
      current = [current[0], segment.y];
    } else if (segment.command === "C") {
      context.bezierCurveTo(
        segment.control1X,
        segment.control1Y,
        segment.control2X,
        segment.control2Y,
        segment.x,
        segment.y,
      );
      current = [segment.x, segment.y];
    } else if (segment.command === "Q") {
      context.quadraticCurveTo(segment.controlX, segment.controlY, segment.x, segment.y);
      current = [segment.x, segment.y];
    } else if (segment.command === "A") {
      const parameters = arcCenterParameters(current, segment);
      if (parameters) {
        context.ellipse(
          parameters.centerX,
          parameters.centerY,
          parameters.radiusX,
          parameters.radiusY,
          parameters.rotation,
          parameters.startAngle,
          parameters.startAngle + parameters.deltaAngle,
          parameters.deltaAngle < 0,
        );
      } else {
        context.lineTo(segment.x, segment.y);
      }
      current = [segment.x, segment.y];
    } else {
      context.closePath();
    }
  }
  return true;
}

export function renderFixedSymbols(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  symbols: readonly FlagSceneNode[] | undefined,
  regionColors?: Readonly<Record<string, string>>,
) {
  if (!symbols?.length) return;
  const compiledSymbols = compileFixedSymbols(symbols, regionColors);
  context.save();
  context.scale(width / 300, height / 180);
  for (const compiled of compiledSymbols) {
    const { symbol, matrix, color, stencils } = compiled;
    context.save();
    for (const { stencil, matrix: stencilMatrix, inverse } of stencils) {
      context.transform(...stencilMatrix);
      context.beginPath();
      traceFlagPath(context, stencil.segments);
      context.clip(stencil.fillRule ?? "nonzero");
      context.transform(...inverse);
    }
    context.transform(...matrix);
    context.beginPath();
    if (symbol.kind === "star") {
      tracePolygon(context, fixedStarPoints(symbol));
      context.closePath();
      context.fillStyle = color;
      context.fill();
    } else if (symbol.kind === "ellipse") {
      context.ellipse(symbol.x, symbol.y, symbol.radiusX, symbol.radiusY, 0, 0, Math.PI * 2);
      context.fillStyle = color;
      context.fill();
    } else if (symbol.kind === "rect") {
      context.fillStyle = color;
      context.fillRect(symbol.x, symbol.y, symbol.width, symbol.height);
    } else if (symbol.kind === "polygon") {
      tracePolygon(context, symbol.points);
      context.closePath();
      context.fillStyle = color;
      context.fill();
    } else if (symbol.kind === "polyline") {
      tracePolygon(context, symbol.points);
      context.strokeStyle = color;
      context.lineWidth = symbol.strokeWidth;
      context.lineCap = "round";
      context.lineJoin = "round";
      context.stroke();
    } else {
      traceFlagPath(context, symbol.segments);
      if (symbol.fill !== false) {
        context.fillStyle = color;
        context.fill(symbol.fillRule ?? "nonzero");
      }
      if (symbol.strokeWidth !== undefined) {
        context.strokeStyle = color;
        context.lineWidth = symbol.strokeWidth;
        context.lineCap = symbol.lineCap ?? "round";
        context.lineJoin = symbol.lineJoin ?? "round";
        context.stroke();
      }
    }
    context.restore();
  }
  context.restore();
}

function validTransform(transform: FlagSymbolTransform | undefined) {
  if (transform === undefined) return true;
  if (typeof transform !== "object") return false;
  const values = [
    transform.translateX,
    transform.translateY,
    transform.rotate,
    transform.scaleX,
    transform.scaleY,
    transform.originX,
    transform.originY,
  ].filter((value): value is number => value !== undefined);
  if (!values.every((value) => Number.isFinite(value) && Math.abs(value) <= MAX_ABS_COORDINATE)) {
    return false;
  }
  const matrix = flagTransformMatrix(transform);
  return matrix.every(Number.isFinite) && invertMatrix(matrix) !== null;
}

export function validateFixedSymbols(symbols: readonly FlagSceneNode[] | undefined) {
  if (!symbols) return true;
  if (!Array.isArray(symbols)) return false;
  const validPoint = (point: FlagSymbolPoint) => {
    if (!Array.isArray(point) || point.length !== 2) return false;
    const [x, y] = point;
    return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 300 && y >= 0 && y <= 180;
  };
  const validPositive = (value: number) => Number.isFinite(value) && value > 0;
  let pathPointCount = 0;
  let expandedSymbolCount = 0;
  const activeNodes = new Set<FlagSceneNode>();

  const validStencils = (stencils: readonly FlagSceneStencil[] | undefined) => {
    if (stencils === undefined) return true;
    if (!Array.isArray(stencils) || stencils.length > MAX_STENCILS_PER_NODE) return false;
    return stencils.every((stencil) => {
      if (!stencil || typeof stencil !== "object") return false;
      pathPointCount += Array.isArray(stencil.segments) ? stencil.segments.length : MAX_PATH_POINTS + 1;
      return ["clip", "mask", "valid-mask"].includes(stencil.purpose) &&
        (stencil.id === undefined || (
          typeof stencil.id === "string" && SEMANTIC_ID.test(stencil.id)
        )) &&
        (stencil.fillRule === undefined || stencil.fillRule === "nonzero" || stencil.fillRule === "evenodd") &&
        validTransform(stencil.transform) &&
        Array.isArray(stencil.segments) &&
        validateFlagPathSegments(stencil.segments) &&
        pathHasFillArea(stencil.segments) &&
        pathPointCount <= MAX_PATH_POINTS;
    });
  };

  const visit = (node: FlagSceneNode, depth: number): boolean => {
    if (
      !node ||
      typeof node !== "object" ||
      depth > MAX_SCENE_DEPTH ||
      activeNodes.has(node) ||
      !validTransform(node.transform) ||
      !validStencils(node.stencils)
    ) {
      return false;
    }
    activeNodes.add(node);

    if (node.kind === "group") {
      const valid = Array.isArray(node.children) && node.children.length > 0 &&
        (node.id === undefined || (typeof node.id === "string" && SEMANTIC_ID.test(node.id))) &&
        node.children.every((child) => visit(child, depth + 1));
      activeNodes.delete(node);
      return valid;
    }
    if (node.kind === "repeat") {
      const valid = Array.isArray(node.transforms) && node.transforms.length > 0 &&
        node.transforms.length <= MAX_REPEAT_INSTANCES &&
        (node.id === undefined || (typeof node.id === "string" && SEMANTIC_ID.test(node.id))) &&
        node.transforms.every(validTransform) &&
        node.transforms.every(() => visit(node.child, depth + 1));
      activeNodes.delete(node);
      return valid;
    }

    expandedSymbolCount += 1;
    if (expandedSymbolCount > MAX_FIXED_SYMBOLS) {
      activeNodes.delete(node);
      return false;
    }
    if (
      !["star", "ellipse", "rect", "polygon", "polyline", "path"].includes(node.kind) ||
      typeof node.color !== "string" ||
      !HEX_COLOR.test(node.color) ||
      (node.colorRef !== undefined && (
        typeof node.colorRef !== "string" || !COLOR_REF.test(node.colorRef)
      )) ||
      (node.role !== "emblem" && node.role !== "geometry") ||
      !["structural", "key-emblem", "decorative"].includes(node.scoringRole) ||
      (node.scoringGroup !== undefined && (
        typeof node.scoringGroup !== "string" || !SEMANTIC_ID.test(node.scoringGroup)
      ))
    ) {
      activeNodes.delete(node);
      return false;
    }

    let valid = true;
    if (node.kind === "star") {
      if (
        !validPoint([node.x, node.y]) ||
        !validPositive(node.radius) ||
        !validPositive(node.innerRadius) ||
        !Number.isInteger(node.points) ||
        node.points < 3 ||
        node.points > MAX_STAR_POINTS ||
        !Number.isFinite(node.rotation)
      ) valid = false;
      pathPointCount += node.points * 2;
    } else if (node.kind === "ellipse") {
      valid = validPoint([node.x, node.y]) && validPositive(node.radiusX) && validPositive(node.radiusY);
    } else if (node.kind === "rect") {
      valid = validPoint([node.x, node.y]) && validPositive(node.width) && validPositive(node.height) &&
        node.x + node.width <= 300 && node.y + node.height <= 180;
    } else if (node.kind === "polygon") {
      valid = Array.isArray(node.points) && node.points.length >= 3 && node.points.every(validPoint);
      pathPointCount += Array.isArray(node.points) ? node.points.length : MAX_PATH_POINTS + 1;
    } else if (node.kind === "polyline") {
      valid = Array.isArray(node.points) && node.points.length >= 2 &&
        validPositive(node.strokeWidth) && node.strokeWidth <= MAX_STROKE_WIDTH &&
        node.points.every(validPoint);
      pathPointCount += Array.isArray(node.points) ? node.points.length : MAX_PATH_POINTS + 1;
    } else if (node.kind === "path") {
      const hasFill = node.fill !== false;
      valid = Array.isArray(node.segments) &&
        validateFlagPathSegments(node.segments) &&
        (node.fill === undefined || typeof node.fill === "boolean") &&
        (node.fillRule === undefined || node.fillRule === "nonzero" || node.fillRule === "evenodd") &&
        (node.strokeWidth === undefined || (
          validPositive(node.strokeWidth) && node.strokeWidth <= MAX_STROKE_WIDTH
        )) &&
        (node.lineCap === undefined || ["butt", "round", "square"].includes(node.lineCap)) &&
        (node.lineJoin === undefined || ["bevel", "round", "miter"].includes(node.lineJoin)) &&
        (hasFill || node.strokeWidth !== undefined) &&
        (!hasFill || node.strokeWidth !== undefined || pathHasFillArea(node.segments));
      pathPointCount += Array.isArray(node.segments) ? node.segments.length : MAX_PATH_POINTS + 1;
    } else {
      valid = false;
    }
    activeNodes.delete(node);
    return valid && pathPointCount <= MAX_PATH_POINTS;
  };

  return symbols.length <= MAX_FIXED_SYMBOLS && symbols.every((symbol) => visit(symbol, 1));
}
