import { PNG } from "pngjs";

import {
  findFlag,
  flagPatternBaseColorAt,
  flagPatternColors,
  flagPatternRegionColors,
  flagPatternRegionIndexAt,
  type FlagCatalogEntry,
  type FlagPattern,
} from "@/lib/flag-catalog";
import {
  compileFixedSymbols,
  compiledFixedSymbolBounds,
  compiledFixedSymbolContains,
  type CompiledFlagSymbol,
  type FlagSymbolBounds,
  type FlagSymbolScoringRole,
} from "@/lib/flag-symbols";
import {
  flagValidMaskContains,
  flagValidMaskFor,
} from "@/lib/flag-valid-mask";
import {
  SCORE_BREAKDOWN_VERSION,
  type ScoreBreakdown,
  type ScoreComponent,
} from "@/lib/score-breakdown";
import { SCORE_ALGORITHM_VERSION } from "@/lib/scoring-contract";

export { SCORE_ALGORITHM_VERSION } from "@/lib/scoring-contract";

export const CANVAS_WIDTH = 900;
export const CANVAS_HEIGHT = 540;
const MAX_PNG_BYTES = 3 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const SAMPLE_STEP = 12;
const SAMPLE_OFFSET = SAMPLE_STEP / 2;
const PALETTE_DISTANCE_LIMIT = 260;
const CONFIDENT_COLOUR = 0.25;
const MIN_SEMANTIC_EXPECTED_PROBES = 16;
const MAX_SEMANTIC_WINDOW_PROBES = 4_800;

type Rgb = readonly [number, number, number];

interface ColourAssignment {
  index: number;
  similarity: number;
}

interface FixedSemanticGroup {
  id: string;
  scoringRole: FlagSymbolScoringRole;
  symbols: CompiledFlagSymbol[];
  windows: FlagSymbolBounds[];
}

interface SemanticPoint {
  x: number;
  y: number;
  index: number;
  fidelity: number;
}

interface SemanticProbe {
  x: number;
  y: number;
  eligible: boolean;
  rejectedBaseIndex: number | null;
}

interface SemanticGroupTarget {
  id: string;
  scoringRole: "structural" | "key-emblem";
  probes: readonly SemanticProbe[];
  expected: readonly SemanticPoint[];
  activeIndexes: ReadonlySet<number>;
  matchRadius: number;
}

interface ProbeClassification {
  targetIndex: number | null;
  baseIndex: number;
  blocked: boolean;
}

interface CompiledScoreTarget {
  width: number;
  height: number;
  columns: number;
  rows: number;
  palette: readonly Rgb[];
  expected: readonly number[];
  included: readonly boolean[];
  semanticGroups: readonly SemanticGroupTarget[];
}

interface BuiltInStructuralGroup {
  id: string;
  windows: readonly FlagSymbolBounds[];
  colourAt: (x: number, y: number) => string | null;
}

export class InvalidDrawingError extends Error {}

function clamp(value: number, minimum = 0, maximum = 1) {
  return Math.max(minimum, Math.min(maximum, value));
}

function clampScore(value: number) {
  return Math.max(0, Math.min(100, Math.round(value)));
}

function hexToRgb(hex: string): Rgb {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function colourDistance(left: Rgb, right: Rgb) {
  return Math.hypot(left[0] - right[0], left[1] - right[1], left[2] - right[2]);
}

function nearestPaletteColour(colour: Rgb, palette: readonly Rgb[]): ColourAssignment {
  let nearestIndex = 0;
  let nearestDistance = Number.POSITIVE_INFINITY;
  palette.forEach((candidate, index) => {
    const distance = colourDistance(colour, candidate);
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestIndex = index;
    }
  });
  return {
    index: nearestIndex,
    similarity: clamp(1 - nearestDistance / PALETTE_DISTANCE_LIMIT),
  };
}

function patternPalette(pattern: FlagPattern, fixedSymbols: readonly CompiledFlagSymbol[]) {
  const colours = [
    ...flagPatternColors(pattern),
    ...fixedSymbols
      .filter((symbol) => symbol.scoringRole !== "decorative")
      .map((symbol) => symbol.color),
  ];
  return [...new Set(colours.map((colour) => colour.toLowerCase()))].map(hexToRgb);
}

