import assert from "node:assert/strict";
import test from "node:test";

import { BoundedHistory } from "@/lib/bounded-history";
import {
  isPointInsideAdjustableShape,
  starVertices,
  translateShape,
  type ShapeGeometry,
} from "@/lib/drawing-geometry";
import {
  DRAWING_TOOLS,
  drawingToolForShortcut,
} from "@/lib/drawing-tools";

test("bounded history caps undo states and supports bidirectional traversal", () => {
  const history = new BoundedHistory<number>(3);
  history.record(0);
  history.record(1);
  history.record(2);
  history.record(3);

  assert.equal(history.undoCount, 3);
  assert.equal(history.undo(4), 3);
  assert.equal(history.undo(3), 2);
  assert.equal(history.undo(2), 1);
  assert.equal(history.undo(1), null);
  assert.equal(history.redo(1), 2);
  assert.equal(history.redo(2), 3);
  assert.equal(history.canRedo, true);
});

test("recording after undo starts a new branch and clears redo", () => {
  const history = new BoundedHistory<number>(50);
  history.record(0);
  history.record(1);
  assert.equal(history.undo(2), 1);
  assert.equal(history.canRedo, true);

  history.record(1);
  assert.equal(history.canRedo, false);
  assert.equal(history.redo(7), null);
});

test("drawing tool shortcuts are unique and include the movable star tool", () => {
  const shortcuts = DRAWING_TOOLS.map((tool) => tool.shortcut.toLowerCase());
  assert.equal(new Set(shortcuts).size, shortcuts.length);
  assert.equal(drawingToolForShortcut("S"), "star");
  assert.equal(drawingToolForShortcut("b"), "brush");
  assert.equal(drawingToolForShortcut("x"), null);
});

test("star geometry creates ten alternating vertices and can be translated", () => {
  const star: ShapeGeometry = {
    tool: "star",
    from: { x: 10, y: 20 },
    to: { x: 110, y: 120 },
  };
  const vertices = starVertices(star);
  assert.equal(vertices.length, 10);
  assert.ok(Math.abs(vertices[0].x - 60) < 0.0001);
  assert.ok(Math.abs(vertices[0].y - 20) < 0.0001);
  assert.equal(isPointInsideAdjustableShape(star, { x: 60, y: 70 }), true);
  assert.equal(isPointInsideAdjustableShape(star, { x: 180, y: 180 }), false);

  assert.deepEqual(translateShape(star, -5, 8), {
    ...star,
    from: { x: 5, y: 28 },
    to: { x: 105, y: 128 },
  });
});
