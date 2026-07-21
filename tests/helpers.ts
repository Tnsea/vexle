import { PNG } from "pngjs";

import type { DrawingTimeline } from "@/lib/drawing-timeline";
import { flagPatternColorAt, type FlagPattern } from "@/lib/flag-catalog";

type PixelColour = readonly [number, number, number, number?];

export function sampleDrawingTimeline(): DrawingTimeline {
  return {
    version: "drawing-timeline-v1",
    canvas: { width: 900, height: 540 },
    durationMs: 1_200,
    events: [
      {
        tool: "brush",
        color: "#169b62",
        size: 16,
        startedAtMs: 100,
        endedAtMs: 600,
        points: [
          { x: 0.15, y: 0.2, atMs: 100 },
          { x: 0.3, y: 0.8, atMs: 600 },
        ],
      },
      {
        tool: "rect",
        color: "#ff883e",
        size: 16,
        startedAtMs: 700,
        endedAtMs: 1_100,
        from: { x: 0.66, y: 0 },
        to: { x: 1, y: 1 },
      },
    ],
  };
}

export function pixelPngDataUrl(
  pixelAt: (x: number, y: number, width: number, height: number) => PixelColour,
  width = 900,
  height = 540,
) {
  const png = new PNG({ width, height });
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const [red, green, blue, alpha = 255] = pixelAt(x, y, width, height);
      const index = (y * width + x) * 4;
      png.data[index] = red;
      png.data[index + 1] = green;
      png.data[index + 2] = blue;
      png.data[index + 3] = alpha;
    }
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}

export function verticalTricolourPngDataUrl(
  colours: readonly [PixelColour, PixelColour, PixelColour],
  stops: readonly [number, number] = [1 / 3, 2 / 3],
) {
  return pixelPngDataUrl((x, _y, width) =>
    x / width < stops[0] ? colours[0] : x / width < stops[1] ? colours[1] : colours[2],
  );
}

export function japanPngDataUrl(options: { includeDisc?: boolean; offsetX?: number } = {}) {
  const includeDisc = options.includeDisc ?? true;
  const offsetX = options.offsetX ?? 0;
  return pixelPngDataUrl((x, y, width, height) => {
    const centerX = width * (0.5 + offsetX);
    const radius = Math.min(width, height) * 0.28;
    return includeDisc && Math.hypot(x - centerX, y - height / 2) <= radius
      ? [0xbc, 0x00, 0x2d]
      : [0xff, 0xff, 0xff];
  });
}

function rgbFromHex(hex: string): PixelColour {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16)) as [
    number,
    number,
    number,
  ];
}

export function flagPatternPngDataUrl(pattern: FlagPattern) {
  return pixelPngDataUrl((x, y, width, height) =>
    rgbFromHex(flagPatternColorAt(pattern, x, y, width, height)),
  );
}

export function solidPngDataUrl(width = 900, height = 540, red = 255, green = 255, blue = 255) {
  const png = new PNG({ width, height });
  for (let index = 0; index < png.data.length; index += 4) {
    png.data[index] = red;
    png.data[index + 1] = green;
    png.data[index + 2] = blue;
    png.data[index + 3] = 255;
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}

export function irelandPngDataUrl() {
  const png = new PNG({ width: 900, height: 540 });
  const colors = [
    [0x16, 0x9b, 0x62],
    [0xff, 0xff, 0xff],
    [0xff, 0x88, 0x3e],
  ];
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      const index = (y * png.width + x) * 4;
      const stripe = Math.min(2, Math.floor((x / png.width) * 3));
      const border = x < 2 || y < 2 || x >= png.width - 2 || y >= png.height - 2;
      const color = colors[stripe];
      png.data[index] = border ? Math.round(color[0] * 0.82) : color[0];
      png.data[index + 1] = border ? Math.round(color[1] * 0.82) : color[1];
      png.data[index + 2] = border ? Math.round(color[2] * 0.82) : color[2];
      png.data[index + 3] = 255;
    }
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}