function decodeDataUrl(drawingDataUrl: string) {
  const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(drawingDataUrl);
  if (!match) throw new InvalidDrawingError("The drawing must be a base64 PNG data URL.");
  const buffer = Buffer.from(match[1], "base64");
  if (!buffer.length || buffer.length > MAX_PNG_BYTES) {
    throw new InvalidDrawingError("The drawing PNG is empty or larger than 3 MB.");
  }
  if (
    buffer.length < 24 ||
    !buffer.subarray(0, 8).equals(PNG_SIGNATURE) ||
    buffer.toString("ascii", 12, 16) !== "IHDR"
  ) {
    throw new InvalidDrawingError("The drawing PNG could not be decoded.");
  }
  const declaredWidth = buffer.readUInt32BE(16);
  const declaredHeight = buffer.readUInt32BE(20);
  if (declaredWidth !== CANVAS_WIDTH || declaredHeight !== CANVAS_HEIGHT) {
    throw new InvalidDrawingError(`The drawing must be ${CANVAS_WIDTH} by ${CANVAS_HEIGHT} pixels.`);
  }
  try {
    const png = PNG.sync.read(buffer);
    if (png.width !== CANVAS_WIDTH || png.height !== CANVAS_HEIGHT) {
      throw new InvalidDrawingError(`The drawing must be ${CANVAS_WIDTH} by ${CANVAS_HEIGHT} pixels.`);
    }
    return { png, buffer };
  } catch (error) {
    if (error instanceof InvalidDrawingError) throw error;
    throw new InvalidDrawingError("The drawing PNG could not be decoded.");
  }
}

function compositedPixel(png: PNG, x: number, y: number): Rgb {
  const index = (y * png.width + x) * 4;
  const alpha = png.data[index + 3] / 255;
  return [
    png.data[index] * alpha + 255 * (1 - alpha),
    png.data[index + 1] * alpha + 255 * (1 - alpha),
    png.data[index + 2] * alpha + 255 * (1 - alpha),
  ];
}

function sanitizeDrawingToFlagSurface(pattern: FlagPattern, png: PNG, original: Buffer) {
  const validMask = flagValidMaskFor(pattern);
  if (validMask === null) return original;
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const designX = ((x + 0.5) / png.width) * 300;
      const designY = ((y + 0.5) / png.height) * 180;
      if (flagValidMaskContains(validMask, designX, designY)) continue;
      const index = (y * png.width + x) * 4;
      png.data[index] = 0;
      png.data[index + 1] = 0;
      png.data[index + 2] = 0;
      png.data[index + 3] = 0;
    }
  }
  return PNG.sync.write(png);
}

function containsNearby(
  values: readonly number[] | readonly boolean[],
  target: number | true,
  cell: number,
  columns: number,
  rows: number,
  radius: number,
  included?: readonly boolean[],
) {
  const originX = cell % columns;
  const originY = Math.floor(cell / columns);
  for (let offsetY = -radius; offsetY <= radius; offsetY += 1) {
    const y = originY + offsetY;
    if (y < 0 || y >= rows) continue;
    for (let offsetX = -radius; offsetX <= radius; offsetX += 1) {
      const x = originX + offsetX;
      if (x < 0 || x >= columns) continue;
      const nearbyCell = y * columns + x;
      if (included && !included[nearbyCell]) continue;
      if (values[nearbyCell] === target) return true;
    }
  }
  return false;
}

function placementScore(
  expected: readonly number[],
  actual: readonly ColourAssignment[],
  included: readonly boolean[],
  columns: number,
  rows: number,
) {
  let total = 0;
  let count = 0;
  actual.forEach((assignment, cell) => {
    if (!included[cell]) return;
    count += 1;
    const exact = expected[cell] === assignment.index;
    const near = !exact &&
      containsNearby(expected, assignment.index, cell, columns, rows, 1, included);
    const tolerant = !exact && !near &&
      containsNearby(expected, assignment.index, cell, columns, rows, 2, included);
    const spatialMatch = exact ? 1 : near ? 0.85 : tolerant ? 0.6 : 0;
    const colourConfidence = 0.35 + assignment.similarity * 0.65;
    total += spatialMatch * colourConfidence;
  });
  return count === 0 ? 100 : clampScore((total / count) * 100);
}

function paletteScore(
  expected: readonly number[],
  actual: readonly ColourAssignment[],
  included: readonly boolean[],
  paletteSize: number,
) {
  const expectedCounts = Array.from({ length: paletteSize }, () => 0);
  const actualCounts = Array.from({ length: paletteSize }, () => 0);
  let fidelity = 0;
  let count = 0;
  expected.forEach((index, cell) => {
    if (!included[cell]) return;
    expectedCounts[index] += 1;
    const assignment = actual[cell]!;
    actualCounts[assignment.index] += 1;
    fidelity += assignment.similarity;
    count += 1;
  });
  if (count === 0) return 100;

  const expectedIndexes = expectedCounts.flatMap((value, index) => value > 0 ? [index] : []);
  const presence = expectedIndexes.reduce((sum, index) => {
    const expectedShare = expectedCounts[index]! / count;
    const actualShare = actualCounts[index]! / count;
    const minimumDetectableShare = 1 / count;
    return sum + clamp(actualShare / Math.max(minimumDetectableShare, expectedShare * 0.35));
  }, 0) / Math.max(1, expectedIndexes.length);

  return clampScore(((fidelity / count) * 0.6 + presence * 0.4) * 100);
}

