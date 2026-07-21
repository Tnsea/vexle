import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  FLAG_PATH_ASSET_MANIFEST_VERSION,
  assertFlagPathAssetMatchesManifest,
  assertValidFlagPathAsset,
  calculateFlagPathAssetDigest,
  canonicalFlagPathAssetSource,
  flagPathAssetScene,
  registeredFlagPathAssetScene,
  sha256Text,
  validateFlagPathAsset,
  type FlagPathAsset,
  type FlagPathAssetManifest,
} from "@/lib/flag-assets";
import { compileFixedSymbols } from "@/lib/flag-symbols";

const ZERO_DIGEST = `sha256:${"0".repeat(64)}` as const;

function approvedFixture(): FlagPathAsset {
  const draft: FlagPathAsset = {
    schemaVersion: "flag-path-asset-v1",
    assetId: "pt-test-emblem-v1",
    flagCode: "pt",
    revision: 1,
    coordinateSpace: { width: 300, height: 180 },
    transform: { translateX: 2, translateY: 3 },
    paths: [
      {
        id: "pt-test-field",
        segments: [
          { command: "M", x: 20, y: 20 },
          { command: "L", x: 100, y: 20 },
          { command: "L", x: 100, y: 100 },
          { command: "L", x: 20, y: 100 },
          { command: "Z" },
          { command: "M", x: 40, y: 40 },
          { command: "L", x: 80, y: 40 },
          { command: "L", x: 80, y: 80 },
          { command: "L", x: 40, y: 80 },
          { command: "Z" },
        ],
        scoringGroup: "pt-national-emblem",
        fill: { color: "#006600" },
        fillRule: "evenodd",
        role: "emblem",
        scoringRole: "key-emblem",
      },
      {
        id: "pt-test-detail",
        segments: [
          { command: "M", x: 120, y: 30 },
          { command: "L", x: 180, y: 90 },
          { command: "L", x: 120, y: 90 },
          { command: "Z" },
        ],
        scoringGroup: "pt-national-emblem",
        fill: { color: "#cc0000" },
        stroke: { color: "#ffcc00", width: 3, lineCap: "round", lineJoin: "miter" },
        transform: { rotate: 5, originX: 150, originY: 60 },
        role: "emblem",
        scoringRole: "key-emblem",
      },
    ],
    source: {
      url: "https://example.org/official-source.svg",
      publisher: "Test fixture authority",
      retrievedAt: "2026-07-18",
      sourceSha256: ZERO_DIGEST,
      license: {
        name: "Test-only permission record",
        url: "https://example.org/license",
        notice: "Synthetic geometry for tests; not an official Portuguese emblem.",
      },
    },
    review: {
      status: "approved",
      reviewedAt: "2026-07-18",
      reviewer: "Automated test fixture",
      geometryChecked: true,
      licenseChecked: true,
    },
    contentSha256: ZERO_DIGEST,
  };
  return { ...draft, contentSha256: calculateFlagPathAssetDigest(draft) };
}

function manifestFor(asset: FlagPathAsset): FlagPathAssetManifest {
  return {
    schemaVersion: FLAG_PATH_ASSET_MANIFEST_VERSION,
    entries: [{
      assetId: asset.assetId,
      flagCode: asset.flagCode,
      revision: asset.revision,
      contentSha256: asset.contentSha256,
      sourceUrl: asset.source.url,
      sourceSha256: asset.source.sourceSha256,
      retrievedAt: asset.source.retrievedAt,
      licenseName: asset.source.license.name,
      reviewedAt: asset.review.reviewedAt,
    }],
  };
}

test("browser-safe SHA-256 matches Node for ASCII and Unicode", () => {
  for (const value of ["", "abc", "Vexle 旗帜"] as const) {
    const expected = `sha256:${createHash("sha256").update(value).digest("hex")}`;
    assert.equal(sha256Text(value), expected);
  }
});

test("approved multi-path assets compile through the existing strict scene engine", () => {
  const asset = approvedFixture();
  assert.equal(validateFlagPathAsset(asset), true);
  assert.doesNotThrow(() => assertValidFlagPathAsset(asset));
  const source = canonicalFlagPathAssetSource(asset);
  assert.equal(asset.contentSha256, `sha256:${createHash("sha256").update(source).digest("hex")}`);
  const compiled = compileFixedSymbols(flagPathAssetScene(asset));
  assert.equal(compiled.length, 3, "different fill/stroke paints expand in deterministic paint order");
  assert.deepEqual(compiled.map(({ scoringGroup }) => scoringGroup), [
    "pt-national-emblem",
    "pt-national-emblem",
    "pt-national-emblem",
  ]);
});

test("assets must match an independent reviewed manifest before use", () => {
  const asset = approvedFixture();
  const manifest = manifestFor(asset);
  assert.doesNotThrow(() => assertFlagPathAssetMatchesManifest(asset, manifest));
  assert.equal(compileFixedSymbols(registeredFlagPathAssetScene(asset, manifest)).length, 3);
  assert.throws(
    () => registeredFlagPathAssetScene(asset, { ...manifest, entries: [] }),
    /not present in the reviewed local manifest/,
  );
  const originalEntry = manifest.entries[0]!;
  const changedManifest: FlagPathAssetManifest = {
    ...manifest,
    entries: [{ ...originalEntry, sourceUrl: "https://example.org/changed.svg" }],
  };
  assert.throws(() => assertFlagPathAssetMatchesManifest(asset, changedManifest), /sourceUrl/);
});

test("validation fails closed for raw SVG fields, unreviewed metadata, and digest drift", () => {
  const asset = approvedFixture();
  const rawPath = {
    ...asset,
    paths: [{ ...asset.paths[0], d: "M0 0Z" }, ...asset.paths.slice(1)],
  };
  assert.equal(validateFlagPathAsset(rawPath), false);
  assert.throws(() => assertValidFlagPathAsset(rawPath), /unsupported fields: d/);

  const unreviewed = { ...asset, review: { ...asset.review, geometryChecked: false } };
  assert.equal(validateFlagPathAsset(unreviewed), false);
  assert.throws(() => assertValidFlagPathAsset(unreviewed), /approved geometry and license checks/);

  const drifted = { ...asset, source: { ...asset.source, publisher: "Changed after review" } };
  assert.equal(validateFlagPathAsset(drifted), false);
  assert.throws(() => assertValidFlagPathAsset(drifted), /does not match normalized content/);

  const remoteProtocol = { ...asset, source: { ...asset.source, url: "http://example.org/source.svg" } };
  assert.equal(validateFlagPathAsset(remoteProtocol), false);
});
