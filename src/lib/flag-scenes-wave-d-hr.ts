import {
  fixedEllipse,
  fixedGroup,
  fixedPath,
  fixedPolygon,
  fixedPolyline,
  fixedRect,
  fixedRepeat,
  fixedStar,
  fixedStencil,
  type FlagSceneNode,
  type FlagSymbolPathSegment,
  type FlagSymbolPoint,
} from "@/lib/flag-symbols";

/**
 * Law-derived Croatia construction, normalized from the official 200 x 100
 * field into Vexle's 300 x 180 scene. The independent x/y scaling preserves
 * the official flag-relative placement in the app's canonical viewport.
 *
 * Official Croatian Parliament reference:
 * https://sabor.hr/index.php/hr/o-saboru/obiljezja-drzavnosti
 * Local construction-reference SHA-256 values inspected on 2026-07-18:
 * - flag: 944698f764eca5a8fe395d62315acc035a1594cea332336f6cb981ae00139251
 * - coat: 0b62a9dcf9ffe3da3aeb4ac3d2fae858cd204fc728c2b0f897cf4207cbc4a0cb
 * - placement: ea5d8eb5118e6e01872dbcd8474af39f8c424cf5eb337ba986d65f3acf0d1773
 */

const RED = "#ff0000";
const WHITE = "#ffffff";
const LIGHT_BLUE = "#0093dd";
const DARK_BLUE = "#171796";
const GOLD = "#f7d917";
const BLACK = "#000000";

const SHIELD_LEFT = 120.9;
const SHIELD_RIGHT = 179.1;
const SHIELD_TOP = 60;
const SHIELD_WIDTH = SHIELD_RIGHT - SHIELD_LEFT;
const SHIELD_BOTTOM = 136.5;
const CHECKER_CELL_WIDTH = SHIELD_WIDTH / 5;
const CHECKER_CELL_HEIGHT = (SHIELD_BOTTOM - SHIELD_TOP) / 5;

const SHIELD_PATH = [
  { command: "M", x: SHIELD_LEFT, y: SHIELD_TOP },
  { command: "H", x: SHIELD_RIGHT },
  { command: "V", y: 103.5 },
  {
    command: "C",
    control1X: SHIELD_RIGHT,
    control1Y: 123,
    control2X: 166.1,
    control2Y: SHIELD_BOTTOM,
    x: 150,
    y: SHIELD_BOTTOM,
  },
  {
    command: "C",
    control1X: 133.9,
    control1Y: SHIELD_BOTTOM,
    control2X: SHIELD_LEFT,
    control2Y: 123,
    x: SHIELD_LEFT,
    y: 103.5,
  },
  { command: "Z" },
] as const satisfies readonly FlagSymbolPathSegment[];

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

function crownPanel(
  points: readonly FlagSymbolPoint[],
  color: string,
): readonly FlagSceneNode[] {
  return [
    fixedPolygon(points, color, "emblem", {
      scoringRole: "structural",
      scoringGroup: "hr-crown-five-shields",
    }),
    fixedPolyline([...points, points[0]!], 1.15, WHITE, "emblem", {
      scoringRole: "decorative",
      scoringGroup: "hr-crown-white-outlines",
    }),
  ];
}

const OLD_CROATIA_PANEL = [
  [115, 60],
  [114.8, 45],
  [121, 34],
  [130, 38],
  [132, 56],
] as const satisfies readonly FlagSymbolPoint[];

const DUBROVNIK_PANEL = [
  [132, 56],
  [130, 38],
  [137, 28],
  [144, 36.5],
  [145, 54],
] as const satisfies readonly FlagSymbolPoint[];

const DALMATIA_PANEL = [
  [145, 54],
  [144, 36.5],
  [150, 24.7],
  [156, 36.5],
  [155, 54],
] as const satisfies readonly FlagSymbolPoint[];

const ISTRIA_PANEL = [
  [155, 54],
  [156, 36.5],
  [163, 28],
  [170, 38],
  [168, 56],
] as const satisfies readonly FlagSymbolPoint[];

const SLAVONIA_PANEL = [
  [168, 56],
  [170, 38],
  [179, 34],
  [185.2, 45],
  [185, 60],
] as const satisfies readonly FlagSymbolPoint[];

const RED_CHECKER_TRANSFORMS = Array.from({ length: 5 }, (_, row) =>
  Array.from({ length: 5 }, (_, column) => ({ row, column })),
).flat()
  .filter(({ row, column }) => (row + column) % 2 === 0)
  .map(({ row, column }) => ({
    translateX: SHIELD_LEFT + column * CHECKER_CELL_WIDTH,
    translateY: SHIELD_TOP + row * CHECKER_CELL_HEIGHT,
  }));

