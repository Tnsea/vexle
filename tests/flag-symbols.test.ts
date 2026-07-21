import assert from "node:assert/strict";
import test from "node:test";

import {
  compileFixedSymbols,
  compiledFixedSymbolBounds,
  compiledFixedSymbolContains,
  fixedGroup,
  fixedRect,
  fixedRepeat,
  fixedStar,
  fixedSymbolAt,
  fixedSymbolColorAt,
  resolveFixedSymbolColor,
  transformFlagPoint,
  validateFixedSymbols,
  type FlagSceneNode,
  type FlagSymbolColorRef,
  type FlagSymbolGroup,
} from "@/lib/flag-symbols";

function assertNear(actual: number, expected: number, epsilon = 1e-9) {
  assert.ok(
    Math.abs(actual - expected) <= epsilon,
    `expected ${actual} to be within ${epsilon} of ${expected}`,
  );
}

test("nested transforms compile in parent-to-leaf order and inverse hit testing stays exact", () => {
  const scene = fixedGroup(
    [
      fixedGroup(
        [
          fixedRect(0, 0, 20, 10, "#112233", "geometry", {
            transform: { translateX: 5 },
          }),
        ],
        { transform: { rotate: 90 } },
      ),
    ],
    { transform: { translateX: 100, translateY: 50 } },
  );

  const [compiled] = compileFixedSymbols([scene]);
  assert.ok(compiled);

  const worldCenter = transformFlagPoint(compiled.matrix, [10, 5]);
  assertNear(worldCenter[0], 95);
  assertNear(worldCenter[1], 65);
  assert.equal(compiledFixedSymbolContains(compiled, 95, 65), true);
  assert.equal(compiledFixedSymbolContains(compiled, 105, 65), false);
  const hit = fixedSymbolAt([scene], 95 / 300, 65 / 180);
  assert.ok(hit);
  assert.equal(hit.symbol, compiled.symbol);
  assert.deepEqual(hit.matrix, compiled.matrix);
});

test("repeat expansion preserves instance and child paint order", () => {
  const repeated = fixedRepeat(
    fixedGroup([
      fixedRect(0, 0, 4, 4, "#aa0000"),
      fixedRect(0, 0, 4, 4, "#0000aa"),
    ]),
    [
      { translateX: 0 },
      { translateX: 10 },
      { translateX: 20 },
    ],
  );

  const compiled = compileFixedSymbols([repeated]);
  assert.equal(compiled.length, 6);
  assert.deepEqual(
    compiled.map(({ color }) => color),
    ["#aa0000", "#0000aa", "#aa0000", "#0000aa", "#aa0000", "#0000aa"],
  );
  assert.deepEqual(
    compiled.map(({ matrix }) => matrix[4]),
    [0, 0, 10, 10, 20, 20],
  );
});

test("group scoringGroup is inherited through nesting while a leaf override wins", () => {
  const scene = fixedGroup(
    [
      fixedGroup([fixedRect(0, 0, 4, 4, "#112233")]),
      fixedRect(10, 0, 4, 4, "#445566", "geometry", {
        scoringGroup: "leaf-override",
      }),
    ],
    { id: "shared-structure" },
  );

  const compiled = compileFixedSymbols([scene]);
  assert.deepEqual(
    compiled.map(({ scoringGroup }) => scoringGroup),
    ["shared-structure", "leaf-override"],
  );
});

test("color references resolve from region colors and retain their literal fallback", () => {
  const referenced = fixedRect(0, 0, 10, 10, "#abcdef", "geometry", {
    colorRef: "region-2",
  });

  assert.equal(resolveFixedSymbolColor(referenced), "#abcdef");
  assert.equal(resolveFixedSymbolColor(referenced, { "region-2": "#123456" }), "#123456");
  assert.equal(fixedSymbolColorAt([referenced], 5 / 300, 5 / 180), "#abcdef");
  assert.equal(
    fixedSymbolColorAt([referenced], 5 / 300, 5 / 180, { "region-2": "#654321" }),
    "#654321",
  );
});

test("hit-test compilation cache is isolated by region colors and scene identity", () => {
  const referenced = fixedRect(0, 0, 10, 10, "#abcdef", "geometry", {
    colorRef: "region-2",
  });
  const scene = [referenced];
  const first = fixedSymbolAt(scene, 5 / 300, 5 / 180, { "region-2": "#123456" });
  const repeated = fixedSymbolAt(scene, 5 / 300, 5 / 180, { "region-2": "#123456" });
  const recolored = fixedSymbolAt(scene, 5 / 300, 5 / 180, { "region-2": "#654321" });
  const equivalentNewScene = fixedSymbolAt(
    [referenced],
    5 / 300,
    5 / 180,
    { "region-2": "#123456" },
  );

  assert.ok(first);
  assert.ok(repeated);
  assert.ok(recolored);
  assert.ok(equivalentNewScene);
  assert.equal(repeated, first);
  assert.equal(first.color, "#123456");
  assert.equal(recolored.color, "#654321");
  assert.notEqual(recolored, first);
  assert.notEqual(equivalentNewScene, first);
});

