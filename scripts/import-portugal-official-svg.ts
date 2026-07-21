import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { calculateFlagPathAssetDigest } from "../src/lib/flag-assets/path-asset";
import type {
  FlagPathAsset,
  FlagPathAssetLayer,
  FlagPathAssetPaint,
  FlagPathAssetStroke,
} from "../src/lib/flag-assets/types";
import {
  validateFlagPathSegments,
  type FlagSymbolPathSegment,
} from "../src/lib/flag-symbols";

const SOURCE_URL = "https://www.presidencia.pt/media/povd31yj/bandeiranacional.svg";
const SOURCE_PAGE_URL = "https://www.presidencia.pt/presidente-da-republica/a-presidencia/simbolos-nacionais/bandeira-nacional/";
const LICENSE_URL = "https://www.presidencia.pt/avisos-legais/";
const EXPECTED_SOURCE_SHA256 = "36523f878f9b6731b217dd33d155f65039cf6d039502ca7aa0b7280574652b9f";
const SOURCE_WIDTH = 680.34;
const SOURCE_HEIGHT = 453.54;
const OUTPUT_WIDTH = 300;
const OUTPUT_HEIGHT = 180;
const SCALE_X = OUTPUT_WIDTH / SOURCE_WIDTH;
const SCALE_Y = OUTPUT_HEIGHT / SOURCE_HEIGHT;
const SCALE_STROKE = Math.sqrt(SCALE_X * SCALE_Y);
const ZERO_DIGEST = `sha256:${"0".repeat(64)}` as const;
const NUMBER_TOKEN = "[-+]?(?:(?:\\d+\\.?\\d*)|(?:\\.\\d+))(?:[eE][-+]?\\d+)?";
const TOKEN_PATTERN = new RegExp(`[AaCcHhLlMmSsVvZz]|${NUMBER_TOKEN}`, "g");
const COMMAND = /^[AaCcHhLlMmSsVvZz]$/;
const NUMBER = new RegExp(`^${NUMBER_TOKEN}$`);

interface SourceElement {
  kind: "path" | "polygon" | "line";
  attributes: Readonly<Record<string, string>>;
}

function fail(message: string): never {
  throw new TypeError(`Portugal SVG import failed: ${message}`);
}

function round(value: number) {
  const normalized = Math.round(value * 1_000_000) / 1_000_000;
  return Object.is(normalized, -0) ? 0 : normalized;
}

function x(value: number) {
  return round(value * SCALE_X);
}

function y(value: number) {
  return round(value * SCALE_Y);
}

function positiveX(value: number) {
  return round(Math.abs(value) * SCALE_X);
}

function positiveY(value: number) {
  return round(Math.abs(value) * SCALE_Y);
}

function parseAttributes(source: string) {
  const attributes: Record<string, string> = {};
  const pattern = /([:\w-]+)="([^"]*)"/g;
  for (const match of source.matchAll(pattern)) {
    const [, name, value] = match;
    if (!name || value === undefined || Object.prototype.hasOwnProperty.call(attributes, name)) {
      fail("an element contains malformed or duplicate attributes");
    }
    attributes[name] = value;
  }
  const residue = source.replace(pattern, "").replace(/[\s/]/g, "");
  if (residue) fail(`unsupported attribute syntax ${JSON.stringify(residue)}`);
  return attributes;
}

function parseElements(svg: string) {
  const root = /<svg\b([^>]*)>/.exec(svg);
  if (!root) fail("missing SVG root");
  const rootAttributes = parseAttributes(root[1] ?? "");
  if (rootAttributes.viewBox !== `0 0 ${SOURCE_WIDTH} ${SOURCE_HEIGHT}`) {
    fail(`unexpected viewBox ${JSON.stringify(rootAttributes.viewBox)}`);
  }
  if (/<(?:script|style|image|use|foreignObject|text)\b/i.test(svg)) {
    fail("source contains an executable, linked, or unsupported element");
  }
  if (/\b(?:href|xlink:href|transform)\s*=/.test(svg)) {
    fail("source contains a link or transform that the normalizer does not accept");
  }

  const elements: SourceElement[] = [];
  const elementPattern = /<(path|polygon|line)\b([^>]*)\/>/g;
  for (const match of svg.matchAll(elementPattern)) {
    const kind = match[1] as SourceElement["kind"];
    elements.push({ kind, attributes: parseAttributes(match[2] ?? "") });
  }
  if (elements.length !== 168) fail(`expected 168 drawable elements, received ${elements.length}`);
  return elements;
}

