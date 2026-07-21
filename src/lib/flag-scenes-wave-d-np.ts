import {
  fixedEllipse,
  fixedGroup,
  fixedPath,
  fixedStar,
  fixedStencil,
  type FlagSceneNode,
  type FlagSymbolPathSegment,
  type FlagSymbolPoint,
} from "@/lib/flag-symbols";
import type { FlagValidMask } from "@/types/game";

/**
 * Geometry is derived from Schedule 1 of the Constitution of Nepal, using
 * AB = 1 and the construction's original x-right/y-up coordinate system.
 * Official consolidated English text (Schedule 1, printed pages 185–187):
 * https://giwmscdnone.gov.np/media/files/Constitution%20of%20Nepal%20%282nd%20amd.%20English%29_xf33zb3.pdf
 * Nepal Law Commission landing page:
 * https://lawcommission.gov.np/content/13437/nepal-s-constitution/
 *
 * Schedule 1 specifies the colour meanings, but not digital colour values.
 * These hex values are the established interoperable screen mappings.
 */
export const NEPAL_SCHEDULE_ONE_OFFICIAL_URL =
  "https://giwmscdnone.gov.np/media/files/Constitution%20of%20Nepal%20%282nd%20amd.%20English%29_xf33zb3.pdf";
export const NEPAL_LAW_COMMISSION_CONSTITUTION_URL =
  "https://lawcommission.gov.np/content/13437/nepal-s-constitution/";

export const NEPAL_CRIMSON = "#dc143c";
export const NEPAL_DEEP_BLUE = "#003893";
export const NEPAL_WHITE = "#ffffff";

export const NEPAL_MOON_VISIBLE_RAY_COUNT = 8;
export const NEPAL_MOON_TOTAL_RAY_COUNT = 16;
export const NEPAL_SUN_RAY_COUNT = 12;

const DESIGN_WIDTH = 300;
const DESIGN_HEIGHT = 180;
const SQRT_TWO = Math.SQRT2;
const Q = 1 / SQRT_TWO;
const FLAG_HEIGHT = 4 / 3;

// Schedule 1 construction lengths, all expressed as a fraction of AB.
const MN = 5 / 16 - Q / 4;
const LN = 23 / 48 - 3 * Q / 8;
const MQ = Math.sqrt(609 - 366 * SQRT_TWO) / 48;
const TN = MN ** 2 / (2 * LN);
const TM = MN - TN;
const TS = Math.sqrt(MN ** 2 - TN ** 2);

// C=(0,0) in this screen-oriented intermediate space. The formulae below
// are the sharp miter intersections obtained by applying the statutory TN
// border while preserving every external angle.
const P = FLAG_HEIGHT - Q;
const UPPER_SLOPE_LENGTH = Math.hypot(1, P);
const outerBoundaryRaw = [
  [-TN, -TN * (P + UPPER_SLOPE_LENGTH)],
  [1 + TN * (1 + UPPER_SLOPE_LENGTH) / P, P + TN],
  [1 - Q + TN * (1 + SQRT_TWO), P + TN],
  [1 + TN * (1 + SQRT_TWO), FLAG_HEIGHT + TN],
  [-TN, FLAG_HEIGHT + TN],
] as const satisfies readonly FlagSymbolPoint[];

const innerBoundaryRaw = [
  [0, 0],
  [1, P],
  [1 - Q, P],
  [1, FLAG_HEIGHT],
  [0, FLAG_HEIGHT],
] as const satisfies readonly FlagSymbolPoint[];

function bounds(points: readonly FlagSymbolPoint[]) {
  return points.reduce(
    (result, [x, y]) => ({
      minX: Math.min(result.minX, x),
      minY: Math.min(result.minY, y),
      maxX: Math.max(result.maxX, x),
      maxY: Math.max(result.maxY, y),
    }),
    { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity },
  );
}

const rawBounds = bounds(outerBoundaryRaw);
const scheduleScale = DESIGN_HEIGHT / (rawBounds.maxY - rawBounds.minY);
const normalizedWidth = (rawBounds.maxX - rawBounds.minX) * scheduleScale;
const normalizedLeft = (DESIGN_WIDTH - normalizedWidth) / 2;

function stable(value: number) {
  return Number(value.toFixed(9));
}

function normalizeRawPoint([x, y]: FlagSymbolPoint): FlagSymbolPoint {
  return [
    stable(normalizedLeft + (x - rawBounds.minX) * scheduleScale),
    stable((y - rawBounds.minY) * scheduleScale),
  ];
}

function normalizeConstructionPoint([x, y]: FlagSymbolPoint): FlagSymbolPoint {
  return normalizeRawPoint([x, FLAG_HEIGHT - y]);
}

function normalizeLength(length: number) {
  return stable(length * scheduleScale);
}

function closedPath(points: readonly FlagSymbolPoint[]): readonly FlagSymbolPathSegment[] {
  const [first, ...rest] = points;
  if (!first) return [];
  return [
    { command: "M", x: first[0], y: first[1] },
    ...rest.map(([x, y]) => ({ command: "L" as const, x, y })),
    { command: "Z" },
  ];
}

const outerBoundary = outerBoundaryRaw.map(normalizeRawPoint);
const innerBoundary = innerBoundaryRaw.map(normalizeRawPoint);

