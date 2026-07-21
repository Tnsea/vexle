import {
  fixedGroup,
  fixedPath,
  fixedRect,
  fixedRepeat,
  fixedStencil,
  fixedStar,
  type FlagSceneNode,
  type FlagSymbolPathSegment,
  type FlagSymbolPoint,
  type FlagSymbolTransform,
} from "@/lib/flag-symbols";

const HORIZONTAL_PROJECTION = 300 / 270;

function ellipsePath(
  centerX: number,
  centerY: number,
  radiusX: number,
  radiusY: number,
): readonly FlagSymbolPathSegment[] {
  return [
    { command: "M", x: centerX + radiusX, y: centerY },
    {
      command: "A",
      radiusX,
      radiusY,
      rotation: 0,
      largeArc: true,
      sweep: true,
      x: centerX - radiusX,
      y: centerY,
    },
    {
      command: "A",
      radiusX,
      radiusY,
      rotation: 0,
      largeArc: true,
      sweep: true,
      x: centerX + radiusX,
      y: centerY,
    },
    { command: "Z" },
  ];
}

function crescentPath(
  outer: readonly [centerX: number, centerY: number, radiusX: number, radiusY: number],
  inner: readonly [centerX: number, centerY: number, radiusX: number, radiusY: number],
) {
  return [...ellipsePath(...outer), ...ellipsePath(...inner)] as const;
}

const US_BLUE = "#3c3b6e";
const US_STRIPE_HEIGHT = 180 / 13;
const US_CANTON_WIDTH = 120;
const US_CANTON_HEIGHT = US_STRIPE_HEIGHT * 7;
const US_STAR_RADIUS = 180 * 0.0308;

function usStarTransforms(): FlagSymbolTransform[] {
  const transforms: FlagSymbolTransform[] = [];
  for (let row = 0; row < 9; row += 1) {
    const sixStarRow = row % 2 === 0;
    const count = sixStarRow ? 6 : 5;
    for (let column = 0; column < count; column += 1) {
      transforms.push({
        translateX: sixStarRow
          ? (column * 2 + 1) * (US_CANTON_WIDTH / 12)
          : (column + 1) * (US_CANTON_WIDTH / 6),
        translateY: (row + 1) * (US_CANTON_HEIGHT / 10),
      });
    }
  }
  return transforms;
}

export const unitedStatesSymbols = [
  fixedRepeat(
    fixedRect(0, 0, 300, US_STRIPE_HEIGHT, "#ffffff", "geometry", {
      scoringRole: "structural",
    }),
    Array.from({ length: 6 }, (_, index) => ({
      translateY: (index * 2 + 1) * US_STRIPE_HEIGHT,
    })),
    { id: "us-six-white-stripes" },
  ),
  fixedRect(0, 0, US_CANTON_WIDTH, US_CANTON_HEIGHT, US_BLUE, "geometry", {
    colorRef: "region-3",
    scoringRole: "structural",
    scoringGroup: "us-canton",
  }),
  fixedRepeat(
    fixedStar(0, 0, US_STAR_RADIUS, "#ffffff", {
      rotation: -90,
      scoringRole: "key-emblem",
    }),
    usStarTransforms(),
    { id: "us-fifty-stars" },
  ),
] as const satisfies readonly FlagSceneNode[];

const CHINA_STAR_CENTRES = [
  [100, 18],
  [120, 36],
  [120, 63],
  [100, 81],
] as const satisfies readonly FlagSymbolPoint[];

export const chinaSymbols = [
  fixedGroup([
    fixedStar(50, 45, 27, "#ffde00", {
      rotation: -90,
      scoringRole: "key-emblem",
    }),
    fixedRepeat(
      fixedStar(0, 0, 9, "#ffde00", {
        rotation: 0,
        scoringRole: "key-emblem",
      }),
      CHINA_STAR_CENTRES.map(([x, y]) => ({
        translateX: x,
        translateY: y,
        rotate: Math.atan2(45 - y, 50 - x) * (180 / Math.PI),
      })),
    ),
  ], { id: "cn-five-stars" }),
] as const satisfies readonly FlagSceneNode[];