function proportionScore(
  expected: readonly number[],
  actual: readonly ColourAssignment[],
  included: readonly boolean[],
  paletteSize: number,
) {
  const expectedCounts = Array.from({ length: paletteSize }, () => 0);
  const actualCounts = Array.from({ length: paletteSize }, () => 0);
  let count = 0;
  expected.forEach((index, cell) => {
    if (!included[cell]) return;
    expectedCounts[index] += 1;
    actualCounts[actual[cell]!.index] += 1;
    count += 1;
  });
  if (count === 0) return 100;
  const totalVariation = expectedCounts.reduce(
    (sum, value, index) => sum + Math.abs(value / count - actualCounts[index]! / count),
    0,
  ) / 2;
  return clampScore((1 - totalVariation) * 100);
}

function boundaryMask(
  values: readonly number[],
  columns: number,
  rows: number,
  included: readonly boolean[],
  confidence?: readonly number[],
) {
  const mask = Array.from({ length: values.length }, () => false);
  const isConfident = (cell: number) => !confidence || confidence[cell]! >= CONFIDENT_COLOUR;
  const markBoundary = (left: number, right: number) => {
    if (
      !included[left] ||
      !included[right] ||
      values[left] === values[right] ||
      !isConfident(left) ||
      !isConfident(right)
    ) return;
    mask[left] = true;
    mask[right] = true;
  };
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < columns; x += 1) {
      const cell = y * columns + x;
      if (x + 1 < columns) markBoundary(cell, cell + 1);
      if (y + 1 < rows) markBoundary(cell, cell + columns);
    }
  }
  return mask;
}

function softMaskF1(
  expected: readonly boolean[],
  actual: readonly boolean[],
  columns: number,
  rows: number,
  radius: number,
) {
  const expectedCells = expected.flatMap((active, cell) => active ? [cell] : []);
  const actualCells = actual.flatMap((active, cell) => active ? [cell] : []);
  if (expectedCells.length === 0) return actualCells.length === 0 ? 1 : 0;
  if (actualCells.length === 0) return 0;
  const recall = expectedCells.filter((cell) =>
    containsNearby(actual, true, cell, columns, rows, radius)
  ).length / expectedCells.length;
  const precision = actualCells.filter((cell) =>
    containsNearby(expected, true, cell, columns, rows, radius)
  ).length / actualCells.length;
  return recall + precision === 0 ? 0 : (2 * recall * precision) / (recall + precision);
}

function edgeScore(
  expected: readonly number[],
  actual: readonly ColourAssignment[],
  included: readonly boolean[],
  columns: number,
  rows: number,
) {
  const actualIndexes = actual.map((assignment) => assignment.index);
  const actualConfidence = actual.map((assignment) => assignment.similarity);
  const expectedMask = boundaryMask(expected, columns, rows, included);
  const actualMask = boundaryMask(actualIndexes, columns, rows, included, actualConfidence);
  return clampScore(softMaskF1(expectedMask, actualMask, columns, rows, 2) * 100);
}

function weightedScore(components: readonly ScoreComponent[]) {
  return clampScore(
    components.reduce((total, component) => total + component.score * component.weight, 0) / 100,
  );
}

function expandedBounds(bounds: FlagSymbolBounds) {
  const width = Math.max(0, bounds.maxX - bounds.minX);
  const height = Math.max(0, bounds.maxY - bounds.minY);
  const padding = Math.max(3, Math.min(12, Math.max(width, height) * 0.12));
  return {
    minX: Math.max(0, bounds.minX - padding),
    minY: Math.max(0, bounds.minY - padding),
    maxX: Math.min(300, bounds.maxX + padding),
    maxY: Math.min(180, bounds.maxY + padding),
  };
}

function boundsOverlap(left: FlagSymbolBounds, right: FlagSymbolBounds) {
  return left.minX <= right.maxX && left.maxX >= right.minX &&
    left.minY <= right.maxY && left.maxY >= right.minY;
}

function mergeBounds(bounds: readonly FlagSymbolBounds[]) {
  const merged: FlagSymbolBounds[] = [];
  for (const candidate of bounds) {
    let next = { ...candidate };
    let mergedExisting = true;
    while (mergedExisting) {
      mergedExisting = false;
      for (let index = merged.length - 1; index >= 0; index -= 1) {
        const existing = merged[index]!;
        if (!boundsOverlap(existing, next)) continue;
        next = {
          minX: Math.min(existing.minX, next.minX),
          minY: Math.min(existing.minY, next.minY),
          maxX: Math.max(existing.maxX, next.maxX),
          maxY: Math.max(existing.maxY, next.maxY),
        };
        merged.splice(index, 1);
        mergedExisting = true;
      }
    }
    merged.push(next);
  }
  return merged;
}

