import assert from "node:assert/strict";
import test from "node:test";

import {
  NEPAL_CRIMSON,
  NEPAL_DEEP_BLUE,
  NEPAL_MOON_TOTAL_RAY_COUNT,
  NEPAL_MOON_VISIBLE_RAY_COUNT,
  NEPAL_SCHEDULE_ONE_OFFICIAL_URL,
  NEPAL_SUN_RAY_COUNT,
  NEPAL_WHITE,
  nepalScheduleOneGeometry,
  nepalSymbols,
  nepalValidMask,
} from "@/lib/flag-scenes-wave-d-np";
import {
  compileFixedSymbols,
  compiledFixedSymbolContains,
  fixedStarPoints,
  fixedSymbolColorAt,
  validateFixedSymbols,
} from "@/lib/flag-symbols";
import {
  flagValidMaskContains,
  validateFlagValidMask,
} from "@/lib/flag-valid-mask";

function approximately(actual: number, expected: number, epsilon = 1e-6) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test("Nepal geometry is pinned to the official Schedule 1 construction", () => {
  assert.match(NEPAL_SCHEDULE_ONE_OFFICIAL_URL, /^https:\/\/giwmscdnone\.gov\.np\//);
  assert.doesNotThrow(() => validateFlagValidMask(nepalValidMask));
  assert.equal(nepalValidMask.polygons.length, 1);
  assert.equal(nepalValidMask.polygons[0]?.outer.length, 5);

  const outer = nepalScheduleOneGeometry.outerBoundary;
  const xs = outer.map(([x]) => x);
  const ys = outer.map(([, y]) => y);
  approximately(Math.min(...ys), 0);
  approximately(Math.max(...ys), 180);
  approximately(Math.max(...xs) - Math.min(...xs), 147.660765798);
  approximately((Math.min(...xs) + Math.max(...xs)) / 2, 150);
  assert.deepEqual(outer, [
    [76.169617101, 0],
    [223.830382899, 92.469092253],
    [130.615947118, 92.469092253],
    [218.146854865, 180],
    [76.169617101, 180],
  ]);

  assert.deepEqual(nepalScheduleOneGeometry.innerBoundary, [
    [81.497298152, 9.622456466],
    [205.284695015, 87.141411202],
    [117.753787268, 87.141411202],
    [205.284695015, 174.672318949],
    [81.497298152, 174.672318949],
  ]);
});

test("the full blue-edged silhouette is the valid drawing and scoring surface", () => {
  assert.equal(flagValidMaskContains(nepalValidMask, 79, 100), true);
  assert.equal(flagValidMaskContains(nepalValidMask, 112, 90), true);
  assert.equal(flagValidMaskContains(nepalValidMask, 0, 0), false);
  assert.equal(flagValidMaskContains(nepalValidMask, 299, 179), false);

  const compiled = compileFixedSymbols(nepalSymbols);
  const border = compiled.find(({ scoringGroup }) => scoringGroup === "np-deep-blue-border");
  assert.ok(border);
  assert.equal(border.symbol.kind, "path");
  assert.equal(border.symbol.fillRule, "evenodd");
  assert.equal(border.color, NEPAL_DEEP_BLUE);
  assert.equal(border.role, "geometry");
  assert.equal(border.scoringRole, "structural");
  assert.equal(compiledFixedSymbolContains(border, 79, 100), true);
  assert.equal(compiledFixedSymbolContains(border, 100, 100), false);
});

test("fixed symbols preserve an editable crimson field and only lock border and emblems", () => {
  assert.equal(validateFixedSymbols(nepalSymbols), true);
  const compiled = compileFixedSymbols(nepalSymbols);
  assert.equal(compiled.length, 6);
  assert.equal(compiled.some(({ color }) => color === NEPAL_CRIMSON), false);
  assert.ok(compiled.every(({ color }) => color === NEPAL_DEEP_BLUE || color === NEPAL_WHITE));

  assert.equal(fixedSymbolColorAt(nepalSymbols, 100 / 300, 100 / 180), null);
  const [moonX, moonY] = nepalScheduleOneGeometry.moon.rayCenter;
  const [sunX, sunY] = nepalScheduleOneGeometry.sun.center;
  assert.equal(fixedSymbolColorAt(nepalSymbols, moonX / 300, moonY / 180), NEPAL_WHITE);
  assert.equal(fixedSymbolColorAt(nepalSymbols, sunX / 300, sunY / 180), NEPAL_WHITE);
});

test("the moon exposes eight of sixteen semantic rays and the sun has twelve", () => {
  assert.equal(NEPAL_MOON_VISIBLE_RAY_COUNT, 8);
  assert.equal(NEPAL_MOON_TOTAL_RAY_COUNT, 16);
  assert.equal(NEPAL_SUN_RAY_COUNT, 12);

  const compiled = compileFixedSymbols(nepalSymbols);
  const moonRay = compiled.find(({ scoringGroup, symbol }) =>
    scoringGroup === "np-moon-rays" && symbol.kind === "star"
  );
  if (!moonRay || moonRay.symbol.kind !== "star") {
    assert.fail("expected the 16-ray moon star");
  }
  const moonStar = moonRay.symbol;
  assert.equal(moonStar.points, 16);
  assert.equal(moonRay.stencils.length, 1);
  assert.equal(moonRay.stencils[0]?.stencil.id, "np-eight-visible-moon-rays");

  const moonOuterTips = fixedStarPoints(moonStar).filter((_, index) => index % 2 === 0);
  assert.equal(moonOuterTips.length, 16);
  assert.equal(
    moonOuterTips.filter(([, y]) => y < moonStar.y).length,
    NEPAL_MOON_VISIBLE_RAY_COUNT,
  );

  const sunRay = compiled.find(({ scoringGroup, symbol }) =>
    scoringGroup === "np-twelve-ray-sun" && symbol.kind === "star"
  );
  if (!sunRay || sunRay.symbol.kind !== "star") {
    assert.fail("expected the twelve-ray sun star");
  }
  assert.equal(sunRay.symbol.points, 12);
  approximately(sunRay.symbol.rotation, -90);
});
