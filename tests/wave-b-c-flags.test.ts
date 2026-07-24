import assert from "node:assert/strict";
import test from "node:test";

import {
  findFlag,
  flagCatalog,
  flagPatternColorAt,
  type FlagPattern,
  validateFlagCatalog,
} from "@/lib/flag-catalog";
import {
  compileFixedSymbols,
  compiledFixedSymbolBounds,
  compiledFixedSymbolContains,
} from "@/lib/flag-symbols";

function flagOrThrow(code: string) {
  const flag = findFlag(code);
  assert.ok(flag, `${code} must exist in the catalog`);
  return flag;
}

function colorAt(code: string, x: number, y: number) {
  const flag = flagOrThrow(code);
  return flagPatternColorAt(flag.pattern, x, y, 300, 180).toLowerCase();
}

function colorAtWithTemplateColors(
  code: string,
  colors: string[],
  x: number,
  y: number,
) {
  const pattern = flagOrThrow(code).pattern;
  assert.equal(pattern.kind, "template");
  const recolored: FlagPattern = { ...pattern, colors };
  return flagPatternColorAt(recolored, x, y, 300, 180).toLowerCase();
}

function approximately(actual: number, expected: number, epsilon = 0.001) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test("Wave B and pure-geometry Wave C entries expand the catalog without changing Daily v1", () => {
  assert.equal(flagCatalog.length, 120);
  assert.equal(validateFlagCatalog(), true);
  assert.deepEqual(
    ["cn", "us", "tr", "pk", "ma", "dz", "za", "kr"].map((code) =>
      flagOrThrow(code).modelDetail
    ),
    Array.from({ length: 8 }, () => "complete"),
  );
});

test("China and the United States retain their official repeated-star geometry", () => {
  assert.equal(colorAt("cn", 50, 45), "#ffde00");
  assert.equal(colorAt("cn", 100, 18), "#ffde00");
  assert.equal(colorAt("cn", 150, 120), "#ee1c25");

  assert.equal(colorAt("us", 200, 6), "#b22234");
  assert.equal(colorAt("us", 200, 20), "#ffffff");
  assert.equal(colorAt("us", 60, 50), "#3c3b6e");
  assert.equal(colorAt("us", 10, 9.692), "#ffffff");

  const unitedStates = flagOrThrow("us");
  const compiled = compileFixedSymbols(unitedStates.pattern.fixedSymbols);
  assert.equal(compiled.filter(({ scoringGroup }) => scoringGroup === "us-fifty-stars").length, 50);
  assert.equal(compiled.length, 57);
});

test("Türkiye and Pakistan use official compound crescents and star construction", () => {
  assert.equal(colorAt("tr", 62, 90), "#ffffff");
  assert.equal(colorAt("tr", 112.5, 90), "#e30a17");
  assert.equal(colorAt("tr", 164.167, 90), "#ffffff");

  const turkiye = compileFixedSymbols(flagOrThrow("tr").pattern.fixedSymbols);
  const turkiyeCrescent = turkiye.find(({ scoringGroup }) => scoringGroup === "tr-crescent");
  const turkiyeStar = turkiye.find(({ scoringGroup }) => scoringGroup === "tr-star");
  assert.ok(turkiyeCrescent?.symbol.kind === "path");
  assert.ok(turkiyeStar?.symbol.kind === "star");
  assert.equal(turkiyeCrescent.symbol.fillRule, "evenodd");
  assert.equal(turkiyeCrescent.stencils[0]?.stencil.purpose, "clip");
  assert.deepEqual(
    turkiyeCrescent.symbol.segments.flatMap((segment) =>
      segment.command === "A" ? [[segment.radiusX, segment.radiusY] as const] : []
    ),
    [[50, 45], [50, 45], [40, 36], [40, 36]],
  );
  assert.equal(compiledFixedSymbolContains(turkiyeCrescent, 112.5, 90), false);
  approximately(turkiyeStar.symbol.x, 164.166667);
  approximately(turkiyeStar.symbol.y, 90);
  approximately(turkiyeStar.symbol.radius, 22.5);
  approximately(turkiyeStar.symbol.rotation, 180);

  assert.equal(colorAt("pk", 30, 90), "#ffffff");
  assert.equal(colorAt("pk", 100, 20), "#01411c");
  assert.equal(colorAt("pk", 150, 90), "#ffffff");
  assert.equal(colorAt("pk", 229.667, 56.266), "#ffffff");

  const pakistan = compileFixedSymbols(flagOrThrow("pk").pattern.fixedSymbols);
  const pakistanCrescent = pakistan.find(({ scoringGroup }) => scoringGroup === "pk-crescent");
  const pakistanStar = pakistan.find(({ scoringGroup }) => scoringGroup === "pk-star");
  assert.ok(pakistanCrescent?.symbol.kind === "path");
  assert.ok(pakistanStar?.symbol.kind === "star");
  assert.equal(pakistanCrescent.symbol.fillRule, "evenodd");
  assert.equal(pakistanCrescent.stencils[0]?.stencil.purpose, "clip");
  const pakistanArcRadii = pakistanCrescent.symbol.segments.flatMap((segment) =>
    segment.command === "A" ? [[segment.radiusX, segment.radiusY] as const] : []
  );
  assert.equal(pakistanArcRadii.length, 4);
  pakistanArcRadii.slice(0, 2).flat().forEach((radius) => approximately(radius, 54));
  pakistanArcRadii.slice(2).flat().forEach((radius) => approximately(radius, 49.5));
  const pakistanInnerStart = pakistanCrescent.symbol.segments[4];
  assert.ok(pakistanInnerStart?.command === "M");
  approximately(pakistanInnerStart.x - 49.5, 208.638349);
  approximately(pakistanInnerStart.y, 73.089321);
  assert.equal(compiledFixedSymbolContains(pakistanCrescent, 208.638349, 73.089321), false);
  approximately(pakistanStar.symbol.x, 229.666916);
  approximately(pakistanStar.symbol.y, 56.266467);
  approximately(pakistanStar.symbol.radius, 18);
  approximately(pakistanStar.symbol.rotation, -38.659808);
});