function semanticWindows(symbols: readonly CompiledFlagSymbol[]) {
  const connected = mergeBounds(symbols.map(compiledFixedSymbolBounds));
  return mergeBounds(connected.map(expandedBounds));
}

function compileFixedGroups(symbols: readonly CompiledFlagSymbol[]) {
  const groups = new Map<string, FixedSemanticGroup>();
  for (const symbol of symbols) {
    const key = `${symbol.scoringRole}:${symbol.scoringGroup}`;
    const group = groups.get(key) ?? {
      id: symbol.scoringGroup,
      scoringRole: symbol.scoringRole,
      symbols: [],
      windows: [],
    };
    group.symbols.push(symbol);
    groups.set(key, group);
  }
  for (const group of groups.values()) group.windows = semanticWindows(group.symbols);
  return [...groups.values()];
}

function pointInsideBounds(x: number, y: number, bounds: FlagSymbolBounds) {
  return x >= bounds.minX && x <= bounds.maxX && y >= bounds.minY && y <= bounds.maxY;
}

function pointInsideWindows(x: number, y: number, windows: readonly FlagSymbolBounds[]) {
  return windows.some((bounds) => pointInsideBounds(x, y, bounds));
}

function topmostFixedSymbolAt(
  symbols: readonly CompiledFlagSymbol[],
  designX: number,
  designY: number,
) {
  for (let index = symbols.length - 1; index >= 0; index -= 1) {
    const symbol = symbols[index]!;
    if (compiledFixedSymbolContains(symbol, designX, designY)) return symbol;
  }
  return null;
}

function structuralColourAt(
  pattern: FlagPattern,
  symbols: readonly CompiledFlagSymbol[],
  x: number,
  y: number,
  width: number,
  height: number,
) {
  const designX = (x / width) * 300;
  const designY = (y / height) * 180;
  for (let index = symbols.length - 1; index >= 0; index -= 1) {
    const symbol = symbols[index]!;
    if (
      symbol.scoringRole === "structural" &&
      compiledFixedSymbolContains(symbol, designX, designY)
    ) return symbol.color;
  }
  return flagPatternBaseColorAt(pattern, x, y, width, height);
}

function builtInTemplateRegionIndexes(templateId: string): readonly number[] | null {
  if (templateId === "disc") return [1];
  if (templateId === "nordic") return [1, 2];
  if (templateId === "cross") return [1];
  if (templateId === "saltire") return [2];
  if (templateId === "bordered-saltire") return [2, 3];
  if (templateId === "triangle-bands-2") return [2];
  if (templateId === "triangle-bands-3") return [3];
  if (templateId === "hoist-band-2" || templateId === "hoist-band-3") return [0];
  if (templateId === "diagonal-2") return [1];
  if (templateId === "diagonal-band") return [2, 3];
  if (templateId === "diamond") return [1, 2];
  return null;
}

function builtInStructuralGroup(
  pattern: FlagPattern,
  width: number,
  height: number,
): BuiltInStructuralGroup | null {
  if (pattern.kind === "disc") {
    const centerX = width * (0.5 + (pattern.offsetX ?? 0));
    const radius = Math.min(width, height) * pattern.radius;
    return {
      id: "builtin-disc",
      windows: [expandedBounds({
        minX: ((centerX - radius) / width) * 300,
        minY: ((height / 2 - radius) / height) * 180,
        maxX: ((centerX + radius) / width) * 300,
        maxY: ((height / 2 + radius) / height) * 180,
      })],
      colourAt: (x, y) =>
        Math.hypot(x - centerX, y - height / 2) <= radius ? pattern.dot : null,
    };
  }
  if (pattern.kind === "nordic") {
    return {
      id: "builtin-nordic-cross",
      windows: [
        expandedBounds({ minX: 84, minY: 0, maxX: 120, maxY: 180 }),
        expandedBounds({ minX: 0, minY: 75.6, maxX: 300, maxY: 104.4 }),
      ],
      colourAt: (x, y) => {
        const inCross =
          (x >= width * 0.28 && x < width * 0.4) ||
          (y >= height * 0.42 && y < height * 0.58);
        return inCross ? pattern.cross : null;
      },
    };
  }
  if (pattern.kind === "czechia") {
    return {
      id: "builtin-hoist-triangle",
      windows: [expandedBounds({ minX: 0, minY: 0, maxX: 150, maxY: 180 })],
      colourAt: (x, y) => {
        const triangleLimit = width * 0.5 * (1 - Math.abs((2 * y) / height - 1));
        return x <= triangleLimit ? "#11457e" : null;
      },
    };
  }
  if (pattern.kind !== "template") return null;
  const regionIndexes = builtInTemplateRegionIndexes(pattern.templateId);
  if (!regionIndexes) return null;
  return {
    id: `builtin-${pattern.templateId}`,
    windows: [expandedBounds({ minX: 0, minY: 0, maxX: 300, maxY: 180 })],
    colourAt: (x, y) => {
      const region = flagPatternRegionIndexAt(pattern, x / width, y / height);
      return regionIndexes.includes(region) ? pattern.colors[region] ?? null : null;
    },
  };
}