const mainCheckerShield = fixedGroup([
  fixedPath(SHIELD_PATH, WHITE, "emblem", {
    scoringRole: "structural",
    scoringGroup: "hr-main-shield-field",
  }),
  fixedRepeat(
    fixedRect(0, 0, CHECKER_CELL_WIDTH, CHECKER_CELL_HEIGHT, RED, "emblem", {
      scoringRole: "structural",
    }),
    RED_CHECKER_TRANSFORMS,
    {
      id: "hr-main-shield-red-checkers",
      stencils: [fixedStencil("clip", SHIELD_PATH, { id: "hr-main-shield-clip" })],
    },
  ),
  fixedPath(SHIELD_PATH, WHITE, "emblem", {
    fill: false,
    strokeWidth: 2.4,
    lineJoin: "round",
    scoringRole: "decorative",
    scoringGroup: "hr-main-shield-outline",
  }),
  fixedPath(SHIELD_PATH, RED, "emblem", {
    fill: false,
    strokeWidth: 1.3,
    lineJoin: "round",
    scoringRole: "decorative",
    scoringGroup: "hr-main-shield-outline",
  }),
], { id: "hr-main-checker-shield" });

const OLD_CROATIA_CRESCENT_OUTER = ellipsePath(123, 49.5, 6, 4.8);

const oldCroatiaCrescent = fixedPath([
  ...OLD_CROATIA_CRESCENT_OUTER,
  ...ellipsePath(123, 47, 5.6, 4.4),
], WHITE, "emblem", {
  fillRule: "evenodd",
  stencils: [fixedStencil("clip", OLD_CROATIA_CRESCENT_OUTER, {
    id: "hr-old-croatia-crescent-outer",
  })],
  scoringRole: "key-emblem",
  scoringGroup: "hr-crown-croatia-crescent-star",
});

const dubrovnikBars = fixedGroup([
  fixedPolygon([[131, 40.5], [143.9, 38.9], [144.2, 41.5], [131.3, 43.1]], RED),
  fixedPolygon([[131.6, 46], [144.5, 44.6], [144.7, 47.2], [131.9, 48.7]], RED),
  fixedPolygon([[132.2, 51.4], [144.9, 50.2], [145, 52.8], [132.5, 54.2]], RED),
], { id: "hr-crown-dubrovnik-bars" });

const dalmatiaLeopardHead = fixedGroup([
  fixedPolygon([
    [147.8, 40.2],
    [148.4, 38.2],
    [149.3, 39.2],
    [150, 37.7],
    [150.7, 39.2],
    [151.6, 38.2],
    [152.2, 40.2],
  ], GOLD, "emblem", { scoringRole: "key-emblem" }),
  fixedPolygon([
    [148.1, 40],
    [149, 39.6],
    [150, 40.1],
    [151, 39.6],
    [151.9, 40],
    [151.5, 43.1],
    [150, 44.2],
    [148.5, 43.1],
  ], GOLD, "emblem", { scoringRole: "key-emblem" }),
  fixedEllipse(149.25, 41.2, 0.3, 0.28, BLACK, "emblem", {
    scoringRole: "decorative",
  }),
  fixedEllipse(150.75, 41.2, 0.3, 0.28, BLACK, "emblem", {
    scoringRole: "decorative",
  }),
  fixedEllipse(150, 42.5, 0.35, 0.28, BLACK, "emblem", {
    scoringRole: "decorative",
  }),
]);

const dalmatiaHeads = fixedRepeat(
  dalmatiaLeopardHead,
  [
    { translateX: -2.7, translateY: -2.5, scaleX: 0.82, scaleY: 0.82, originX: 150, originY: 42 },
    { translateX: 2.7, translateY: -2.5, scaleX: 0.82, scaleY: 0.82, originX: 150, originY: 42 },
    { translateY: 4, scaleX: 0.82, scaleY: 0.82, originX: 150, originY: 42 },
  ],
  { id: "hr-crown-dalmatia-three-crowned-heads" },
);

