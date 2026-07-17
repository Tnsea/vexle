import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTemplateForPattern,
  evaluateBuild,
  nearestBuildColor,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";

test("flag patterns map to the expected structured Build templates", () => {
  assert.equal(buildTemplateForPattern({ kind: "horizontal", colors: ["#fff", "#000"] }), "horizontal-2");
  assert.equal(
    buildTemplateForPattern({ kind: "horizontal", colors: ["#fff", "#000", "#f00"] }),
    "horizontal-3",
  );
  assert.equal(
    buildTemplateForPattern({ kind: "vertical", colors: ["#fff", "#000", "#f00"] }),
    "vertical-3",
  );
  assert.equal(
    buildTemplateForPattern({ kind: "disc", field: "#fff", dot: "#f00", radius: 0.3 }),
    "disc",
  );
});

test("flag colours normalize to the nearest Build palette colour", () => {
  assert.equal(nearestBuildColor("#ed2939"), "#d7141a");
  assert.equal(nearestBuildColor("#002395"), "#13338b");
  assert.equal(nearestBuildColor("#ffce00"), "#fcd116");
});

test("a correct structure and region palette receives a perfect Build score", () => {
  const france = findFlag("fr");
  assert.ok(france);
  const colors = targetBuildColors(france.pattern);
  const result = evaluateBuild(france.pattern, "vertical-3", colors);
  assert.equal(result.shapeCorrect, true);
  assert.equal(result.score, 100);
  assert.deepEqual(result.feedback.map((item) => item.status), ["correct", "correct", "correct"]);
});

test("Build feedback distinguishes misplaced colours from absent colours", () => {
  const france = findFlag("fr");
  assert.ok(france);
  const result = evaluateBuild(france.pattern, "vertical-3", {
    "region-1": "#d7141a",
    "region-2": "#111111",
    "region-3": "#13338b",
  });
  assert.equal(result.shapeCorrect, true);
  assert.deepEqual(result.feedback.map((item) => item.status), ["misplaced", "absent", "misplaced"]);
  assert.ok(result.score > 35 && result.score < 100);
});
