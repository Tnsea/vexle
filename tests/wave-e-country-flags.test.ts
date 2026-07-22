import assert from "node:assert/strict";
import test from "node:test";

import {
  findFlag,
  flagCatalog,
  flagPatternColorAt,
  validateFlagCatalog,
} from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { compileFixedSymbols } from "@/lib/flag-symbols";

const newCodes = ["vn", "so", "cu", "tg", "mv", "hn", "sr", "cd", "tl", "sc"] as const;

function colorAt(code: string, x: number, y: number) {
  const flag = findFlag(code);
  assert.ok(flag, `${code} must exist in the catalog`);
  return flagPatternColorAt(flag.pattern, x, y, 300, 180).toLowerCase();
}

test("wave E publishes ten complete v5 models while Mexico remains gated", () => {
  assert.equal(flagCatalog.length, 100);
  assert.equal(validateFlagCatalog(), true);
  assert.equal(findFlag("mx"), undefined);

  for (const code of newCodes) {
    const flag = findFlag(code);
    assert.ok(flag, `${code} must be published`);
    assert.equal(flag.modelDetail, "complete");
    assert.ok((flag.pattern.fixedSymbols?.length ?? 0) > 0);
    assert.equal(currentFlagModelProvenance(code).flagModelVersion, "flag-model-v5");
  }
});

test("the ten new canonical scenes preserve their defining geometry", () => {
  assert.equal(colorAt("vn", 150, 90), "#ffcd00");
  assert.equal(colorAt("vn", 20, 20), "#da251d");
  assert.equal(colorAt("so", 150, 90), "#ffffff");
  assert.equal(colorAt("so", 20, 20), "#4189dd");

  assert.equal(colorAt("cu", 250, 18), "#002a8f");
  assert.equal(colorAt("cu", 250, 45), "#ffffff");
  assert.equal(colorAt("cu", 52, 90), "#ffffff");
  assert.equal(colorAt("cu", 120, 90), "#cf142b");

  assert.equal(colorAt("tg", 200, 18), "#006a4e");
  assert.equal(colorAt("tg", 200, 45), "#ffce00");
  assert.equal(colorAt("tg", 20, 20), "#d21034");
  assert.equal(colorAt("tg", 54, 54), "#ffffff");

  assert.equal(colorAt("mv", 10, 10), "#d21034");
  assert.equal(colorAt("mv", 60, 60), "#00843d");
  assert.equal(colorAt("mv", 140, 90), "#ffffff");
  assert.equal(colorAt("mv", 180, 90), "#00843d");

  assert.equal(colorAt("hn", 150, 20), "#00bce4");
  assert.equal(colorAt("hn", 150, 60), "#ffffff");
  assert.equal(colorAt("hn", 150, 90), "#00bce4");
  assert.equal(
    compileFixedSymbols(findFlag("hn")?.pattern.fixedSymbols).filter(({ scoringGroup }) =>
      scoringGroup === "hn-five-stars"
    ).length,
    5,
  );

  assert.equal(colorAt("sr", 150, 18), "#377e3f");
  assert.equal(colorAt("sr", 150, 45), "#ffffff");
  assert.equal(colorAt("sr", 150, 90), "#f7d116");

  assert.equal(colorAt("cd", 49, 43), "#f7d618");
  assert.equal(colorAt("cd", 150, 90), "#ce1021");
  assert.equal(colorAt("cd", 150, 105), "#f7d618");
  assert.equal(colorAt("cd", 290, 160), "#00a3e0");

  assert.equal(colorAt("tl", 20, 20), "#000000");
  assert.equal(colorAt("tl", 120, 90), "#ffc726");
  assert.equal(colorAt("tl", 200, 90), "#da291c");

  assert.equal(colorAt("sc", 20, 20), "#003d88");
  assert.equal(colorAt("sc", 150, 20), "#fcd955");
  assert.equal(colorAt("sc", 250, 20), "#d9222a");
  assert.equal(colorAt("sc", 290, 90), "#ffffff");
  assert.equal(colorAt("sc", 290, 150), "#007a3d");
});
