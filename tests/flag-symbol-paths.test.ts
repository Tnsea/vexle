import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FixedSymbolShape } from "@/components/StructuredFlagPreview";
import {
  compileFixedSymbols,
  compiledFixedSymbolBounds,
  compiledFixedSymbolContains,
  fixedGroup,
  fixedPath,
  fixedStencil,
  flagPathData,
  renderFixedSymbols,
  validateFixedSymbols,
  validateFlagPathSegments,
  type FlagSceneNode,
  type FlagSymbolPathSegment,
} from "@/lib/flag-symbols";

const compoundPath: readonly FlagSymbolPathSegment[] = [
  { command: "M", x: 10, y: 10 },
  { command: "H", x: 40 },
  { command: "V", y: 30 },
  { command: "L", x: 50, y: 40 },
  { command: "C", control1X: 60, control1Y: 40, control2X: 70, control2Y: 50, x: 80, y: 40 },
  { command: "Q", controlX: 90, controlY: 30, x: 100, y: 40 },
  { command: "A", radiusX: 20, radiusY: 12, rotation: 15, largeArc: false, sweep: true, x: 120, y: 60 },
  { command: "Z" },
];

const rectangularHole: readonly FlagSymbolPathSegment[] = [
  { command: "M", x: 0, y: 0 },
  { command: "L", x: 100, y: 0 },
  { command: "L", x: 100, y: 100 },
  { command: "L", x: 0, y: 100 },
  { command: "Z" },
  { command: "M", x: 30, y: 30 },
  { command: "L", x: 70, y: 30 },
  { command: "L", x: 70, y: 70 },
  { command: "L", x: 30, y: 70 },
  { command: "Z" },
];

test("normalized path commands validate and serialize without accepting raw path strings", () => {
  assert.equal(validateFlagPathSegments(compoundPath), true);
  assert.equal(
    flagPathData(compoundPath),
    "M10 10 H40 V30 L50 40 C60 40 70 50 80 40 Q90 30 100 40 A20 12 15 0 1 120 60 Z",
  );

  const scene = fixedPath(compoundPath, "#123456", "emblem", {
    fillRule: "evenodd",
    strokeWidth: 3,
    lineCap: "square",
    lineJoin: "bevel",
  });
  assert.equal(validateFixedSymbols([scene]), true);
  assert.equal(compileFixedSymbols([scene]).length, 1);
});

test("evenodd holes, nonzero fill, and stroke-only hit testing share compiled geometry", () => {
  const evenodd = fixedPath(rectangularHole, "#112233", "geometry", { fillRule: "evenodd" });
  const nonzero = fixedPath(rectangularHole, "#112233", "geometry", { fillRule: "nonzero" });
  const stroke = fixedPath(
    [
      { command: "M", x: 10, y: 120 },
      { command: "L", x: 90, y: 120 },
    ],
    "#abcdef",
    "emblem",
    { fill: false, strokeWidth: 6, lineCap: "round" },
  );
  const [compiledEvenodd] = compileFixedSymbols([evenodd]);
  const [compiledNonzero] = compileFixedSymbols([nonzero]);
  const [compiledStroke] = compileFixedSymbols([stroke]);
  assert.ok(compiledEvenodd && compiledNonzero && compiledStroke);

  assert.equal(compiledFixedSymbolContains(compiledEvenodd, 10, 10), true);
  assert.equal(compiledFixedSymbolContains(compiledEvenodd, 50, 50), false);
  assert.equal(compiledFixedSymbolContains(compiledNonzero, 50, 50), true);
  assert.equal(compiledFixedSymbolContains(compiledStroke, 50, 122.9), true);
  assert.equal(compiledFixedSymbolContains(compiledStroke, 50, 124), false);
});

test("clip, binary mask, and valid-mask stencils compile once and constrain hit/bounds", () => {
  const stencilPath: readonly FlagSymbolPathSegment[] = [
    { command: "M", x: 20, y: 20 },
    { command: "L", x: 80, y: 20 },
    { command: "L", x: 80, y: 80 },
    { command: "L", x: 20, y: 80 },
    { command: "Z" },
  ];
  const scene = fixedGroup(
    [fixedPath(rectangularHole.slice(0, 5), "#112233", "geometry")],
    {
      transform: { translateX: 100, translateY: 20 },
      stencils: [
        fixedStencil("clip", stencilPath),
        fixedStencil("mask", stencilPath),
        fixedStencil("valid-mask", stencilPath),
      ],
    },
  );
  const [compiled] = compileFixedSymbols([scene]);
  assert.ok(compiled);
  assert.deepEqual(compiled.stencils.map(({ stencil }) => stencil.purpose), [
    "clip",
    "mask",
    "valid-mask",
  ]);
  assert.equal(compiledFixedSymbolContains(compiled, 150, 70), true);
  assert.equal(compiledFixedSymbolContains(compiled, 110, 30), false);
  assert.deepEqual(compiledFixedSymbolBounds(compiled), {
    minX: 119.9,
    minY: 39.9,
    maxX: 180.1,
    maxY: 100.1,
  });
});