interface PixelBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

function pixelBounds(
  bounds: FlagSymbolBounds,
  width: number,
  height: number,
): PixelBounds | null {
  const minX = Math.max(0, Math.floor((bounds.minX / 300) * width));
  const minY = Math.max(0, Math.floor((bounds.minY / 180) * height));
  const maxX = Math.min(width - 1, Math.ceil((bounds.maxX / 300) * width) - 1);
  const maxY = Math.min(height - 1, Math.ceil((bounds.maxY / 180) * height) - 1);
  return maxX < minX || maxY < minY ? null : { minX, minY, maxX, maxY };
}

function candidatePoints(
  windows: readonly FlagSymbolBounds[],
  width: number,
  height: number,
  step: number,
  validAt: (x: number, y: number) => boolean,
) {
  const points: Array<{ x: number; y: number }> = [];
  const seen = new Set<string>();
  for (const window of windows) {
    const bounds = pixelBounds(window, width, height);
    if (!bounds) continue;
    const offset = Math.floor(step / 2);
    for (let y = bounds.minY + offset; y <= bounds.maxY; y += step) {
      for (let x = bounds.minX + offset; x <= bounds.maxX; x += step) {
        if (!validAt(x, y)) continue;
        const key = `${x}:${y}`;
        if (seen.has(key)) continue;
        seen.add(key);
        points.push({ x, y });
      }
    }
  }
  return points;
}

function initialSemanticStep(
  windows: readonly FlagSymbolBounds[],
  width: number,
  height: number,
) {
  const area = windows.reduce((sum, window) => {
    const bounds = pixelBounds(window, width, height);
    return bounds
      ? sum + (bounds.maxX - bounds.minX + 1) * (bounds.maxY - bounds.minY + 1)
      : sum;
  }, 0);
  return Math.max(1, Math.ceil(Math.sqrt(area / MAX_SEMANTIC_WINDOW_PROBES)));
}

function buildSemanticTarget(
  id: string,
  scoringRole: "structural" | "key-emblem",
  windows: readonly FlagSymbolBounds[],
  width: number,
  height: number,
  classify: (x: number, y: number) => ProbeClassification,
  rejectBaseMatch: boolean,
  validAt: (x: number, y: number) => boolean,
) {
  let step = initialSemanticStep(windows, width, height);
  let points = candidatePoints(windows, width, height, step, validAt);
  let classifications = points.map(({ x, y }) => classify(x, y));
  let positiveCount = classifications.filter(({ targetIndex }) => targetIndex !== null).length;

  while (positiveCount < MIN_SEMANTIC_EXPECTED_PROBES && step > 1) {
    step = Math.max(1, Math.floor(step / 2));
    points = candidatePoints(windows, width, height, step, validAt);
    classifications = points.map(({ x, y }) => classify(x, y));
    positiveCount = classifications.filter(({ targetIndex }) => targetIndex !== null).length;
  }
  if (positiveCount === 0) return null;

  const activeIndexes = new Set<number>();
  const uniqueExpected: SemanticPoint[] = [];
  classifications.forEach(({ targetIndex }, index) => {
    if (targetIndex === null) return;
    activeIndexes.add(targetIndex);
    uniqueExpected.push({ ...points[index]!, index: targetIndex, fidelity: 1 });
  });

  const expected = [...uniqueExpected];
  for (let index = expected.length; index < MIN_SEMANTIC_EXPECTED_PROBES; index += 1) {
    expected.push({ ...uniqueExpected[index % uniqueExpected.length]! });
  }

  const probes = points.flatMap((point, index) => {
    const classification = classifications[index]!;
    const eligible = classification.targetIndex !== null ||
      (!classification.blocked && !activeIndexes.has(classification.baseIndex));
    return eligible ? [{
      ...point,
      eligible: true,
      rejectedBaseIndex: rejectBaseMatch ? classification.baseIndex : null,
    }] : [];
  });

  return {
    id,
    scoringRole,
    probes,
    expected,
    activeIndexes,
    matchRadius: Math.max(3, step * 1.5),
  } satisfies SemanticGroupTarget;
}