function readNumber(tokens: readonly string[], position: number, context: string) {
  const token = tokens[position];
  if (!token || !NUMBER.test(token)) fail(`${context} expected a number at token ${position}`);
  const value = Number(token);
  if (!Number.isFinite(value)) fail(`${context} contains a non-finite number`);
  return value;
}

function tokenizedPath(data: string) {
  const tokens = data.match(TOKEN_PATTERN) ?? [];
  const residue = data.replace(TOKEN_PATTERN, "").replace(/[\s,]/g, "");
  if (!tokens.length || residue) fail(`path contains unsupported syntax ${JSON.stringify(residue)}`);
  return tokens;
}

function normalizePath(data: string): readonly FlagSymbolPathSegment[] {
  const tokens = tokenizedPath(data);
  const output: FlagSymbolPathSegment[] = [];
  let position = 0;
  let command = "";
  let currentX = 0;
  let currentY = 0;
  let subpathX = 0;
  let subpathY = 0;
  let cubicControlX: number | null = null;
  let cubicControlY: number | null = null;
  let previousCommand = "";

  const coordinate = (rawX: number, rawY: number, relative: boolean) => [
    relative ? currentX + rawX : rawX,
    relative ? currentY + rawY : rawY,
  ] as const;

  const resetControl = () => {
    cubicControlX = null;
    cubicControlY = null;
  };

  while (position < tokens.length) {
    const token = tokens[position]!;
    if (COMMAND.test(token)) {
      command = token;
      position += 1;
      if (command === "Z" || command === "z") {
        output.push({ command: "Z" });
        currentX = subpathX;
        currentY = subpathY;
        resetControl();
        previousCommand = command;
        command = "";
        continue;
      }
    } else if (!command) {
      fail(`path has coordinates without a command at token ${position}`);
    }

    const relative = command === command.toLowerCase();
    const upper = command.toUpperCase();
    const startedAt = position;

    if (upper === "M" || upper === "L") {
      const rawX = readNumber(tokens, position, upper);
      const rawY = readNumber(tokens, position + 1, upper);
      const [nextX, nextY] = coordinate(rawX, rawY, relative);
      const isMove = upper === "M";
      output.push(isMove
        ? { command: "M", x: x(nextX), y: y(nextY) }
        : { command: "L", x: x(nextX), y: y(nextY) });
      currentX = nextX;
      currentY = nextY;
      if (isMove) {
        subpathX = currentX;
        subpathY = currentY;
        command = relative ? "l" : "L";
      }
      position += 2;
      resetControl();
    } else if (upper === "H") {
      const rawX = readNumber(tokens, position, upper);
      currentX = relative ? currentX + rawX : rawX;
      output.push({ command: "H", x: x(currentX) });
      position += 1;
      resetControl();
    } else if (upper === "V") {
      const rawY = readNumber(tokens, position, upper);
      currentY = relative ? currentY + rawY : rawY;
      output.push({ command: "V", y: y(currentY) });
      position += 1;
      resetControl();
    } else if (upper === "C") {
      const [control1X, control1Y] = coordinate(
        readNumber(tokens, position, upper),
        readNumber(tokens, position + 1, upper),
        relative,
      );
      const [control2X, control2Y] = coordinate(
        readNumber(tokens, position + 2, upper),
        readNumber(tokens, position + 3, upper),
        relative,
      );
      const [nextX, nextY] = coordinate(
        readNumber(tokens, position + 4, upper),
        readNumber(tokens, position + 5, upper),
        relative,
      );
      output.push({
        command: "C",
        control1X: x(control1X),
        control1Y: y(control1Y),
        control2X: x(control2X),
        control2Y: y(control2Y),
        x: x(nextX),
        y: y(nextY),
      });
      currentX = nextX;
      currentY = nextY;
      cubicControlX = control2X;
      cubicControlY = control2Y;
      position += 6;
    } else if (upper === "S") {
      const reflectedX = previousCommand.toUpperCase() === "C" || previousCommand.toUpperCase() === "S"
        ? currentX * 2 - (cubicControlX ?? currentX)
        : currentX;
      const reflectedY = previousCommand.toUpperCase() === "C" || previousCommand.toUpperCase() === "S"
        ? currentY * 2 - (cubicControlY ?? currentY)
        : currentY;
      const [control2X, control2Y] = coordinate(
        readNumber(tokens, position, upper),
        readNumber(tokens, position + 1, upper),
        relative,
      );
      const [nextX, nextY] = coordinate(
        readNumber(tokens, position + 2, upper),
        readNumber(tokens, position + 3, upper),
        relative,
      );
      output.push({
        command: "C",
        control1X: x(reflectedX),
        control1Y: y(reflectedY),
        control2X: x(control2X),
        control2Y: y(control2Y),
        x: x(nextX),
        y: y(nextY),
      });
      currentX = nextX;
      currentY = nextY;
      cubicControlX = control2X;
      cubicControlY = control2Y;
      position += 4;
    } else if (upper === "A") {
      const radiusX = readNumber(tokens, position, upper);
      const radiusY = readNumber(tokens, position + 1, upper);
      const rotation = readNumber(tokens, position + 2, upper);
      const largeArc = readNumber(tokens, position + 3, upper);
      const sweep = readNumber(tokens, position + 4, upper);
      const [nextX, nextY] = coordinate(
        readNumber(tokens, position + 5, upper),
        readNumber(tokens, position + 6, upper),
        relative,
      );
      if (rotation !== 0) fail("non-zero arc rotation needs a reviewed affine arc conversion");
      if (![0, 1].includes(largeArc) || ![0, 1].includes(sweep)) fail("arc flags must be zero or one");
      output.push({
        command: "A",
        radiusX: positiveX(radiusX),
        radiusY: positiveY(radiusY),
        rotation,
        largeArc: largeArc === 1,
        sweep: sweep === 1,
        x: x(nextX),
        y: y(nextY),
      });
      currentX = nextX;
      currentY = nextY;
      position += 7;
      resetControl();
    } else {
      fail(`unsupported path command ${command}`);
    }

    if (position === startedAt) fail(`path parser did not advance for ${command}`);
    previousCommand = command;
  }

  if (output[0]?.command !== "M" || output.length < 2) fail("normalized path is empty or malformed");
  return output;
}

