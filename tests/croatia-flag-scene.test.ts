import assert from "node:assert/strict";
import test from "node:test";

import { croatiaSymbols } from "@/lib/flag-scenes-wave-d-hr";
import {
  compileFixedSymbols,
  compiledFixedSymbolContains,
  fixedSymbolColorAt,
  validateFixedSymbols,
} from "@/lib/flag-symbols";

function symbolsIn(scoringGroup: string) {
  return compileFixedSymbols(croatiaSymbols).filter(
    (symbol) => symbol.scoringGroup === scoringGroup,
  );
}

test("Croatia's law-derived scene is valid and stays inside the 300 x 180 contract", () => {
  assert.equal(validateFixedSymbols(croatiaSymbols), true);
  const compiled = compileFixedSymbols(croatiaSymbols);
  assert.ok(compiled.length > 40);
  assert.ok(compiled.length <= 128);

  for (const { matrix } of compiled) {
    matrix.forEach((value) => assert.equal(Number.isFinite(value), true));
  }
});

test("the main shield is a clipped 5 x 5 checkerboard with red at top-left", () => {
  const redCheckers = symbolsIn("hr-main-shield-red-checkers");
  assert.equal(redCheckers.length, 13);
  assert.ok(redCheckers.every(({ color }) => color === "#ff0000"));
  assert.ok(redCheckers.every(({ stencils }) =>
    stencils.some(({ stencil }) => stencil.id === "hr-main-shield-clip")
  ));

  assert.equal(fixedSymbolColorAt(croatiaSymbols, 123 / 300, 63 / 180), "#ff0000");
  assert.equal(fixedSymbolColorAt(croatiaSymbols, 135 / 300, 63 / 180), "#ffffff");
  assert.equal(fixedSymbolColorAt(croatiaSymbols, 135 / 300, 78 / 180), "#ff0000");
  assert.equal(fixedSymbolColorAt(croatiaSymbols, 150 / 300, 133 / 180), "#ff0000");

  const bottomCorner = redCheckers.find(({ matrix }) => matrix[4] > 165 && matrix[5] > 120);
  assert.ok(bottomCorner);
  assert.equal(compiledFixedSymbolContains(bottomCorner, 177, 134), false);
});

test("the historical crown keeps all five shields in official left-to-right order", () => {
  const panels = symbolsIn("hr-crown-five-shields");
  assert.equal(panels.length, 5);
  assert.deepEqual(
    panels.map(({ color }) => color),
    ["#0093dd", "#171796", "#0093dd", "#171796", "#0093dd"],
  );

  const expectedDefiningGroups = {
    "hr-crown-croatia-crescent-star": 2,
    "hr-crown-dubrovnik-bars": 3,
    "hr-crown-dalmatia-three-crowned-heads": 15,
    "hr-crown-istria-goat": 5,
    "hr-crown-slavonia-star": 1,
    "hr-crown-slavonia-bands": 3,
    "hr-crown-slavonia-marten": 3,
  } as const;

  for (const [group, expectedCount] of Object.entries(expectedDefiningGroups)) {
    assert.equal(symbolsIn(group).length, expectedCount, group);
  }
});

test("coat placement matches the official 1:2 construction after viewport normalization", () => {
  const shield = symbolsIn("hr-main-shield-field");
  assert.equal(shield.length, 1);
  assert.ok(shield[0]?.symbol.kind === "path");
  assert.deepEqual(shield[0].symbol.segments.slice(0, 3), [
    { command: "M", x: 120.9, y: 60 },
    { command: "H", x: 179.1 },
    { command: "V", y: 103.5 },
  ]);

  const panelPeaks = symbolsIn("hr-crown-five-shields").map(({ symbol }) => {
    assert.equal(symbol.kind, "polygon");
    return Math.min(...symbol.points.map(([, y]) => y));
  });
  assert.deepEqual(panelPeaks, [34, 28, 24.7, 28, 34]);
});
