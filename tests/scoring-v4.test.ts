import assert from "node:assert/strict";
import test from "node:test";

import {
  findFlag,
  flagCatalog,
  flagPatternBaseColorAt,
  type FlagPattern,
} from "@/lib/flag-catalog";
import type { ScoreComponentKey } from "@/lib/score-breakdown";
import { SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import {
  flagPatternPngDataUrl,
  irelandPngDataUrl,
  japanPngDataUrl,
  pixelPngDataUrl,
} from "./helpers";

function componentScore(
  result: ReturnType<typeof scoreDrawing>,
  key: ScoreComponentKey,
) {
  return result.breakdown.components.find((component) => component.key === key)?.score;
}

function flagOrThrow(code: string) {
  const flag = findFlag(code);
  assert.ok(flag, `${code} must exist in the catalog`);
  return flag;
}

function withoutFixedSymbols(pattern: FlagPattern) {
  return { ...pattern, fixedSymbols: [] } as FlagPattern;
}

function withoutDecorativeSymbols(pattern: FlagPattern) {
  return {
    ...pattern,
    fixedSymbols: pattern.fixedSymbols?.filter((node) =>
      node.kind === "group" || node.kind === "repeat" || node.scoringRole !== "decorative"
    ),
  } as FlagPattern;
}

function rgbFromHex(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) =>
    Number.parseInt(value.slice(offset, offset + 2), 16)
  ) as [number, number, number];
}

test("v4 activates the versioned breakdown and exact no-symbol weights", () => {
  const result = scoreDrawing("ie", irelandPngDataUrl());
  const resolvedModelResult = scoreDrawing(flagOrThrow("ie"), irelandPngDataUrl());
  assert.equal(SCORE_ALGORITHM_VERSION, "spatial-colour-v4");
  assert.equal(result.breakdown.version, "score-breakdown-v3");
  assert.equal(result.score, 100);
  assert.deepEqual(resolvedModelResult.breakdown, result.breakdown);
  assert.deepEqual(
    Object.fromEntries(result.breakdown.components.map(({ key, weight }) => [key, weight])),
    { placement: 45, palette: 20, proportion: 20, edges: 15 },
  );
});

test("all 120 canonical drawings score 100 and every weight plan sums to 100", () => {
  assert.equal(flagCatalog.length, 120);
  for (const flag of flagCatalog) {
    const result = scoreDrawing(flag.code, flagPatternPngDataUrl(flag.pattern));
    assert.equal(result.score, 100, `${flag.code} ${flag.country}`);
    assert.ok(
      result.breakdown.components.every((component) => component.score === 100),
      `${flag.code} should have a perfect component breakdown`,
    );
    assert.equal(
      result.breakdown.components.reduce((sum, component) => sum + component.weight, 0),
      100,
      `${flag.code} weights`,
    );
  }
});

test("the four scoring-role combinations use the frozen v4 weights", () => {
  const cases = [
    ["ie", { placement: 45, palette: 20, proportion: 20, edges: 15 }],
    ["jp", { placement: 36, palette: 16, proportion: 16, edges: 12, structure: 20 }],
    ["cl", { placement: 40, palette: 18, proportion: 18, edges: 13, emblem: 11 }],
    ["ph", { placement: 31, palette: 14, proportion: 14, edges: 10, structure: 20, emblem: 11 }],
  ] as const;
  for (const [code, weights] of cases) {
    const flag = flagOrThrow(code);
    const result = scoreDrawing(code, flagPatternPngDataUrl(flag.pattern));
    assert.deepEqual(
      Object.fromEntries(result.breakdown.components.map(({ key, weight }) => [key, weight])),
      weights,
      code,
    );
  }
});

test("omitting required structural groups caps Japan, UK, Kuwait, and Myanmar at 80", () => {
  const omittedJapan = scoreDrawing("jp", japanPngDataUrl({ includeDisc: false }));
  assert.equal(componentScore(omittedJapan, "structure"), 0);
  assert.ok(omittedJapan.score <= 80);

  for (const code of ["gb", "kw", "mm"]) {
    const flag = flagOrThrow(code);
    const omitted = scoreDrawing(
      code,
      flagPatternPngDataUrl(withoutFixedSymbols(flag.pattern)),
    );
    assert.equal(componentScore(omitted, "structure"), 0, code);
    assert.ok(omitted.score <= 80, `${code}: ${omitted.score}`);
  }
});

test("an omitted key emblem preserves a perfect core but scores exactly 89", () => {
  for (const code of ["cl", "pa", "sn"]) {
    const flag = flagOrThrow(code);
    const omitted = scoreDrawing(
      code,
      flagPatternPngDataUrl(withoutFixedSymbols(flag.pattern)),
    );
    assert.equal(componentScore(omitted, "placement"), 100, code);
    assert.equal(componentScore(omitted, "palette"), 100, code);
    assert.equal(componentScore(omitted, "proportion"), 100, code);
    assert.equal(componentScore(omitted, "edges"), 100, code);
    assert.equal(componentScore(omitted, "emblem"), 0, code);
    assert.equal(omitted.score, 89, code);
  }
});

test("decorative artwork is excluded from both palette and total score", () => {
  for (const code of ["es", "do"]) {
    const flag = flagOrThrow(code);
    const omitted = scoreDrawing(
      code,
      flagPatternPngDataUrl(withoutDecorativeSymbols(flag.pattern)),
    );
    assert.equal(omitted.score, 100, code);
    assert.ok(omitted.breakdown.components.every((component) => component.score === 100), code);
    assert.equal(componentScore(omitted, "emblem"), undefined, code);
  }
});

test("same-colour flooding inside an emblem window loses semantic precision", () => {
  const flag = flagOrThrow("cl");
  const flooded = pixelPngDataUrl((x, y, width, height) => {
    if (x >= 100 && x <= 260 && y >= 55 && y <= 215) return [255, 255, 255];
    return rgbFromHex(flagPatternBaseColorAt(flag.pattern, x, y, width, height));
  });
  const result = scoreDrawing("cl", flooded);
  assert.ok((componentScore(result, "emblem") ?? 100) < 100);
  assert.ok(result.score < 100);
});

test("semantic displacement falls monotonically with distance", () => {
  const exact = scoreDrawing("jp", japanPngDataUrl());
  const near = scoreDrawing("jp", japanPngDataUrl({ offsetX: 0.04 }));
  const far = scoreDrawing("jp", japanPngDataUrl({ offsetX: 0.12 }));
  const omitted = scoreDrawing("jp", japanPngDataUrl({ includeDisc: false }));
  const scores = [exact, near, far, omitted].map((result) =>
    componentScore(result, "structure") ?? -1
  );
  assert.ok(scores[0]! > scores[1]!);
  assert.ok(scores[1]! > scores[2]!);
  assert.ok(scores[2]! > scores[3]!);
});

test("a small seven-point emblem still receives the minimum semantic probe coverage", () => {
  const flag = flagOrThrow("jo");
  const exact = scoreDrawing("jo", flagPatternPngDataUrl(flag.pattern));
  const omitted = scoreDrawing(
    "jo",
    flagPatternPngDataUrl(withoutFixedSymbols(flag.pattern)),
  );
  assert.equal(componentScore(exact, "emblem"), 100);
  assert.equal(componentScore(omitted, "emblem"), 0);
  assert.ok(exact.score > omitted.score);
});
