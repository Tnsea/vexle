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

const newCodes = ["az", "ba", "ge", "gy", "lr", "li", "nr", "qa", "lc", "ws"] as const;

function colorAt(code: string, x: number, y: number) {
  const flag = findFlag(code);
  assert.ok(flag, `${code} must exist`);
  return flagPatternColorAt(flag.pattern, x, y, 300, 180).toLowerCase();
}

test("wave F publishes ten complete v6 models while Mexico remains gated", () => {
  assert.equal(flagCatalog.length, 110);
  assert.equal(validateFlagCatalog(), true);
  assert.equal(findFlag("mx"), undefined);

  for (const code of newCodes) {
    const flag = findFlag(code);
    assert.ok(flag);
    assert.equal(flag.modelDetail, "complete");
    assert.ok((flag.pattern.fixedSymbols?.length ?? 0) > 0);
    assert.equal(currentFlagModelProvenance(code).flagModelVersion, "flag-model-v6");
  }
});

test("wave F scenes preserve reviewed structural counts and defining colours", () => {
  assert.equal(colorAt("az", 20, 20), "#00b5e2");
  assert.equal(colorAt("az", 20, 90), "#ed2939");
  assert.equal(colorAt("az", 20, 160), "#509e2f");
  assert.equal(colorAt("az", 183, 90), "#ffffff");

  assert.equal(colorAt("ba", 20, 90), "#002395");
  assert.equal(colorAt("ba", 220, 40), "#f7d116");
  assert.equal(
    compileFixedSymbols(findFlag("ba")?.pattern.fixedSymbols)
      .filter(({ scoringGroup }) => scoringGroup === "ba-diagonal-stars").length,
    9,
  );

  assert.equal(colorAt("ge", 150, 20), "#ff0000");
  assert.equal(colorAt("ge", 67, 37), "#ff0000");
  assert.equal(colorAt("ge", 20, 20), "#ffffff");

  assert.equal(colorAt("gy", 290, 20), "#009e49");
  assert.equal(colorAt("gy", 200, 90), "#fcd116");
  assert.equal(colorAt("gy", 60, 90), "#ce1126");

  assert.equal(colorAt("lr", 20, 20), "#002868");
  assert.equal(colorAt("lr", 60, 49), "#ffffff");
  assert.equal(colorAt("lr", 250, 24), "#ffffff");
  assert.equal(colorAt("lr", 250, 8), "#bf0a30");

  assert.equal(colorAt("li", 20, 20), "#002b7f");
  assert.equal(colorAt("li", 20, 140), "#ce1126");
  assert.equal(colorAt("li", 70, 31), "#ffd100");

  assert.equal(colorAt("nr", 200, 90), "#ffc61e");
  assert.equal(colorAt("nr", 75, 127), "#ffffff");
  assert.equal(colorAt("nr", 250, 30), "#002b7f");

  assert.equal(colorAt("qa", 20, 90), "#ffffff");
  assert.equal(colorAt("qa", 250, 90), "#8a1538");
  assert.equal(
    compileFixedSymbols(findFlag("qa")?.pattern.fixedSymbols)
      .filter(({ scoringGroup }) => scoringGroup === "qa-nine-serrations").length,
    1,
  );

  assert.equal(colorAt("lc", 20, 20), "#66ccff");
  assert.equal(colorAt("lc", 150, 45), "#000000");
  assert.equal(colorAt("lc", 150, 120), "#fcd116");

  assert.equal(colorAt("ws", 20, 20), "#002b7f");
  assert.equal(colorAt("ws", 200, 120), "#ce1126");
  assert.equal(
    compileFixedSymbols(findFlag("ws")?.pattern.fixedSymbols)
      .filter(({ scoringGroup }) => scoringGroup === "ws-southern-cross").length,
    5,
  );
});