function fixedGroupTarget(
  pattern: FlagPattern,
  group: FixedSemanticGroup,
  fixedSymbols: readonly CompiledFlagSymbol[],
  palette: readonly Rgb[],
  width: number,
  height: number,
  validAt: (x: number, y: number) => boolean,
) {
  const groupSymbols = new Set(group.symbols);
  return buildSemanticTarget(
    group.id,
    group.scoringRole as "structural" | "key-emblem",
    group.windows,
    width,
    height,
    (x, y) => {
      const designX = (x / width) * 300;
      const designY = (y / height) * 180;
      const topmost = topmostFixedSymbolAt(fixedSymbols, designX, designY);
      const baseColour = hexToRgb(flagPatternBaseColorAt(pattern, x, y, width, height));
      const baseIndex = nearestPaletteColour(baseColour, palette).index;
      if (!topmost) return { targetIndex: null, baseIndex, blocked: false };
      if (!groupSymbols.has(topmost)) return { targetIndex: null, baseIndex, blocked: true };
      const targetColour = hexToRgb(topmost.color);
      if (colourDistance(targetColour, baseColour) < 1) {
        return { targetIndex: null, baseIndex, blocked: false };
      }
      return {
        targetIndex: nearestPaletteColour(targetColour, palette).index,
        baseIndex,
        blocked: false,
      };
    },
    true,
    validAt,
  );
}

function builtInGroupTarget(
  pattern: FlagPattern,
  builtIn: BuiltInStructuralGroup,
  fixedSymbols: readonly CompiledFlagSymbol[],
  palette: readonly Rgb[],
  width: number,
  height: number,
  validAt: (x: number, y: number) => boolean,
) {
  return buildSemanticTarget(
    builtIn.id,
    "structural",
    builtIn.windows,
    width,
    height,
    (x, y) => {
      const designX = (x / width) * 300;
      const designY = (y / height) * 180;
      const topmost = topmostFixedSymbolAt(fixedSymbols, designX, designY);
      const baseColour = hexToRgb(flagPatternBaseColorAt(pattern, x, y, width, height));
      const baseIndex = nearestPaletteColour(baseColour, palette).index;
      if (topmost) return { targetIndex: null, baseIndex, blocked: true };
      const targetColour = builtIn.colourAt(x, y);
      return {
        targetIndex: targetColour === null
          ? null
          : nearestPaletteColour(hexToRgb(targetColour), palette).index,
        baseIndex,
        blocked: false,
      };
    },
    false,
    validAt,
  );
}

function bucketKey(index: number, x: number, y: number, bucketSize: number) {
  return `${index}:${Math.floor(x / bucketSize)}:${Math.floor(y / bucketSize)}`;
}

interface IndexedSemanticPoint {
  point: SemanticPoint;
  index: number;
}

interface SemanticMatchEdge {
  expectedIndex: number;
  actualIndex: number;
  spatial: number;
}

function semanticPointIndex(points: readonly SemanticPoint[], bucketSize: number) {
  const index = new Map<string, IndexedSemanticPoint[]>();
  points.forEach((point, pointIndex) => {
    const key = bucketKey(point.index, point.x, point.y, bucketSize);
    const bucket = index.get(key) ?? [];
    bucket.push({ point, index: pointIndex });
    index.set(key, bucket);
  });
  return index;
}

function semanticMatchEdges(
  expected: readonly SemanticPoint[],
  actual: readonly SemanticPoint[],
  radius: number,
) {
  const actualBuckets = semanticPointIndex(actual, radius);
  const edges: SemanticMatchEdge[] = [];
  expected.forEach((expectedPoint, expectedIndex) => {
    const bucketX = Math.floor(expectedPoint.x / radius);
    const bucketY = Math.floor(expectedPoint.y / radius);
    for (let offsetY = -1; offsetY <= 1; offsetY += 1) {
      for (let offsetX = -1; offsetX <= 1; offsetX += 1) {
        const bucket = actualBuckets.get(
          `${expectedPoint.index}:${bucketX + offsetX}:${bucketY + offsetY}`,
        );
        if (!bucket) continue;
        for (const candidate of bucket) {
          const distance = Math.hypot(
            expectedPoint.x - candidate.point.x,
            expectedPoint.y - candidate.point.y,
          );
          if (distance > radius) continue;
          edges.push({
            expectedIndex,
            actualIndex: candidate.index,
            spatial: 1 - 0.5 * (distance / radius),
          });
        }
      }
    }
  });
  return edges.sort((left, right) =>
    right.spatial - left.spatial ||
    left.expectedIndex - right.expectedIndex ||
    left.actualIndex - right.actualIndex
  );
}