test("compiled bounds include transforms and remain useful for tiny symbols", () => {
  const transformed = fixedRect(0, 0, 20, 10, "#112233", "geometry", {
    transform: { translateX: 5 },
  });
  const scene = fixedGroup([transformed], {
    transform: { translateX: 100, translateY: 50, rotate: 90 },
  });
  const [compiled] = compileFixedSymbols([scene]);
  assert.ok(compiled);
  const bounds = compiledFixedSymbolBounds(compiled);
  assertNear(bounds.minX, 90);
  assertNear(bounds.minY, 55);
  assertNear(bounds.maxX, 100);
  assertNear(bounds.maxY, 75);

  const tiny = fixedStar(150, 90, 0.01, "#ffffff", { innerRadius: 0.004 });
  assert.equal(validateFixedSymbols([tiny]), true);
  const [compiledTiny] = compileFixedSymbols([tiny]);
  assert.ok(compiledTiny);
  assert.equal(compiledFixedSymbolContains(compiledTiny, 150, 90), true);
  const tinyBounds = compiledFixedSymbolBounds(compiledTiny);
  assert.ok(tinyBounds.maxX - tinyBounds.minX > 0);
  assert.ok(tinyBounds.maxX - tinyBounds.minX < 0.03);
  assert.ok(tinyBounds.maxY - tinyBounds.minY > 0);
  assert.ok(tinyBounds.maxY - tinyBounds.minY < 0.03);
});

test("validation rejects singular transforms, cycles, excessive repeats, and invalid colorRef values", () => {
  const singular = fixedRect(0, 0, 10, 10, "#112233", "geometry", {
    transform: { scaleX: 0 },
  });
  assert.equal(validateFixedSymbols([singular]), false);
  assert.equal(compileFixedSymbols([singular]).length, 0);

  const cyclicChildren: FlagSceneNode[] = [];
  const cyclicGroup: FlagSymbolGroup = { kind: "group", children: cyclicChildren };
  cyclicChildren.push(cyclicGroup);
  assert.equal(validateFixedSymbols([cyclicGroup]), false);

  const tooManyRepeats = fixedRepeat(
    fixedRect(0, 0, 1, 1, "#112233"),
    Array.from({ length: 65 }, (_, index) => ({ translateX: index })),
  );
  assert.equal(validateFixedSymbols([tooManyRepeats]), false);

  const invalidColorRef = fixedRect(0, 0, 10, 10, "#112233", "geometry", {
    colorRef: "region-zero" as FlagSymbolColorRef,
  });
  assert.equal(validateFixedSymbols([invalidColorRef]), false);
});

test("overlapping hit tests return the last painted symbol", () => {
  const scene = [
    fixedRect(10, 10, 30, 30, "#ff0000"),
    fixedGroup([fixedRect(20, 20, 30, 30, "#0000ff")]),
  ];

  const hit = fixedSymbolAt(scene, 25 / 300, 25 / 180);
  assert.ok(hit);
  assert.equal(hit.color, "#0000ff");
  assert.equal(fixedSymbolColorAt(scene, 25 / 300, 25 / 180), "#0000ff");
  assert.equal(fixedSymbolColorAt(scene, 15 / 300, 15 / 180), "#ff0000");
});

test("flag-scene-v2 accepts measured complex-emblem budgets and fails above them", () => {
  const maximumSymbols = Array.from({ length: 512 }, (_, index) =>
    fixedRect(index % 300, Math.floor(index / 300), 0.5, 0.5, "#123456"));
  assert.equal(validateFixedSymbols(maximumSymbols), true);
  assert.equal(
    validateFixedSymbols([
      ...maximumSymbols,
      fixedRect(0, 2, 0.5, 0.5, "#123456"),
    ]),
    false,
  );

  const maximumPathBudget = Array.from({ length: 64 }, (_, index) =>
    fixedStar(150, 90, 20 + index / 100, "#abcdef", { points: 64 }));
  assert.equal(validateFixedSymbols(maximumPathBudget), true);
  assert.equal(
    validateFixedSymbols([
      ...maximumPathBudget,
      fixedStar(150, 90, 20, "#abcdef", { points: 64 }),
    ]),
    false,
  );
});