const TURKIYE_OUTER_CENTER = [100, 90] as const;
const TURKIYE_OUTER_RADIUS = [50, 45] as const;
const TURKIYE_INNER_CENTER = [112.5, 90] as const;
const TURKIYE_INNER_RADIUS = [40, 36] as const;
const TURKIYE_STAR_RADIUS = 22.5;
const TURKIYE_STAR_CENTER_X = (
  (TURKIYE_INNER_CENTER[0] / HORIZONTAL_PROJECTION) -
  TURKIYE_INNER_RADIUS[0] / HORIZONTAL_PROJECTION +
  180 / 3 +
  TURKIYE_STAR_RADIUS
) * HORIZONTAL_PROJECTION;

export const turkiyeSymbols = [
  fixedGroup([
    fixedPath(
      crescentPath(
        [...TURKIYE_OUTER_CENTER, ...TURKIYE_OUTER_RADIUS],
        [...TURKIYE_INNER_CENTER, ...TURKIYE_INNER_RADIUS],
      ),
      "#ffffff",
      "emblem",
      {
        fillRule: "evenodd",
        stencils: [fixedStencil(
          "clip",
          ellipsePath(
            ...TURKIYE_OUTER_CENTER,
            ...TURKIYE_OUTER_RADIUS,
          ),
          { id: "tr-crescent-outer" },
        )],
        scoringRole: "key-emblem",
        scoringGroup: "tr-crescent",
      },
    ),
    fixedStar(TURKIYE_STAR_CENTER_X, 90, TURKIYE_STAR_RADIUS, "#ffffff", {
      rotation: 180,
      scoringRole: "key-emblem",
      scoringGroup: "tr-star",
    }),
  ], { id: "tr-crescent-star" }),
] as const satisfies readonly FlagSceneNode[];

const PAKISTAN_FLAG_HEIGHT = 180;
const PAKISTAN_GREEN_WIDTH = 225;
const PAKISTAN_DIAGONAL_LENGTH = Math.hypot(PAKISTAN_GREEN_WIDTH, PAKISTAN_FLAG_HEIGHT);
const PAKISTAN_DIAGONAL_UNIT = [
  PAKISTAN_GREEN_WIDTH / PAKISTAN_DIAGONAL_LENGTH,
  -PAKISTAN_FLAG_HEIGHT / PAKISTAN_DIAGONAL_LENGTH,
] as const;
const PAKISTAN_OUTER_CENTER = [187.5, 90] as const;
const PAKISTAN_OUTER_RADIUS = (PAKISTAN_FLAG_HEIGHT / 10) * 3;
const PAKISTAN_INNER_RADIUS = (PAKISTAN_FLAG_HEIGHT / 40) * 11;
const PAKISTAN_POINT_B_DISTANCE = (PAKISTAN_FLAG_HEIGHT / 20) * 13;
const PAKISTAN_INNER_CENTER = [
  300 - PAKISTAN_DIAGONAL_UNIT[0] * PAKISTAN_POINT_B_DISTANCE,
  -PAKISTAN_DIAGONAL_UNIT[1] * PAKISTAN_POINT_B_DISTANCE,
] as const;
const PAKISTAN_STAR_RADIUS = PAKISTAN_FLAG_HEIGHT / 10;
const PAKISTAN_STAR_CENTER = [
  PAKISTAN_OUTER_CENTER[0] + PAKISTAN_DIAGONAL_UNIT[0] * PAKISTAN_OUTER_RADIUS,
  PAKISTAN_OUTER_CENTER[1] + PAKISTAN_DIAGONAL_UNIT[1] * PAKISTAN_OUTER_RADIUS,
] as const;
const PAKISTAN_DIAGONAL_ANGLE = Math.atan2(-180, 225) * (180 / Math.PI);

