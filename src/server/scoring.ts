import { PNG } from "pngjs";

import { findFlag, type FlagPattern } from "@/lib/flag-catalog";

export const CANVAS_WIDTH = 900;
export const CANVAS_HEIGHT = 540;
export const SCORE_ALGORITHM_VERSION = "pixel-distance-v1";
const MAX_PNG_BYTES = 3 * 1024 * 1024;
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

export class InvalidDrawingError extends Error {}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16)) as [
    number,
    number,
    number,
  ];
}

function patternColor(
  pattern: FlagPattern,
  x: number,
  y: number,
  width: number,
  height: number,
) {
  if (pattern.kind === "horizontal") {
    const index = Math.min(pattern.colors.length - 1, Math.floor((y / height) * pattern.colors.length));
    return hexToRgb(pattern.colors[index]);
  }
  if (pattern.kind === "vertical") {
    const index = Math.min(pattern.colors.length - 1, Math.floor((x / width) * pattern.colors.length));
    return hexToRgb(pattern.colors[index]);
  }
  if (pattern.kind === "disc") {
    const centerX = width * (0.5 + (pattern.offsetX ?? 0));
    const centerY = height / 2;
    const radius = Math.min(width, height) * pattern.radius;
    return hexToRgb(Math.hypot(x - centerX, y - centerY) <= radius ? pattern.dot : pattern.field);
  }
  if (pattern.kind === "nordic") {
    const inCross =
      (x >= width * 0.28 && x < width * 0.4) ||
      (y >= height * 0.42 && y < height * 0.58);
    return hexToRgb(inCross ? pattern.cross : pattern.field);
  }

  const triangleLimit = width * 0.5 * (1 - Math.abs((2 * y) / height - 1));
  if (x <= triangleLimit) return hexToRgb("#11457e");
  return hexToRgb(y < height / 2 ? "#ffffff" : "#d7141a");
}

function expectedColor(pattern: FlagPattern, x: number, y: number) {
  const base = patternColor(pattern, x, y, CANVAS_WIDTH, CANVAS_HEIGHT);
  const isBorder = x < 2 || y < 2 || x >= CANVAS_WIDTH - 2 || y >= CANVAS_HEIGHT - 2;
  return isBorder
    ? base.map((channel) => Math.round(channel * 0.82))
    : base;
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

export function scoreDrawing(flagCode: string, drawingDataUrl: string) {
  const flag = findFlag(flagCode);
  if (!flag) throw new InvalidDrawingError("The requested flag is not supported.");
  const { png, buffer } = decodeDataUrl(drawingDataUrl);
  let total = 0;
  let earned = 0;

  for (let y = 0; y < png.height; y += 12) {
    for (let x = 0; x < png.width; x += 12) {
      const index = (y * png.width + x) * 4;
      const alpha = png.data[index + 3] / 255;
      const yours = [0, 1, 2].map(
        (channel) => png.data[index + channel] * alpha + 255 * (1 - alpha),
      );
      const expected = expectedColor(flag.pattern, x, y);
      const distance = Math.hypot(
        yours[0] - expected[0],
        yours[1] - expected[1],
        yours[2] - expected[2],
      );
      earned += Math.max(0, 1 - distance / 260);
      total += 1;
    }
  }

  const score = Math.max(0, Math.min(100, Math.round((earned / total) * 100)));
  return { score, png: buffer };
}