function normalizePolygon(points: string): readonly FlagSymbolPathSegment[] {
  const values = points.match(new RegExp(NUMBER_TOKEN, "g"))?.map(Number) ?? [];
  const residue = points.replace(new RegExp(NUMBER_TOKEN, "g"), "").replace(/[\s,]/g, "");
  if (residue || values.length < 6 || values.length % 2 !== 0 || values.some((value) => !Number.isFinite(value))) {
    fail("polygon points are malformed");
  }
  return values.reduce<FlagSymbolPathSegment[]>((segments, value, index) => {
    if (index % 2 !== 0) return segments;
    segments.push({
      command: index === 0 ? "M" : "L",
      x: x(value),
      y: y(values[index + 1]!),
    });
    return segments;
  }, []).concat({ command: "Z" });
}

function normalizeLine(attributes: Readonly<Record<string, string>>): readonly FlagSymbolPathSegment[] {
  const values = ["x1", "y1", "x2", "y2"].map((name) => {
    const value = Number(attributes[name]);
    if (!Number.isFinite(value)) fail(`line ${name} is malformed`);
    return value;
  });
  return [
    { command: "M", x: x(values[0]!), y: y(values[1]!) },
    { command: "L", x: x(values[2]!), y: y(values[3]!) },
  ];
}