const istrianGoat = fixedGroup([
  fixedEllipse(164, 44, 3.9, 2.4, GOLD, "emblem", {
    scoringRole: "key-emblem",
  }),
  fixedPolygon([
    [161.6, 43.5],
    [160.5, 40.4],
    [158.7, 40],
    [158, 41.1],
    [160.1, 41.7],
    [161.8, 45],
  ], GOLD, "emblem", { scoringRole: "key-emblem" }),
  fixedPolygon([[167.3, 42.9], [169.4, 41.8], [168.2, 44.1]], GOLD, "emblem", {
    scoringRole: "key-emblem",
  }),
  fixedPath([
    { command: "M", x: 159.2, y: 40.1 },
    { command: "C", control1X: 158, control1Y: 38.6, control2X: 159, control2Y: 37.4, x: 160.3, y: 39.4 },
    { command: "M", x: 160, y: 40.3 },
    { command: "C", control1X: 159.5, control1Y: 38.8, control2X: 160.6, control2Y: 38, x: 161.2, y: 40 },
  ], GOLD, "emblem", {
    fill: false,
    strokeWidth: 0.75,
    lineCap: "round",
    scoringRole: "key-emblem",
  }),
  fixedPath([
    { command: "M", x: 161.8, y: 45.4 },
    { command: "L", x: 161.1, y: 49.4 },
    { command: "L", x: 162, y: 49.6 },
    { command: "M", x: 164.2, y: 46.2 },
    { command: "L", x: 163.8, y: 50 },
    { command: "L", x: 164.7, y: 50.2 },
    { command: "M", x: 166.3, y: 45.6 },
    { command: "L", x: 167.2, y: 49.2 },
    { command: "L", x: 168, y: 49 },
  ], GOLD, "emblem", {
    fill: false,
    strokeWidth: 0.95,
    lineCap: "round",
    lineJoin: "round",
    scoringRole: "key-emblem",
  }),
], { id: "hr-crown-istria-goat" });

const slavoniaMarten = fixedGroup([
  fixedEllipse(178.8, 50.2, 3.2, 0.85, GOLD, "emblem", {
    scoringRole: "key-emblem",
  }),
  fixedEllipse(175.7, 49.8, 1, 0.75, GOLD, "emblem", {
    scoringRole: "key-emblem",
  }),
  fixedPath([
    { command: "M", x: 181.4, y: 50 },
    { command: "C", control1X: 183.2, control1Y: 48.9, control2X: 184, control2Y: 49.3, x: 184.5, y: 50.2 },
  ], GOLD, "emblem", {
    fill: false,
    strokeWidth: 0.8,
    lineCap: "round",
    scoringRole: "key-emblem",
  }),
], { id: "hr-crown-slavonia-marten" });

const crown = fixedGroup([
  ...crownPanel(OLD_CROATIA_PANEL, LIGHT_BLUE),
  ...crownPanel(DUBROVNIK_PANEL, DARK_BLUE),
  ...crownPanel(DALMATIA_PANEL, LIGHT_BLUE),
  ...crownPanel(ISTRIA_PANEL, DARK_BLUE),
  ...crownPanel(SLAVONIA_PANEL, LIGHT_BLUE),

  fixedStar(123, 40.4, 3.25, GOLD, {
    points: 6,
    innerRadius: 1.5,
    rotation: -90,
    scoringRole: "key-emblem",
    scoringGroup: "hr-crown-croatia-crescent-star",
  }),
  oldCroatiaCrescent,
  dubrovnikBars,
  dalmatiaHeads,
  istrianGoat,

  fixedPolygon([[171.2, 44.6], [184.8, 43.2], [185, 46.1], [171.6, 47.6]], WHITE, "emblem", {
    scoringRole: "structural",
    scoringGroup: "hr-crown-slavonia-bands",
  }),
  fixedPolygon([[171.6, 47.6], [185, 46.1], [185.1, 51], [172.1, 52.4]], RED, "emblem", {
    scoringRole: "structural",
    scoringGroup: "hr-crown-slavonia-bands",
  }),
  fixedPolygon([[172.1, 52.4], [185.1, 51], [185.1, 54], [172.5, 55.3]], WHITE, "emblem", {
    scoringRole: "structural",
    scoringGroup: "hr-crown-slavonia-bands",
  }),
  fixedStar(178.8, 40.5, 3, GOLD, {
    points: 6,
    innerRadius: 1.35,
    rotation: -90,
    scoringRole: "key-emblem",
    scoringGroup: "hr-crown-slavonia-star",
  }),
  slavoniaMarten,
], { id: "hr-five-part-historical-crown" });

export const croatiaSymbols = [
  mainCheckerShield,
  crown,
] as const satisfies readonly FlagSceneNode[];