test("crescent holes reveal whatever template region actually lies underneath", () => {
  assert.equal(
    colorAtWithTemplateColors("tr", ["#e30a17", "#2345ab"], 112.5, 100),
    "#2345ab",
  );
  assert.equal(
    colorAtWithTemplateColors("pk", ["#ffffff", "#01411c", "#2345ab"], 208.638, 73.089),
    "#2345ab",
  );

  assert.equal(colorAt("dz", 30, 30), "#006233");
  assert.equal(colorAt("dz", 270, 30), "#ffffff");
  assert.equal(colorAt("dz", 140, 90), "#006233");
  assert.equal(colorAt("dz", 160, 90), "#ffffff");
  assert.equal(
    colorAtWithTemplateColors("dz", ["#102030", "#f0e0d0", "#ffffff"], 140, 90),
    "#102030",
  );
  assert.equal(
    colorAtWithTemplateColors("dz", ["#102030", "#f0e0d0", "#ffffff"], 160, 90),
    "#f0e0d0",
  );

  const algeria = compileFixedSymbols(flagOrThrow("dz").pattern.fixedSymbols);
  const algeriaCrescent = algeria.find(({ scoringGroup }) => scoringGroup === "dz-crescent");
  const algeriaStar = algeria.find(({ scoringGroup }) => scoringGroup === "dz-star");
  assert.ok(algeriaCrescent?.symbol.kind === "path");
  assert.ok(algeriaStar?.symbol.kind === "star");
  const algeriaInnerStart = algeriaCrescent.symbol.segments[4];
  assert.ok(algeriaInnerStart?.command === "M");
  approximately(algeriaInnerStart.x - 40, 162.07628);
  approximately(algeriaInnerStart.y, 90);
  approximately(algeriaStar.symbol.x, 170.225425);
  approximately(algeriaStar.symbol.rotation, 0);
  const algeriaStarBounds = compiledFixedSymbolBounds(algeriaStar);
  approximately(algeriaStarBounds.minX, 150);
  approximately(algeriaStarBounds.maxX, 195.225425);
});

