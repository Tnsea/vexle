import {
  flagCatalog,
  flagModelDetail,
  flagPatternRegionColors,
  flagPatternRegionIndexAt,
  type FlagPattern,
} from "@/lib/flag-catalog";
import { resolveFlagModel } from "@/lib/flag-model";
import {
  applyCanvasFlagValidMask,
  flagValidMaskFor,
  strokeCanvasFlagSurface,
} from "@/lib/flag-valid-mask";
import { renderFixedSymbols } from "@/lib/flag-symbols";
import type { FlagDefinition } from "@/types/game";

function horizontal(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: string[],
) {
  colors.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect(0, (height / colors.length) * index, width, height / colors.length);
  });
}

function vertical(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  colors: string[],
) {
  colors.forEach((color, index) => {
    context.fillStyle = color;
    context.fillRect((width / colors.length) * index, 0, width / colors.length, height);
  });
}

function drawBasePattern(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: FlagPattern,
) {
  if (pattern.kind === "horizontal") {
    horizontal(context, width, height, pattern.colors);
    return;
  }
  if (pattern.kind === "vertical") {
    vertical(context, width, height, pattern.colors);
    return;
  }
  if (pattern.kind === "disc") {
    context.fillStyle = pattern.field;
    context.fillRect(0, 0, width, height);
    context.fillStyle = pattern.dot;
    context.beginPath();
    context.arc(
      width * (0.5 + (pattern.offsetX ?? 0)),
      height / 2,
      Math.min(width, height) * pattern.radius,
      0,
      Math.PI * 2,
    );
    context.fill();
    return;
  }
  if (pattern.kind === "nordic") {
    context.fillStyle = pattern.field;
    context.fillRect(0, 0, width, height);
    context.fillStyle = pattern.cross;
    context.fillRect(width * 0.28, 0, width * 0.12, height);
    context.fillRect(0, height * 0.42, width, height * 0.16);
    return;
  }
  if (pattern.kind === "template") {
    const palette = pattern.colors.map(hexToRgb);
    const image = context.createImageData(width, height);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const color = palette[flagPatternRegionIndexAt(pattern, x / width, y / height)] ?? palette[0]!;
        const offset = (y * width + x) * 4;
        image.data[offset] = color[0];
        image.data[offset + 1] = color[1];
        image.data[offset + 2] = color[2];
        image.data[offset + 3] = 255;
      }
    }
    context.putImageData(image, 0, 0);
    return;
  }
  horizontal(context, width, height, ["#ffffff", "#d7141a"]);
  context.fillStyle = "#11457e";
  context.beginPath();
  context.moveTo(0, 0);
  context.lineTo(width * 0.5, height / 2);
  context.lineTo(0, height);
  context.closePath();
  context.fill();
}

function drawPattern(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: FlagPattern,
) {
  drawBasePattern(context, width, height, pattern);
  renderFixedSymbols(
    context,
    width,
    height,
    pattern.fixedSymbols,
    flagPatternRegionColors(pattern),
  );
}

function toFlagDefinition(flag: (typeof flagCatalog)[number]): FlagDefinition {
  return {
    code: flag.code,
    country: flag.country,
    modelDetail: flagModelDetail(flag),
    validMask: flagValidMaskFor(flag.pattern) ?? undefined,
    draw: (context, width, height) => drawPattern(context, width, height, flag.pattern),
  };
}

export const flags: FlagDefinition[] = flagCatalog.map(toFlagDefinition);

export function resolveFlagDefinition(
  code: string,
  flagModelVersion: string | null | undefined,
  canonicalAssetHash: string | null | undefined,
) {
  const resolved = resolveFlagModel(code, flagModelVersion, canonicalAssetHash);
  return resolved ? toFlagDefinition(resolved.flag) : null;
}

export function renderFlag(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  flag: FlagDefinition,
) {
  context.clearRect(0, 0, width, height);
  context.save();
  flag.draw(context, width, height);
  context.restore();
  applyCanvasFlagValidMask(context, flag.validMask ?? null, width, height);
  strokeCanvasFlagSurface(
    context,
    flag.validMask ?? null,
    width,
    height,
    "rgba(0, 0, 0, 0.18)",
    2,
  );
}

export function colorDistance(a: number[], b: number[]) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
}
