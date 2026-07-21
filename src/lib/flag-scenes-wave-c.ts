import {
  fixedEllipse,
  fixedGroup,
  fixedPath,
  fixedPolygon,
  fixedRect,
  type FlagSceneNode,
} from "@/lib/flag-symbols";

const SOUTH_AFRICA_Y_PATH = [
  { command: "M", x: 0, y: 0 },
  { command: "L", x: 150, y: 90 },
  { command: "L", x: 300, y: 90 },
  { command: "M", x: 0, y: 180 },
  { command: "L", x: 150, y: 90 },
] as const;

const SOUTH_AFRICA_GOLD_ARMS_PATH = [
  { command: "M", x: 0, y: 0 },
  { command: "L", x: 150, y: 90 },
  { command: "M", x: 0, y: 180 },
  { command: "L", x: 150, y: 90 },
] as const;

export const southAfricaSymbols = [
  fixedGroup([
    fixedRect(0, 0, 300, 90, "#e03c31", "geometry", {
      scoringRole: "structural",
    }),
    fixedRect(0, 90, 300, 90, "#001489", "geometry", {
      scoringRole: "structural",
    }),
    fixedPath(SOUTH_AFRICA_Y_PATH, "#ffffff", "geometry", {
      fill: false,
      strokeWidth: 60,
      lineCap: "butt",
      lineJoin: "miter",
      scoringRole: "structural",
    }),
    fixedPolygon([[0, 0], [150, 90], [0, 180]], "#000000", "geometry", {
      scoringRole: "structural",
    }),
    fixedPath(SOUTH_AFRICA_GOLD_ARMS_PATH, "#ffb81c", "geometry", {
      fill: false,
      strokeWidth: 60,
      lineCap: "butt",
      lineJoin: "miter",
      scoringRole: "structural",
    }),
    fixedPath(SOUTH_AFRICA_Y_PATH, "#007749", "geometry", {
      fill: false,
      strokeWidth: 36,
      lineCap: "butt",
      lineJoin: "miter",
      scoringRole: "structural",
    }),
  ], { id: "za-bordered-y" }),
] as const satisfies readonly FlagSceneNode[];

const TAEGEUK_ROTATION = 33.69006752598;
const TRIGRAM_BAR_LENGTH = 50;
const TRIGRAM_BAR_THICKNESS = 7.5;
const TRIGRAM_GAP = 3.75;

function taegeukRedPath() {
  return [
    { command: "M", x: 100, y: 90 },
    { command: "C", control1X: 100, control1Y: 65.147, control2X: 122.386, control2Y: 45, x: 150, y: 45 },
    { command: "C", control1X: 177.614, control1Y: 45, control2X: 200, control2Y: 65.147, x: 200, y: 90 },
    { command: "C", control1X: 200, control1Y: 102.426, control2X: 188.807, control2Y: 112.5, x: 175, y: 112.5 },
    { command: "C", control1X: 161.193, control1Y: 112.5, control2X: 150, control2Y: 102.426, x: 150, y: 90 },
    { command: "C", control1X: 150, control1Y: 77.574, control2X: 138.807, control2Y: 67.5, x: 125, y: 67.5 },
    { command: "C", control1X: 111.193, control1Y: 67.5, control2X: 100, control2Y: 77.574, x: 100, y: 90 },
    { command: "Z" },
  ] as const;
}

function trigramBars(
  centerX: number,
  centerY: number,
  angle: number,
  pattern: readonly ["solid" | "broken", "solid" | "broken", "solid" | "broken"],
  id: string,
) {
  const children = pattern.flatMap((bar, index) => {
    const y = (
      centerY +
      (index - 1) * (TRIGRAM_BAR_THICKNESS + TRIGRAM_GAP) -
      TRIGRAM_BAR_THICKNESS / 2
    );
    if (bar === "solid") {
      return [
        fixedRect(
          centerX - TRIGRAM_BAR_LENGTH / 2,
          y,
          TRIGRAM_BAR_LENGTH,
          TRIGRAM_BAR_THICKNESS,
          "#000000",
          "emblem",
          { scoringRole: "key-emblem" },
        ),
      ];
    }
    const brokenBarLength = (TRIGRAM_BAR_LENGTH - TRIGRAM_GAP) / 2;
    return [
      fixedRect(
        centerX - TRIGRAM_BAR_LENGTH / 2,
        y,
        brokenBarLength,
        TRIGRAM_BAR_THICKNESS,
        "#000000",
        "emblem",
        { scoringRole: "key-emblem" },
      ),
      fixedRect(
        centerX + TRIGRAM_GAP / 2,
        y,
        brokenBarLength,
        TRIGRAM_BAR_THICKNESS,
        "#000000",
        "emblem",
        { scoringRole: "key-emblem" },
      ),
    ];
  });
  return fixedGroup(children, {
    id,
    transform: { rotate: angle, originX: centerX, originY: centerY },
  });
}

export const southKoreaSymbols = [
  fixedGroup([
    fixedEllipse(150, 90, 50, 45, "#0047a0", "emblem", {
      scoringRole: "key-emblem",
    }),
    fixedPath(taegeukRedPath(), "#cd2e3a", "emblem", {
      scoringRole: "key-emblem",
    }),
  ], {
    id: "kr-taegeuk",
    transform: {
      rotate: TAEGEUK_ROTATION,
      originX: 150,
      originY: 90,
    },
  }),
  trigramBars(
    75,
    45,
    TAEGEUK_ROTATION - 90,
    ["solid", "solid", "solid"],
    "kr-geon",
  ),
  trigramBars(
    225,
    135,
    TAEGEUK_ROTATION - 90,
    ["broken", "broken", "broken"],
    "kr-gon",
  ),
  trigramBars(
    225,
    45,
    90 - TAEGEUK_ROTATION,
    ["broken", "solid", "broken"],
    "kr-gam",
  ),
  trigramBars(
    75,
    135,
    90 - TAEGEUK_ROTATION,
    ["solid", "broken", "solid"],
    "kr-ri",
  ),
] as const satisfies readonly FlagSceneNode[];
