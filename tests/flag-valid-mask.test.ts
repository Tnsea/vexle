import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { PNG } from "pngjs";

import {
  flagPatternColorAt,
  type FlagCatalogEntry,
  type FlagPattern,
} from "@/lib/flag-catalog";
import { canonicalFlagModelSource } from "@/lib/flag-model";
import { fixedEllipse } from "@/lib/flag-symbols";
import {
  canonicalFlagValidMask,
  flagValidMaskContains,
  flagValidMaskContainsCanvasPoint,
  flagValidMaskSvgPathData,
  validateFlagValidMask,
  withFlagValidMask,
} from "@/lib/flag-valid-mask";
import { scoreDrawing } from "@/server/scoring";
import type { FlagValidMask } from "@/types/game";
import { pixelPngDataUrl } from "./helpers";

const leftHalfMask = {
  version: "flag-valid-mask-v1",
  polygons: [{ outer: [[0, 0], [150, 0], [150, 180], [0, 180]] }],
} as const satisfies FlagValidMask;

const maskWithHole = {
  version: "flag-valid-mask-v1",
  polygons: [{
    outer: [[0, 0], [300, 0], [300, 180], [0, 180]],
    holes: [[[120, 60], [180, 60], [180, 120], [120, 120]]],
  }],
} as const satisfies FlagValidMask;

function rgbFromHex(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16)
  ) as [number, number, number];
}

function testFlag(pattern: FlagPattern, code = "zz"): FlagCatalogEntry {
  return { code, country: "Masked test flag", pattern };
}

function digest(source: string) {
  return createHash("sha256").update(source).digest("hex");
}

test("valid-mask polygons union while holes and points outside the viewport shape are excluded", () => {
  validateFlagValidMask(leftHalfMask);
  assert.equal(flagValidMaskContains(null, 299, 179), true);
  assert.equal(flagValidMaskContains(leftHalfMask, 75, 90), true);
  assert.equal(flagValidMaskContains(leftHalfMask, 150, 90), true, "outer boundary is valid");
  assert.equal(flagValidMaskContains(leftHalfMask, 151, 90), false);

  assert.equal(flagValidMaskContains(maskWithHole, 20, 20), true);
  assert.equal(flagValidMaskContains(maskWithHole, 150, 90), false);
  assert.equal(flagValidMaskContains(maskWithHole, 120, 90), false, "hole boundary is excluded");
  assert.equal(flagValidMaskContainsCanvasPoint(leftHalfMask, 450, 270, 900, 540), true);
  assert.equal(flagValidMaskContainsCanvasPoint(leftHalfMask, 451, 270, 900, 540), false);
  assert.equal(flagValidMaskContainsCanvasPoint(leftHalfMask, 10, 10, 0, 540), false);

  const svgPath = flagValidMaskSvgPathData(maskWithHole);
  assert.match(svgPath, /^M0 0L300 0L300 180L0 180Z/);
  assert.match(svgPath, /M120 120L180 120L180 60L120 60Z$/);

  assert.throws(
    () => validateFlagValidMask({
      version: "flag-valid-mask-v1",
      polygons: [{ outer: [[0, 0], [50, 50], [100, 100]] }],
    }),
    /non-zero area/,
  );
  assert.throws(
    () => validateFlagValidMask({
      version: "flag-valid-mask-v1",
      polygons: [{ outer: [[0, 0], [301, 0], [0, 10]] }],
    }),
    /300 x 180/,
  );
  assert.throws(
    () => validateFlagValidMask({
      version: "flag-valid-mask-v1",
      polygons: [{ outer: [[0, 0], [20, 0], [0, 20]], opacity: 0.5 }],
    }),
    /unsupported fields: opacity/,
    "accepted mask configuration must never escape the canonical hash",
  );
});