export const pakistanSymbols = [
  fixedGroup([
    fixedPath(
      crescentPath(
        [...PAKISTAN_OUTER_CENTER, PAKISTAN_OUTER_RADIUS, PAKISTAN_OUTER_RADIUS],
        [...PAKISTAN_INNER_CENTER, PAKISTAN_INNER_RADIUS, PAKISTAN_INNER_RADIUS],
      ),
      "#ffffff",
      "emblem",
      {
        fillRule: "evenodd",
        stencils: [fixedStencil(
          "clip",
          ellipsePath(
            ...PAKISTAN_OUTER_CENTER,
            PAKISTAN_OUTER_RADIUS,
            PAKISTAN_OUTER_RADIUS,
          ),
          { id: "pk-crescent-outer" },
        )],
        scoringRole: "key-emblem",
        scoringGroup: "pk-crescent",
      },
    ),
    fixedStar(...PAKISTAN_STAR_CENTER, PAKISTAN_STAR_RADIUS, "#ffffff", {
      rotation: PAKISTAN_DIAGONAL_ANGLE,
      scoringRole: "key-emblem",
      scoringGroup: "pk-star",
    }),
  ], { id: "pk-crescent-star" }),
] as const satisfies readonly FlagSceneNode[];

function pentagramPoints(
  centerX: number,
  centerY: number,
  radius: number,
): FlagSymbolPoint[] {
  const outer = Array.from({ length: 5 }, (_, index) => {
    const angle = -Math.PI / 2 + index * ((Math.PI * 2) / 5);
    return [
      centerX + Math.cos(angle) * radius,
      centerY + Math.sin(angle) * radius,
    ] as const;
  });
  const order = [0, 2, 4, 1, 3, 0] as const;
  return order.map((index) => outer[index]!);
}

export const moroccoSymbols = [
  fixedPath(
    pentagramPoints(150, 90, 50).map(([x, y], index) => ({
      command: index === 0 ? "M" as const : "L" as const,
      x,
      y,
    })),
    "#006233",
    "emblem",
    {
      fill: false,
      strokeWidth: 7,
      lineCap: "butt",
      lineJoin: "miter",
      scoringRole: "key-emblem",
      scoringGroup: "ma-seal-of-solomon",
    },
  ),
] as const satisfies readonly FlagSceneNode[];

const ALGERIA_OUTER_CENTER = [150, 90] as const;
const ALGERIA_OUTER_RADIUS = [50, 45] as const;
const ALGERIA_INNER_RADIUS = [40, 36] as const;
const ALGERIA_TIP_VERTICAL_OFFSET = 45 * Math.sin(Math.PI / 6);
const ALGERIA_INNER_CENTER_X = (
  135 +
  45 * Math.cos(Math.PI / 6) -
  Math.sqrt(36 ** 2 - ALGERIA_TIP_VERTICAL_OFFSET ** 2)
) * HORIZONTAL_PROJECTION;
const ALGERIA_STAR_RADIUS = 22.5;
const ALGERIA_STAR_CENTER_X = (
  135 + ALGERIA_STAR_RADIUS * Math.cos(Math.PI / 5)
) * HORIZONTAL_PROJECTION;

export const algeriaSymbols = [
  fixedGroup([
    fixedPath(crescentPath(
      [...ALGERIA_OUTER_CENTER, ...ALGERIA_OUTER_RADIUS],
      [ALGERIA_INNER_CENTER_X, 90, ...ALGERIA_INNER_RADIUS],
    ), "#d21034", "emblem", {
      fillRule: "evenodd",
      stencils: [fixedStencil(
        "clip",
        ellipsePath(...ALGERIA_OUTER_CENTER, ...ALGERIA_OUTER_RADIUS),
        { id: "dz-crescent-outer" },
      )],
      scoringRole: "key-emblem",
      scoringGroup: "dz-crescent",
    }),
    fixedStar(ALGERIA_STAR_CENTER_X, 90, ALGERIA_STAR_RADIUS, "#d21034", {
      rotation: 0,
      transform: {
        scaleX: HORIZONTAL_PROJECTION,
        scaleY: 1,
        originX: ALGERIA_STAR_CENTER_X,
        originY: 90,
      },
      scoringRole: "key-emblem",
      scoringGroup: "dz-star",
    }),
  ], { id: "dz-crescent-star" }),
] as const satisfies readonly FlagSceneNode[];