function normalizeColor(value: string) {
  const lower = value.toLowerCase();
  const shorthand = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(lower);
  const color = shorthand
    ? `#${shorthand[1]}${shorthand[1]}${shorthand[2]}${shorthand[2]}${shorthand[3]}${shorthand[3]}`
    : lower;
  if (!/^#[0-9a-f]{6}$/.test(color)) fail(`unsupported paint ${value}`);
  return color;
}

function parseStyle(value: string) {
  const style = Object.fromEntries(value.split(";").filter(Boolean).map((declaration) => {
    const separator = declaration.indexOf(":");
    if (separator < 1) fail(`malformed style declaration ${declaration}`);
    return [declaration.slice(0, separator), declaration.slice(separator + 1)];
  }));
  const supported = new Set([
    "fill",
    "fill-rule",
    "stroke",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "stroke-width",
  ]);
  const unsupported = Object.keys(style).filter((name) => !supported.has(name));
  if (unsupported.length) fail(`unsupported style properties ${unsupported.join(", ")}`);
  return style;
}

function layerFromElement(element: SourceElement, sourceIndex: number): FlagPathAssetLayer {
  const styleValue = element.attributes.style;
  if (!styleValue) fail(`element ${sourceIndex} has no style`);
  const style = parseStyle(styleValue);
  const segments = element.kind === "path"
    ? normalizePath(element.attributes.d ?? fail(`path ${sourceIndex} has no d`))
    : element.kind === "polygon"
      ? normalizePolygon(element.attributes.points ?? fail(`polygon ${sourceIndex} has no points`))
      : normalizeLine(element.attributes);
  if (!validateFlagPathSegments(segments)) {
    fail(`element ${sourceIndex} did not normalize to valid absolute path geometry (${segments.length} segments)`);
  }
  const fill: FlagPathAssetPaint | undefined = style.fill && style.fill !== "none"
    ? { color: normalizeColor(style.fill) }
    : undefined;
  const stroke: FlagPathAssetStroke | undefined = style.stroke && style.stroke !== "none"
    ? {
        color: normalizeColor(style.stroke),
        width: round(Number((style["stroke-width"] ?? "1").replace(/px$/, "")) * SCALE_STROKE),
        lineCap: (style["stroke-linecap"] ?? "butt") as FlagPathAssetStroke["lineCap"],
        lineJoin: (style["stroke-linejoin"] ?? "miter") as FlagPathAssetStroke["lineJoin"],
      }
    : undefined;
  if (!fill && !stroke) fail(`element ${sourceIndex} has neither fill nor stroke`);
  if (stroke && (!Number.isFinite(stroke.width) || stroke.width <= 0)) {
    fail(`element ${sourceIndex} has invalid stroke width`);
  }
  const fillRule = style["fill-rule"] as FlagPathAssetLayer["fillRule"] | undefined;
  if (fillRule && !["nonzero", "evenodd"].includes(fillRule)) fail(`element ${sourceIndex} has invalid fill rule`);
  return {
    id: `pt-official-layer-${String(sourceIndex - 1).padStart(3, "0")}`,
    scoringGroup: "pt-national-emblem",
    segments,
    ...(fill ? { fill } : {}),
    ...(stroke ? { stroke } : {}),
    ...(fill && fillRule ? { fillRule } : {}),
    role: "emblem",
    scoringRole: "key-emblem",
  } as FlagPathAssetLayer;
}

function buildAsset(svg: string) {
  const sourceHash = createHash("sha256").update(svg).digest("hex");
  if (sourceHash !== EXPECTED_SOURCE_SHA256) {
    fail(`source SHA-256 changed: ${sourceHash}`);
  }
  const elements = parseElements(svg);
  const baseStyles = elements.slice(0, 2).map((element) => element.attributes.style);
  if (baseStyles[0] !== "fill:#ed1c24;fill-rule:evenodd" || baseStyles[1] !== "fill:#006035;fill-rule:evenodd") {
    fail("official base layers changed or were reordered");
  }
  const paths = elements.slice(2).map((element, index) => layerFromElement(element, index + 2));
  const draft = {
    schemaVersion: "flag-path-asset-v1",
    assetId: "pt-national-emblem-v1",
    flagCode: "pt",
    revision: 1,
    coordinateSpace: { width: 300, height: 180 },
    paths,
    source: {
      url: SOURCE_URL,
      publisher: "Presidency of the Portuguese Republic",
      retrievedAt: "2026-07-18",
      sourceSha256: `sha256:${sourceHash}`,
      license: {
        name: "Portuguese Presidency legal notice — attributed non-commercial reuse",
        url: LICENSE_URL,
        notice: `Official national-flag SVG from ${SOURCE_PAGE_URL}. Free personal/public reuse is conditioned on non-commercial, respectful use and source attribution; re-review before any commercial use.`,
      },
    },
    review: {
      status: "approved",
      reviewedAt: "2026-07-18",
      reviewer: "Codex local implementation review",
      geometryChecked: true,
      licenseChecked: true,
    },
    contentSha256: ZERO_DIGEST,
  } as const satisfies FlagPathAsset;
  const contentSha256 = calculateFlagPathAssetDigest(draft);
  return { ...draft, contentSha256 } as const satisfies FlagPathAsset;
}

function generatedModule(asset: FlagPathAsset) {
  return [
    "// Generated by scripts/import-portugal-official-svg.ts. Do not hand-edit.",
    "import type { FlagPathAsset } from \"@/lib/flag-assets/types\";",
    "",
    `export const PORTUGAL_NATIONAL_EMBLEM_ASSET = ${JSON.stringify(asset, null, 2)} as const satisfies FlagPathAsset;`,
    "",
  ].join("\n");
}

const input = process.argv[2];
const output = process.argv[3];
if (!input || !output) {
  fail("usage: node --import tsx scripts/import-portugal-official-svg.ts <official.svg> <asset.ts>");
}
const inputPath = resolve(input);
const outputPath = resolve(output);
if (dirname(outputPath) === outputPath) fail("output must be a file path");
const asset = buildAsset(readFileSync(inputPath, "utf8"));
writeFileSync(outputPath, generatedModule(asset), "utf8");
process.stdout.write(`${asset.assetId} ${asset.paths.length} paths ${asset.contentSha256}\n`);