test("canonical model source includes normalized mask geometry without changing unmasked sources", () => {
  const basePattern = {
    kind: "horizontal",
    colors: ["#cc0000", "#0000cc"],
  } satisfies FlagPattern;
  const unmasked = canonicalFlagModelSource(testFlag(basePattern));
  const masked = canonicalFlagModelSource(testFlag(withFlagValidMask(basePattern, leftHalfMask)));
  const parsed = JSON.parse(masked) as { validMask: ReturnType<typeof canonicalFlagValidMask> };

  assert.deepEqual(parsed.validMask, canonicalFlagValidMask(leftHalfMask));
  assert.notEqual(digest(masked), digest(unmasked));
  assert.equal(Object.hasOwn(JSON.parse(unmasked), "validMask"), false);

  const changedMask = withFlagValidMask(basePattern, {
    ...leftHalfMask,
    polygons: [{ outer: [[0, 0], [149, 0], [149, 180], [0, 180]] }],
  });
  assert.notEqual(
    digest(canonicalFlagModelSource(testFlag(changedMask))),
    digest(masked),
    "every published mask change must update the canonical asset hash",
  );
});

test("core, edge, and semantic scores ignore pixels outside the valid flag surface", () => {
  const pattern = withFlagValidMask({
    kind: "horizontal",
    colors: ["#cc0000", "#0000cc"],
    fixedSymbols: [fixedEllipse(145, 90, 30, 30, "#ffdd00", "emblem", {
      scoringRole: "key-emblem",
      scoringGroup: "cropped-disc",
    })],
  } satisfies FlagPattern, leftHalfMask);
  const flag = testFlag(pattern);
  const drawing = pixelPngDataUrl((x, y, width, height) => {
    const designX = (x / width) * 300;
    const designY = (y / height) * 180;
    return flagValidMaskContains(leftHalfMask, designX, designY)
      ? rgbFromHex(flagPatternColorAt(pattern, x, y, width, height))
      : [0xff, 0x00, 0xff];
  });
  const result = scoreDrawing(flag, drawing);

  assert.equal(result.score, 100);
  assert.ok(result.breakdown.components.every(({ score }) => score === 100));
  const sanitized = PNG.sync.read(result.png);
  const insideOffset = (270 * sanitized.width + 225) * 4;
  const outsideOffset = (270 * sanitized.width + 675) * 4;
  assert.equal(sanitized.data[insideOffset + 3], 255, "valid flag pixels remain opaque");
  assert.equal(sanitized.data[outsideOffset + 3], 0, "stored PNG is transparent outside the mask");
  assert.deepEqual(
    Array.from(sanitized.data.subarray(outsideOffset, outsideOffset + 4)),
    [0, 0, 0, 0],
    "outside pixels cannot leak into Gallery, thumbnail, or public-share consumers",
  );

  const wrongInside = pixelPngDataUrl((x, y, width, height) => {
    const designX = (x / width) * 300;
    const designY = (y / height) * 180;
    return flagValidMaskContains(leftHalfMask, designX, designY)
      ? [0xff, 0xff, 0xff]
      : rgbFromHex(flagPatternColorAt(pattern, x, y, width, height));
  });
  assert.ok(scoreDrawing(flag, wrongInside).score < 100);
});

test("holes are removed from every core scoring denominator", () => {
  const pattern = withFlagValidMask({
    kind: "vertical",
    colors: ["#008000", "#ffffff", "#ff8000"],
  } satisfies FlagPattern, maskWithHole);
  const flag = testFlag(pattern);
  const drawing = pixelPngDataUrl((x, y, width, height) => {
    const designX = (x / width) * 300;
    const designY = (y / height) * 180;
    return flagValidMaskContains(maskWithHole, designX, designY)
      ? rgbFromHex(flagPatternColorAt(pattern, x, y, width, height))
      : [0x5a, 0x11, 0x99];
  });

  const result = scoreDrawing(flag, drawing);
  assert.equal(result.score, 100);
  assert.ok(result.breakdown.components.every(({ score }) => score === 100));
});
