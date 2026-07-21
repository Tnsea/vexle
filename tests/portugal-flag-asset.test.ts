import assert from "node:assert/strict";
import test from "node:test";

import {
  assertFlagPathAssetMatchesManifest,
  FLAG_PATH_ASSET_MANIFEST_V1,
} from "@/lib/flag-assets/manifest";
import {
  calculateFlagPathAssetDigest,
  validateFlagPathAsset,
} from "@/lib/flag-assets/path-asset";
import { PORTUGAL_NATIONAL_EMBLEM_ASSET } from "@/lib/flag-assets/pt-national-emblem-v1";
import { portugalSymbols } from "@/lib/flag-scenes-wave-d-pt";
import {
  compileFixedSymbols,
  fixedSymbolColorAt,
  validateFixedSymbols,
} from "@/lib/flag-symbols";

test("Portugal's official Presidency SVG is normalized, reviewed, and independently manifested", () => {
  assert.equal(PORTUGAL_NATIONAL_EMBLEM_ASSET.paths.length, 166);
  assert.equal(
    PORTUGAL_NATIONAL_EMBLEM_ASSET.source.sourceSha256,
    "sha256:36523f878f9b6731b217dd33d155f65039cf6d039502ca7aa0b7280574652b9f",
  );
  assert.equal(validateFlagPathAsset(PORTUGAL_NATIONAL_EMBLEM_ASSET), true);
  assert.equal(
    calculateFlagPathAssetDigest(PORTUGAL_NATIONAL_EMBLEM_ASSET),
    PORTUGAL_NATIONAL_EMBLEM_ASSET.contentSha256,
  );
  assert.doesNotThrow(() => assertFlagPathAssetMatchesManifest(
    PORTUGAL_NATIONAL_EMBLEM_ASSET,
    FLAG_PATH_ASSET_MANIFEST_V1,
  ));
});

test("Portugal's full official emblem fits the reviewed flag-scene-v2 budget", () => {
  assert.equal(validateFixedSymbols(portugalSymbols), true);
  const compiled = compileFixedSymbols(portugalSymbols);
  assert.ok(compiled.length > 200, "the official fill and stroke layers must not be collapsed away");
  assert.ok(compiled.length <= 512);
  assert.deepEqual(new Set(compiled.map(({ scoringGroup }) => scoringGroup)), new Set([
    "pt-national-emblem",
  ]));
  assert.deepEqual(new Set(compiled.map(({ scoringRole }) => scoringRole)), new Set([
    "key-emblem",
  ]));
});

test("Portugal's official emblem retains armillary, shield, quina, and castle colours", () => {
  const colors = new Set(compileFixedSymbols(portugalSymbols).map(({ color }) => color));
  for (const color of ["#fff200", "#231f20", "#ed1c24", "#2e2c70", "#ffffff"]) {
    assert.equal(colors.has(color), true, color);
  }

  assert.equal(fixedSymbolColorAt(portugalSymbols, 120 / 300, 90 / 180), "#ffffff");
  assert.equal(fixedSymbolColorAt(portugalSymbols, 150 / 300, 90 / 180), null);
});
