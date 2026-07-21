import assert from "node:assert/strict";
import test from "node:test";

import { findFlag } from "@/lib/flag-catalog";
import { SCORE_BREAKDOWN_VERSION, type ScoreComponentKey } from "@/lib/score-breakdown";
import { SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import {
  flagPatternPngDataUrl,
  irelandPngDataUrl,
  japanPngDataUrl,
  verticalTricolourPngDataUrl,
} from "./helpers";

const IRELAND = [
  [0x16, 0x9b, 0x62],
  [0xff, 0xff, 0xff],
  [0xff, 0x88, 0x3e],
] as const;

function componentScore(
  result: ReturnType<typeof scoreDrawing>,
  key: ScoreComponentKey,
) {
  return result.breakdown.components.find((component) => component.key === key)?.score;
}

test("spatial-colour-v4 gives an exact flag a deterministic perfect breakdown", () => {
  const exactDrawing = irelandPngDataUrl();
  const first = scoreDrawing("ie", exactDrawing);
  assert.equal(SCORE_ALGORITHM_VERSION, "spatial-colour-v4");
  assert.equal(first.score, 100);
  assert.equal(first.breakdown.version, SCORE_BREAKDOWN_VERSION);
  assert.equal(
    first.breakdown.components.reduce((sum, component) => sum + component.weight, 0),
    100,
  );
  assert.ok(first.breakdown.components.every((component) => component.score === 100));

  for (let run = 0; run < 20; run += 1) {
    const repeated = scoreDrawing("ie", exactDrawing);
    assert.deepEqual(repeated.breakdown, first.breakdown);
    assert.equal(repeated.score, first.score);
  }
});

test("position is scored separately from palette and area balance", () => {
  const swapped = scoreDrawing(
    "ie",
    verticalTricolourPngDataUrl([IRELAND[2], IRELAND[1], IRELAND[0]]),
  );
  assert.equal(componentScore(swapped, "palette"), 100);
  assert.equal(componentScore(swapped, "proportion"), 100);
  assert.equal(componentScore(swapped, "edges"), 100);
  assert.ok((componentScore(swapped, "placement") ?? 100) < 50);
  assert.ok(swapped.score < 80);
});

test("nearby shades and softly shifted boundaries receive tolerance", () => {
  const approximate = scoreDrawing(
    "ie",
    verticalTricolourPngDataUrl([
      [0x20, 0x91, 0x64],
      [0xf4, 0xf2, 0xed],
      [0xf6, 0x8f, 0x4b],
    ]),
  );
  const shifted = scoreDrawing(
    "ie",
    verticalTricolourPngDataUrl(IRELAND, [0.36, 0.69]),
  );
  assert.ok((componentScore(approximate, "palette") ?? 0) >= 90);
  assert.ok(approximate.score >= 90);
  assert.ok((componentScore(shifted, "edges") ?? 0) >= 70);
  assert.ok(shifted.score >= 80);
});

test("built-in structures are scored and a visible attempt beats an omitted structure", () => {
  const exact = scoreDrawing("jp", japanPngDataUrl());
  const shifted = scoreDrawing("jp", japanPngDataUrl({ offsetX: 0.08 }));
  const omitted = scoreDrawing("jp", japanPngDataUrl({ includeDisc: false }));
  assert.equal(componentScore(exact, "structure"), 100);
  assert.ok(
    (componentScore(shifted, "structure") ?? 0) >
      (componentScore(omitted, "structure") ?? 100),
  );
  assert.equal(componentScore(omitted, "structure"), 0);
  assert.ok(shifted.score > omitted.score);
});

test("fixed key-emblem layers are scored without becoming editable regions", () => {
  for (const code of ["cl", "ca", "in", "sg", "bf", "jo", "ne", "la"]) {
    const flag = findFlag(code);
    assert.ok(flag?.pattern.fixedSymbols?.length);
    const exact = scoreDrawing(code, flagPatternPngDataUrl(flag.pattern));
    const omitted = scoreDrawing(
      code,
      flagPatternPngDataUrl({ ...flag.pattern, fixedSymbols: [] }),
    );
    assert.equal(componentScore(exact, "emblem"), 100, code);
    assert.ok((componentScore(omitted, "emblem") ?? 100) < 100, code);
    assert.ok(exact.score > omitted.score, code);
  }
});