// Schedule 1 points for the crescent, its eight visible rays, and the sun.
const L = [1 / 4, 2 / 3 + Q / 2] as const satisfies FlagSymbolPoint;
const M = [1 / 4, 1 / 2 + 5 * Q / 8] as const satisfies FlagSymbolPoint;
const N = [1 / 4, 3 / 16 + 7 * Q / 8] as const satisfies FlagSymbolPoint;
const T = [1 / 4, N[1] + TN] as const satisfies FlagSymbolPoint;
const W = [1 / 4, Q / 2] as const satisfies FlagSymbolPoint;
const CRESCENT_LEFT = [M[0] - MQ, M[1]] as const satisfies FlagSymbolPoint;
const CRESCENT_RIGHT = [M[0] + MQ, M[1]] as const satisfies FlagSymbolPoint;

const moonOuterCenter = normalizeConstructionPoint(L);
const moonInnerCenter = normalizeConstructionPoint(M);
const moonRayCenter = normalizeConstructionPoint(T);
const sunCenter = normalizeConstructionPoint(W);
const crescentLeft = normalizeConstructionPoint(CRESCENT_LEFT);
const crescentRight = normalizeConstructionPoint(CRESCENT_RIGHT);
const crescentOuterRadius = normalizeLength(LN);
const crescentInnerRadius = normalizeLength(MQ);
const moonDiscRadius = normalizeLength(TM);
const moonRayRadius = normalizeLength(TS);
const sunDiscRadius = normalizeLength(MN);
const sunRayRadius = normalizeLength(LN);

export const nepalScheduleOneGeometry = {
  designWidth: DESIGN_WIDTH,
  designHeight: DESIGN_HEIGHT,
  scale: stable(scheduleScale),
  normalizedWidth: stable(normalizedWidth),
  borderWidth: normalizeLength(TN),
  outerBoundary,
  innerBoundary,
  moon: {
    outerCenter: moonOuterCenter,
    innerCenter: moonInnerCenter,
    crescentLeft,
    crescentRight,
    outerRadius: crescentOuterRadius,
    innerRadius: crescentInnerRadius,
    rayCenter: moonRayCenter,
    discRadius: moonDiscRadius,
    rayRadius: moonRayRadius,
    visibleRayCount: NEPAL_MOON_VISIBLE_RAY_COUNT,
    totalRayCount: NEPAL_MOON_TOTAL_RAY_COUNT,
  },
  sun: {
    center: sunCenter,
    discRadius: sunDiscRadius,
    rayRadius: sunRayRadius,
    rayCount: NEPAL_SUN_RAY_COUNT,
  },
} as const;

/** Includes the complete statutory silhouette, including the deep-blue edge. */
export const nepalValidMask = {
  version: "flag-valid-mask-v1",
  polygons: [{ outer: outerBoundary }],
} as const satisfies FlagValidMask;

const borderPath = [
  ...closedPath(outerBoundary),
  ...closedPath(innerBoundary),
] as const satisfies readonly FlagSymbolPathSegment[];

const crescentPath = [
  { command: "M", x: crescentLeft[0], y: crescentLeft[1] },
  {
    command: "A",
    radiusX: crescentOuterRadius,
    radiusY: crescentOuterRadius,
    rotation: 0,
    largeArc: false,
    sweep: false,
    x: crescentRight[0],
    y: crescentRight[1],
  },
  {
    command: "A",
    radiusX: crescentInnerRadius,
    radiusY: crescentInnerRadius,
    rotation: 0,
    largeArc: false,
    sweep: true,
    x: crescentLeft[0],
    y: crescentLeft[1],
  },
  { command: "Z" },
] as const satisfies readonly FlagSymbolPathSegment[];

const upperMoonRayStencil = fixedStencil("clip", closedPath([
  [0, 0],
  [DESIGN_WIDTH, 0],
  [DESIGN_WIDTH, moonRayCenter[1]],
  [0, moonRayCenter[1]],
]), { id: "np-eight-visible-moon-rays" });

const border = fixedPath(borderPath, NEPAL_DEEP_BLUE, "geometry", {
  fillRule: "evenodd",
  scoringRole: "structural",
  scoringGroup: "np-deep-blue-border",
});

const moon = fixedGroup([
  fixedPath(crescentPath, NEPAL_WHITE, "emblem", {
    scoringRole: "key-emblem",
    scoringGroup: "np-moon-crescent",
  }),
  fixedStar(
    moonRayCenter[0],
    moonRayCenter[1],
    moonRayRadius,
    NEPAL_WHITE,
    {
      innerRadius: moonDiscRadius,
      points: NEPAL_MOON_TOTAL_RAY_COUNT,
      rotation: -78.75,
      scoringRole: "key-emblem",
      scoringGroup: "np-moon-rays",
      stencils: [upperMoonRayStencil],
    },
  ),
  fixedEllipse(
    moonRayCenter[0],
    moonRayCenter[1],
    moonDiscRadius,
    moonDiscRadius,
    NEPAL_WHITE,
    "emblem",
    { scoringRole: "key-emblem", scoringGroup: "np-moon-rays" },
  ),
], { id: "np-moon" });

const sun = fixedGroup([
  fixedStar(sunCenter[0], sunCenter[1], sunRayRadius, NEPAL_WHITE, {
    innerRadius: sunDiscRadius,
    points: NEPAL_SUN_RAY_COUNT,
    rotation: -90,
    scoringRole: "key-emblem",
    scoringGroup: "np-twelve-ray-sun",
  }),
  fixedEllipse(
    sunCenter[0],
    sunCenter[1],
    sunDiscRadius,
    sunDiscRadius,
    NEPAL_WHITE,
    "emblem",
    { scoringRole: "key-emblem", scoringGroup: "np-twelve-ray-sun" },
  ),
], { id: "np-sun" });

/**
 * Fixed geometry deliberately excludes the crimson field. The player-owned
 * base remains editable; only the statutory border and white emblems are fixed.
 */
export const nepalSymbols = [border, moon, sun] as const satisfies readonly FlagSceneNode[];
