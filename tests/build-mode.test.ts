import assert from "node:assert/strict";
import test from "node:test";

import {
  BUILD_TEMPLATE_SET_VERSION,
  buildTemplates,
  buildTemplateForPattern,
  evaluateBuild,
  isBuildPatternSupported,
  nearestBuildColor,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag, flagCatalog, validateFlagCatalog } from "@/lib/flag-catalog";
import { FLAG_TEMPLATE_SET_V1_IDS } from "@/lib/flag-templates";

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

test("the shared content engine exposes 19 valid templates and every template has flag coverage", () => {
  assert.equal(validateFlagCatalog(), true);
  assert.equal(BUILD_TEMPLATE_SET_VERSION, "flag-template-set-v1");
  assert.equal(buildTemplates.length, 19);
  assert.deepEqual(
    buildTemplates.map((template) => template.id),
    [...FLAG_TEMPLATE_SET_V1_IDS],
  );
  const supportedFlags = flagCatalog.filter((flag) => isBuildPatternSupported(flag.pattern));
  const covered = new Set(supportedFlags.map((flag) => buildTemplateForPattern(flag.pattern)));
  assert.deepEqual(
    [...covered].sort(),
    buildTemplates.map((template) => template.id).sort(),
  );
  for (const flag of supportedFlags) {
    const colors = targetBuildColors(flag.pattern);
    const result = evaluateBuild(flag.pattern, buildTemplateForPattern(flag.pattern), colors);
    assert.equal(result.score, 100, flag.country);
    assert.equal(result.shapeCorrect, true, flag.country);
  }
  const greece = findFlag("gr");
  assert.ok(greece);
  assert.equal(isBuildPatternSupported(greece.pattern), false);
  assert.throws(() => buildTemplateForPattern(greece.pattern), /frozen Build v1 set/);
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

test("legacy czechia template IDs restore as the canonical two-band triangle", () => {
  const czechia = findFlag("cz");
  assert.ok(czechia);
  const result = evaluateBuild(czechia.pattern, "czechia", targetBuildColors(czechia.pattern));
  assert.equal(result.shapeCorrect, true);
  assert.equal(result.score, 100);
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