function semanticGroupScore(
  target: SemanticGroupTarget,
  png: PNG,
  palette: readonly Rgb[],
) {
  const actual: SemanticPoint[] = [];
  for (const probe of target.probes) {
    if (!probe.eligible) continue;
    const assignment = nearestPaletteColour(compositedPixel(png, probe.x, probe.y), palette);
    if (
      target.activeIndexes.has(assignment.index) &&
      assignment.index !== probe.rejectedBaseIndex &&
      assignment.similarity >= CONFIDENT_COLOUR
    ) {
      actual.push({
        x: probe.x,
        y: probe.y,
        index: assignment.index,
        fidelity: assignment.similarity,
      });
    }
  }
  if (actual.length === 0) return 0;

  const usedExpected = new Set<number>();
  const usedActual = new Set<number>();
  let matchedSpatial = 0;
  let fidelityTotal = 0;
  for (const edge of semanticMatchEdges(target.expected, actual, target.matchRadius)) {
    if (usedExpected.has(edge.expectedIndex) || usedActual.has(edge.actualIndex)) continue;
    usedExpected.add(edge.expectedIndex);
    usedActual.add(edge.actualIndex);
    matchedSpatial += edge.spatial;
    fidelityTotal += actual[edge.actualIndex]!.fidelity;
  }
  const recall = matchedSpatial / target.expected.length;
  const precision = matchedSpatial / actual.length;
  const softF1 = recall + precision === 0
    ? 0
    : (2 * recall * precision) / (recall + precision);
  const colourFidelity = usedExpected.size === 0 ? 0 : fidelityTotal / usedExpected.size;
  return clampScore(100 * (0.8 * softF1 + 0.2 * colourFidelity * recall));
}