test("Morocco, South Africa, and South Korea expose their structural checkpoints", () => {
  assert.equal(colorAt("ma", 150, 40), "#006233");
  assert.equal(colorAt("ma", 150, 90), "#c1272d");

  // Schedule 1: the green centre lines run corner -> centre -> fly, with
  // 1/15 white/gold edging around a 1/5 green band.
  assert.equal(colorAt("za", 280, 30), "#e03c31");
  assert.equal(colorAt("za", 280, 65), "#ffffff");
  assert.equal(colorAt("za", 280, 90), "#007749");
  assert.equal(colorAt("za", 280, 115), "#ffffff");
  assert.equal(colorAt("za", 280, 150), "#001489");
  assert.equal(colorAt("za", 30, 18), "#007749");
  assert.equal(colorAt("za", 150, 90), "#007749");
  assert.equal(colorAt("za", 0, 90), "#000000");
  assert.equal(
    [0, 12, 24, 45, 90, 135, 156, 168, 180]
      .some((y) => colorAt("za", 0, y) === "#ffffff"),
    false,
    "the gold-edged hoist arms must not leave a white wedge",
  );

  const southAfrica = compileFixedSymbols(flagOrThrow("za").pattern.fixedSymbols);
  assert.deepEqual(
    southAfrica.map(({ color }) => color.toLowerCase()),
    ["#e03c31", "#001489", "#ffffff", "#000000", "#ffb81c", "#007749"],
  );
  const [zaRed, zaBlue, zaWhite, zaBlack, zaGold, zaGreen] = southAfrica;
  assert.ok(zaRed?.symbol.kind === "rect");
  assert.ok(zaBlue?.symbol.kind === "rect");
  assert.ok(zaWhite?.symbol.kind === "path");
  assert.ok(zaBlack?.symbol.kind === "polygon");
  assert.ok(zaGold?.symbol.kind === "path");
  assert.ok(zaGreen?.symbol.kind === "path");
  assert.equal(zaWhite.symbol.strokeWidth, 60);
  assert.equal(zaGold.symbol.strokeWidth, 60);
  assert.equal(zaGreen.symbol.strokeWidth, 36);
  assert.deepEqual(
    zaGreen.symbol.segments,
    [
      { command: "M", x: 0, y: 0 },
      { command: "L", x: 150, y: 90 },
      { command: "L", x: 300, y: 90 },
      { command: "M", x: 0, y: 180 },
      { command: "L", x: 150, y: 90 },
    ],
  );

  // The Taegeuk follows the 2:3 flag diagonal; trigram bars are perpendicular
  // to their corresponding diagonal and use the statutory 1/24 thickness and
  // half-thickness gaps after mapping into the 300 x 180 scene.
  assert.equal(colorAt("kr", 150, 55), "#cd2e3a");
  assert.equal(colorAt("kr", 150, 125), "#0047a0");
  assert.equal(colorAt("kr", 75, 45), "#000000");
  assert.equal(colorAt("kr", 225, 135), "#ffffff");
  assert.equal(colorAt("kr", 225, 45), "#000000");
  assert.equal(colorAt("kr", 75, 135), "#ffffff");

  const korea = compileFixedSymbols(flagOrThrow("kr").pattern.fixedSymbols);
  assert.deepEqual(
    Object.fromEntries(
      ["kr-geon", "kr-gon", "kr-gam", "kr-ri"].map((group) => [
        group,
        korea.filter(({ scoringGroup }) => scoringGroup === group).length,
      ]),
    ),
    { "kr-geon": 3, "kr-gon": 6, "kr-gam": 5, "kr-ri": 4 },
  );

  const taegeuk = korea.filter(({ scoringGroup }) => scoringGroup === "kr-taegeuk");
  assert.equal(taegeuk.length, 2);
  taegeuk.forEach(({ matrix }) => {
    approximately(Math.atan2(matrix[1], matrix[0]) * 180 / Math.PI, 33.690067526);
  });

  const trigramAngles = Object.fromEntries(
    ["kr-geon", "kr-gon", "kr-gam", "kr-ri"].map((group) => {
      const bar = korea.find(({ scoringGroup }) => scoringGroup === group);
      assert.ok(bar);
      return [group, Math.atan2(bar.matrix[1], bar.matrix[0]) * 180 / Math.PI];
    }),
  );
  approximately(trigramAngles["kr-geon"]!, -56.309932474);
  approximately(trigramAngles["kr-gon"]!, -56.309932474);
  approximately(trigramAngles["kr-gam"]!, 56.309932474);
  approximately(trigramAngles["kr-ri"]!, 56.309932474);

  const geonBars = korea.filter(({ scoringGroup }) => scoringGroup === "kr-geon");
  geonBars.forEach(({ symbol }) => {
    assert.equal(symbol.kind, "rect");
    assert.equal(symbol.width, 50);
    assert.equal(symbol.height, 7.5);
  });
  const gonBars = korea.filter(({ scoringGroup }) => scoringGroup === "kr-gon");
  gonBars.forEach(({ symbol }) => {
    assert.equal(symbol.kind, "rect");
    assert.equal(symbol.width, 23.125);
    assert.equal(symbol.height, 7.5);
  });
  assert.ok(gonBars[0]?.symbol.kind === "rect");
  assert.ok(gonBars[1]?.symbol.kind === "rect");
  approximately(
    gonBars[1].symbol.x - (gonBars[0].symbol.x + gonBars[0].symbol.width),
    3.75,
  );
});
