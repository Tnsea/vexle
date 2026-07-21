import assert from "node:assert/strict";
import test from "node:test";

import { flagCatalog } from "@/lib/flag-catalog";
import {
  PRACTICE_HINT_RULES_VERSION,
  practiceHintForFlag,
} from "@/lib/practice-hints";

test("every practice flag produces a versioned position-free shape hint", () => {
  for (const flag of flagCatalog) {
    const hint = practiceHintForFlag(flag);
    const serialized = JSON.stringify(hint);
    assert.equal(hint.rulesVersion, PRACTICE_HINT_RULES_VERSION);
    assert.ok(hint.structure.length > 4);
    assert.ok(hint.colorCount >= 2 && hint.colorCount <= 8);
    assert.equal(typeof hint.hasEmblem, "boolean");
    assert.doesNotMatch(serialized, /#[0-9a-f]{6}/i);
    assert.doesNotMatch(serialized, new RegExp(flag.country, "i"));
  }
});

test("practice hints describe structure without disclosing colour order", () => {
  const france = flagCatalog.find((flag) => flag.code === "fr");
  const japan = flagCatalog.find((flag) => flag.code === "jp");
  const sweden = flagCatalog.find((flag) => flag.code === "se");
  const chile = flagCatalog.find((flag) => flag.code === "cl");
  const unitedKingdom = flagCatalog.find((flag) => flag.code === "gb");
  assert.ok(france && japan && sweden && chile && unitedKingdom);

  assert.deepEqual(practiceHintForFlag(france), {
    structure: "3 stripes down",
    colorCount: 3,
    hasEmblem: false,
    rulesVersion: PRACTICE_HINT_RULES_VERSION,
  });
  assert.match(practiceHintForFlag(japan).structure, /disc/i);
  assert.match(practiceHintForFlag(sweden).structure, /Nordic cross/i);
  assert.equal(practiceHintForFlag(chile).hasEmblem, true);
  assert.equal(practiceHintForFlag(unitedKingdom).hasEmblem, false);
  assert.equal(practiceHintForFlag(chile).rulesVersion, "practice-hint-v2");
});
