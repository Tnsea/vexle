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

const newCodes = ["bh", "mk", "rw", "na", "mw", "bi", "dj", "gw", "cf", "st"] as const;

function colorAt(code: string, x: number, y: number) {
  const flag = findFlag(code);
  assert.ok(flag, `${code} must exist`);
  return flagPatternColorAt(flag.pattern, x, y, 300, 180).toLowerCase();
}

test("wave G publishes ten complete v7 models while Mexico remains gated", () => {
  assert.equal(flagCatalog.length, 120);
  assert.equal(validateFlagCatalog(), true);
  assert.equal(findFlag("mx"), undefined);

  for (const code of newCodes) {
    const flag = findFlag(code);
    assert.ok(flag);
    assert.equal(flag.modelDetail, "complete");
    assert.ok((flag.pattern.fixedSymbols?.length ?? 0) > 0);
    assert.equal(currentFlagModelProvenance(code).flagModelVersion, "flag-model-v7");
  }
});

test("wave G scenes retain defining fields, counts, and emblem placement", () => {
  assert.equal(colorAt("bh", 20, 90), "#ffffff");
  assert.equal(colorAt("bh", 200, 90), "#ce1126");

  assert.equal(colorAt("mk", 150, 90), "#ffe600");
  assert.equal(colorAt("mk", 150, 10), "#ffe600");
  assert.equal(colorAt("mk", 20, 35), "#d20000");

  assert.equal(colorAt("rw", 20, 20), "#00a1de");
  assert.equal(colorAt("rw", 20, 105), "#fad201");
  assert.equal(colorAt("rw", 20, 160), "#20603d");
  assert.equal(colorAt("rw", 244, 42), "#fad201");

  assert.equal(colorAt("na", 20, 20), "#003580");
  assert.equal(colorAt("na", 280, 160), "#009543");
  assert.equal(colorAt("na", 150, 90), "#d21034");
  assert.equal(colorAt("na", 55, 44), "#ffce00");

  assert.equal(colorAt("mw", 20, 20), "#000000");
  assert.equal(colorAt("mw", 20, 90), "#ce1126");
  assert.equal(colorAt("mw", 20, 150), "#339e35");
  assert.equal(colorAt("mw", 150, 35), "#ce1126");

  assert.equal(colorAt("bi", 150, 20), "#ce1126");
  assert.equal(colorAt("bi", 20, 90), "#1eb53a");
  assert.equal(colorAt("bi", 150, 90), "#ffffff");
  assert.equal(colorAt("bi", 150, 65), "#ce1126");
  assert.equal(
    compileFixedSymbols(findFlag("bi")?.pattern.fixedSymbols)
      .filter(({ scoringGroup }) => scoringGroup === "bi-three-stars").length,
    6,
  );

  assert.equal(colorAt("dj", 250, 20), "#6ab2e7");
  assert.equal(colorAt("dj", 250, 150), "#12ad2b");
  assert.equal(colorAt("dj", 20, 90), "#ffffff");
  assert.equal(colorAt("dj", 50, 90), "#d7141a");

  assert.equal(colorAt("gw", 20, 20), "#ce1126");
  assert.equal(colorAt("gw", 50, 90), "#000000");
  assert.equal(colorAt("gw", 250, 20), "#fcd116");
  assert.equal(colorAt("gw", 250, 150), "#009e49");

  assert.equal(colorAt("cf", 90, 20), "#003082");
  assert.equal(colorAt("cf", 150, 90), "#d21034");
  assert.equal(colorAt("cf", 90, 160), "#ffce00");
  assert.equal(colorAt("cf", 30, 23), "#ffce00");

  assert.equal(colorAt("st", 20, 90), "#d21034");
  assert.equal(colorAt("st", 280, 20), "#12ad2b");
  assert.equal(colorAt("st", 280, 90), "#ffce00");
  assert.equal(colorAt("st", 145, 90), "#000000");
  assert.equal(colorAt("st", 220, 90), "#000000");
});