test("path and stencil validation fail closed for malformed geometry", () => {
  assert.equal(validateFlagPathSegments([
    { command: "M", x: 0, y: 0 },
    { command: "Z" },
  ]), false);
  assert.equal(validateFlagPathSegments([
    { command: "M", x: 0, y: 0 },
    { command: "A", radiusX: 0, radiusY: 10, rotation: 0, largeArc: false, sweep: true, x: 20, y: 20 },
  ]), false);
  assert.equal(validateFlagPathSegments([
    { command: "M", x: 0, y: 0 },
    { command: "L", x: Number.NaN, y: 20 },
  ]), false);

  const invisible = fixedPath(compoundPath, "#123456", "emblem", { fill: false });
  assert.equal(validateFixedSymbols([invisible]), false);
  assert.deepEqual(compileFixedSymbols([invisible]), []);

  const zeroAreaFill = fixedPath([
    { command: "M", x: 0, y: 0 },
    { command: "L", x: 20, y: 20 },
  ], "#123456");
  assert.equal(validateFixedSymbols([zeroAreaFill]), false);
  assert.deepEqual(compileFixedSymbols([zeroAreaFill]), []);

  const invalidCommand = fixedPath([
    { command: "M", x: 0, y: 0 },
    { command: "l", x: 20, y: 20 } as unknown as FlagSymbolPathSegment,
  ], "#123456");
  assert.equal(validateFixedSymbols([invalidCommand]), false);
  assert.deepEqual(compileFixedSymbols([invalidCommand]), []);

  const malformed = { kind: "path", color: "#123456" } as unknown as FlagSceneNode;
  assert.doesNotThrow(() => compileFixedSymbols([malformed]));
  assert.deepEqual(compileFixedSymbols([malformed]), []);
  assert.deepEqual(compileFixedSymbols([
    fixedPath(compoundPath, "#123456", "emblem", { colorRef: "region-1" }),
  ], { "region-1": "not-a-color" }), []);
});

test("flag-scene-v2 pins the reviewed per-compound-path segment ceiling", () => {
  const maximum = [
    { command: "M", x: 0, y: 0 },
    ...Array.from({ length: 2_046 }, (_, index) => ({
      command: "L" as const,
      x: index % 2 === 0 ? 10 : 0,
      y: index % 3 === 0 ? 10 : 0,
    })),
    { command: "Z" as const },
  ] as readonly FlagSymbolPathSegment[];
  assert.equal(maximum.length, 2_048);
  assert.equal(validateFlagPathSegments(maximum), true);
  assert.equal(validateFixedSymbols([
    fixedPath(maximum, "#123456", "emblem", { fill: false, strokeWidth: 1 }),
  ]), true);

  const overBudget = [
    ...maximum.slice(0, -1),
    { command: "L", x: 5, y: 5 } as const,
    { command: "Z" as const },
  ];
  assert.equal(overBudget.length, 2_049);
  assert.equal(validateFlagPathSegments(overBudget), false);
  assert.equal(validateFixedSymbols([
    fixedPath(overBudget, "#123456", "emblem", { fill: false, strokeWidth: 1 }),
  ]), false);
});

test("Canvas renderer traces curves, fill rules, strokes, and stencils from compiled scenes", () => {
  const calls: string[] = [];
  const context = {
    save: () => calls.push("save"),
    restore: () => calls.push("restore"),
    scale: () => calls.push("scale"),
    transform: () => calls.push("transform"),
    beginPath: () => calls.push("begin"),
    moveTo: () => calls.push("move"),
    lineTo: () => calls.push("line"),
    bezierCurveTo: () => calls.push("cubic"),
    quadraticCurveTo: () => calls.push("quadratic"),
    ellipse: () => calls.push("arc"),
    closePath: () => calls.push("close"),
    fill: (rule: string) => calls.push(`fill:${rule}`),
    stroke: () => calls.push("stroke"),
    clip: (rule: string) => calls.push(`clip:${rule}`),
  } as unknown as CanvasRenderingContext2D;
  const scene = fixedPath(compoundPath, "#123456", "emblem", {
    fillRule: "evenodd",
    strokeWidth: 2,
    stencils: [fixedStencil("clip", rectangularHole, { fillRule: "evenodd" })],
  });

  renderFixedSymbols(context, 300, 180, [scene]);
  assert.ok(calls.includes("clip:evenodd"));
  assert.ok(calls.includes("cubic"));
  assert.ok(calls.includes("quadratic"));
  assert.ok(calls.includes("arc"));
  assert.ok(calls.includes("fill:evenodd"));
  assert.ok(calls.includes("stroke"));
});

test("SVG fixed-symbol rendering consumes the same path and stencil compilation", () => {
  const symbol = fixedPath(compoundPath, "#123456", "emblem", {
    fillRule: "evenodd",
    strokeWidth: 2,
    stencils: [
      fixedStencil("clip", rectangularHole),
      fixedStencil("mask", rectangularHole, { fillRule: "evenodd" }),
    ],
  });
  const [compiled] = compileFixedSymbols([symbol]);
  assert.ok(compiled);
  const html = renderToStaticMarkup(createElement(
    "svg",
    null,
    createElement(FixedSymbolShape, {
      compiled,
      idPrefix: "test-symbol",
    }),
  ));

  assert.match(html, /<clipPath id="test-symbol-stencil-0"/);
  assert.match(html, /<mask id="test-symbol-stencil-1"/);
  assert.match(html, /d="M10 10 H40 V30 L50 40 C60 40 70 50 80 40 Q90 30 100 40 A20 12 15 0 1 120 60 Z"/);
  assert.match(html, /fill-rule="evenodd"/);
  assert.match(html, /stroke="#123456"/);
  assert.match(html, /stroke-width="2"/);
  assert.match(html, /clip-path="url\(#test-symbol-stencil-0\)"/);
  assert.match(html, /mask="url\(#test-symbol-stencil-1\)"/);
});