function averageSemanticScore(
  groups: readonly SemanticGroupTarget[],
  scoringRole: "structural" | "key-emblem",
  png: PNG,
  palette: readonly Rgb[],
) {
  const matching = groups.filter((group) => group.scoringRole === scoringRole);
  if (!matching.length) return null;
  const scores = matching.map((group) => semanticGroupScore(group, png, palette));
  return scoringRole === "structural"
    ? Math.min(...scores)
    : clampScore(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

const compiledScoreTargets = new WeakMap<FlagPattern, CompiledScoreTarget>();

function compileScoreTarget(pattern: FlagPattern, width: number, height: number) {
  const cached = compiledScoreTargets.get(pattern);
  if (cached?.width === width && cached.height === height) return cached;

  const fixedSymbols = compileFixedSymbols(pattern.fixedSymbols, flagPatternRegionColors(pattern));
  const validMask = flagValidMaskFor(pattern);
  const validAt = (x: number, y: number) => flagValidMaskContains(
    validMask,
    (x / width) * 300,
    (y / height) * 180,
  );
  const fixedGroups = compileFixedGroups(fixedSymbols);
  const palette = patternPalette(pattern, fixedSymbols);
  const excludedWindows = fixedGroups
    .filter((group) => group.scoringRole !== "structural")
    .flatMap((group) => group.windows);
  const columns = Math.floor(width / SAMPLE_STEP);
  const rows = Math.floor(height / SAMPLE_STEP);
  const expected: number[] = [];
  const included: boolean[] = [];

  for (let row = 0; row < rows; row += 1) {
    const y = row * SAMPLE_STEP + SAMPLE_OFFSET;
    for (let column = 0; column < columns; column += 1) {
      const x = column * SAMPLE_STEP + SAMPLE_OFFSET;
      const designX = (x / width) * 300;
      const designY = (y / height) * 180;
      const coreIncluded = validAt(x, y) &&
        !pointInsideWindows(designX, designY, excludedWindows);
      included.push(coreIncluded);
      expected.push(nearestPaletteColour(
        hexToRgb(structuralColourAt(pattern, fixedSymbols, x, y, width, height)),
        palette,
      ).index);
    }
  }

  const semanticGroups: SemanticGroupTarget[] = [];
  const builtIn = builtInStructuralGroup(pattern, width, height);
  if (builtIn) {
    const target = builtInGroupTarget(
      pattern,
      builtIn,
      fixedSymbols,
      palette,
      width,
      height,
      validAt,
    );
    if (target) semanticGroups.push(target);
  }
  for (const group of fixedGroups) {
    if (group.scoringRole === "decorative") continue;
    const target = fixedGroupTarget(
      pattern,
      group,
      fixedSymbols,
      palette,
      width,
      height,
      validAt,
    );
    if (target) semanticGroups.push(target);
  }

  const compiled: CompiledScoreTarget = {
    width,
    height,
    columns,
    rows,
    palette,
    expected,
    included,
    semanticGroups,
  };
  compiledScoreTargets.set(pattern, compiled);
  return compiled;
}

function scorePixels(pattern: FlagPattern, png: PNG): { score: number; breakdown: ScoreBreakdown } {
  const target = compileScoreTarget(pattern, png.width, png.height);
  const actual: ColourAssignment[] = [];
  for (let row = 0; row < target.rows; row += 1) {
    const y = row * SAMPLE_STEP + SAMPLE_OFFSET;
    for (let column = 0; column < target.columns; column += 1) {
      const x = column * SAMPLE_STEP + SAMPLE_OFFSET;
      actual.push(nearestPaletteColour(compositedPixel(png, x, y), target.palette));
    }
  }

  const placement = placementScore(
    target.expected,
    actual,
    target.included,
    target.columns,
    target.rows,
  );
  const paletteMatch = paletteScore(
    target.expected,
    actual,
    target.included,
    target.palette.length,
  );
  const proportion = proportionScore(
    target.expected,
    actual,
    target.included,
    target.palette.length,
  );
  const edges = edgeScore(
    target.expected,
    actual,
    target.included,
    target.columns,
    target.rows,
  );

  const structure = averageSemanticScore(
    target.semanticGroups,
    "structural",
    png,
    target.palette,
  );
  const emblem = averageSemanticScore(
    target.semanticGroups,
    "key-emblem",
    png,
    target.palette,
  );

  let components: ScoreComponent[];
  if (structure === null && emblem === null) {
    components = [
      { key: "placement", score: placement, weight: 45 },
      { key: "palette", score: paletteMatch, weight: 20 },
      { key: "proportion", score: proportion, weight: 20 },
      { key: "edges", score: edges, weight: 15 },
    ];
  } else if (structure !== null && emblem === null) {
    components = [
      { key: "placement", score: placement, weight: 36 },
      { key: "palette", score: paletteMatch, weight: 16 },
      { key: "proportion", score: proportion, weight: 16 },
      { key: "edges", score: edges, weight: 12 },
      { key: "structure", score: structure, weight: 20 },
    ];
  } else if (structure === null && emblem !== null) {
    components = [
      { key: "placement", score: placement, weight: 40 },
      { key: "palette", score: paletteMatch, weight: 18 },
      { key: "proportion", score: proportion, weight: 18 },
      { key: "edges", score: edges, weight: 13 },
      { key: "emblem", score: emblem, weight: 11 },
    ];
  } else {
    components = [
      { key: "placement", score: placement, weight: 31 },
      { key: "palette", score: paletteMatch, weight: 14 },
      { key: "proportion", score: proportion, weight: 14 },
      { key: "edges", score: edges, weight: 10 },
      { key: "structure", score: structure!, weight: 20 },
      { key: "emblem", score: emblem!, weight: 11 },
    ];
  }

  return {
    score: weightedScore(components),
    breakdown: { version: SCORE_BREAKDOWN_VERSION, components },
  };
}

export function scoreDrawing(flagOrCode: string | FlagCatalogEntry, drawingDataUrl: string) {
  const flag = typeof flagOrCode === "string" ? findFlag(flagOrCode) : flagOrCode;
  if (!flag) throw new InvalidDrawingError("The requested flag is not supported.");
  const { png, buffer } = decodeDataUrl(drawingDataUrl);
  const scored = scorePixels(flag.pattern, png);
  return {
    ...scored,
    png: sanitizeDrawingToFlagSurface(flag.pattern, png, buffer),
  };
}

/**
 * Render the immutable server-resolved flag model used by Challenge scoring.
 * Participants receive this safe raster instead of reconstructing the compare
 * reference from an unversioned catalog lookup.
 */
export function flagReferencePngDataUrl(flagOrCode: string | FlagCatalogEntry) {
  const flag = typeof flagOrCode === "string" ? findFlag(flagOrCode) : flagOrCode;
  if (!flag) throw new InvalidDrawingError("The requested flag is not supported.");
  const width = 300;
  const height = 180;
  const png = new PNG({ width, height });
  const symbols = compileFixedSymbols(
    flag.pattern.fixedSymbols,
    flagPatternRegionColors(flag.pattern),
  );
  const validMask = flagValidMaskFor(flag.pattern);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const designX = ((x + 0.5) / width) * 300;
      const designY = ((y + 0.5) / height) * 180;
      const offset = (y * width + x) * 4;
      if (!flagValidMaskContains(validMask, designX, designY)) {
        png.data[offset] = 0;
        png.data[offset + 1] = 0;
        png.data[offset + 2] = 0;
        png.data[offset + 3] = 0;
        continue;
      }
      const symbol = topmostFixedSymbolAt(symbols, designX, designY);
      const color = hexToRgb(
        symbol?.color ?? flagPatternBaseColorAt(flag.pattern, x + 0.5, y + 0.5, width, height),
      );
      png.data[offset] = color[0];
      png.data[offset + 1] = color[1];
      png.data[offset + 2] = color[2];
      png.data[offset + 3] = 255;
    }
  }

  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}
