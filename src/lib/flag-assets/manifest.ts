import {
  assertValidFlagPathAsset,
  flagPathAssetScene,
  FlagPathAssetValidationError,
} from "@/lib/flag-assets/path-asset";
import {
  FLAG_PATH_ASSET_MANIFEST_VERSION,
  FLAG_PATH_ASSET_TARGET_CODES,
  type FlagPathAsset,
  type FlagPathAssetManifest,
  type FlagPathAssetManifestEntry,
} from "@/lib/flag-assets/types";
import manifestData from "@/lib/flag-assets/manifest-data.json";

const ID = /^[a-z0-9][a-z0-9._:-]{0,63}$/;
const SHA256 = /^sha256:[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

function fail(message: string): never {
  throw new FlagPathAssetValidationError(message);
}

function plainRecord(value: unknown, context: string) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) fail(`${context} must be a plain object.`);
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) fail(`${context} must be a plain object.`);
  return value as Record<string, unknown>;
}

function exact(value: Record<string, unknown>, keys: readonly string[], context: string) {
  const actual = Object.keys(value);
  const missing = keys.filter((key) => !Object.prototype.hasOwnProperty.call(value, key));
  const extra = actual.filter((key) => !keys.includes(key));
  if (missing.length || extra.length) fail(`${context} has missing or unsupported fields.`);
}

function assertEntry(value: unknown, index: number): asserts value is FlagPathAssetManifestEntry {
  const context = `manifest.entries[${index}]`;
  const entry = plainRecord(value, context);
  exact(entry, ["assetId", "flagCode", "revision", "contentSha256", "sourceUrl", "sourceSha256", "retrievedAt", "licenseName", "reviewedAt"], context);
  if (typeof entry.assetId !== "string" || !ID.test(entry.assetId)) fail(`${context}.assetId is invalid.`);
  if (!FLAG_PATH_ASSET_TARGET_CODES.some((code) => code === entry.flagCode)) fail(`${context}.flagCode is invalid.`);
  if (!entry.assetId.startsWith(`${entry.flagCode}-`)) fail(`${context}.assetId must start with its flag code.`);
  if (!Number.isInteger(entry.revision) || Number(entry.revision) < 1) fail(`${context}.revision is invalid.`);
  for (const key of ["contentSha256", "sourceSha256"] as const) {
    if (typeof entry[key] !== "string" || !SHA256.test(entry[key])) fail(`${context}.${key} is invalid.`);
  }
  if (typeof entry.sourceUrl !== "string") fail(`${context}.sourceUrl is invalid.`);
  try {
    const sourceUrl = new URL(entry.sourceUrl);
    if (sourceUrl.protocol !== "https:" || sourceUrl.username || sourceUrl.password) fail(`${context}.sourceUrl is invalid.`);
  } catch {
    fail(`${context}.sourceUrl is invalid.`);
  }
  for (const key of ["retrievedAt", "reviewedAt"] as const) {
    if (typeof entry[key] !== "string" || !DATE.test(entry[key])) fail(`${context}.${key} is invalid.`);
    const parsed = new Date(`${entry[key]}T00:00:00.000Z`);
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== entry[key]) {
      fail(`${context}.${key} is invalid.`);
    }
  }
  if (typeof entry.licenseName !== "string" || entry.licenseName.trim() !== entry.licenseName || !entry.licenseName) {
    fail(`${context}.licenseName is invalid.`);
  }
}

export function assertValidFlagPathAssetManifest(value: unknown): asserts value is FlagPathAssetManifest {
  const manifest = plainRecord(value, "manifest");
  exact(manifest, ["schemaVersion", "entries"], "manifest");
  if (manifest.schemaVersion !== FLAG_PATH_ASSET_MANIFEST_VERSION) fail("manifest.schemaVersion is invalid.");
  if (!Array.isArray(manifest.entries)) fail("manifest.entries must be an array.");
  const ids = new Set<string>();
  const revisions = new Set<string>();
  for (let index = 0; index < manifest.entries.length; index += 1) {
    if (!Object.prototype.hasOwnProperty.call(manifest.entries, index)) fail("manifest.entries cannot be sparse.");
    const entry = manifest.entries[index];
    assertEntry(entry, index);
    if (ids.has(entry.assetId)) fail(`manifest contains duplicate asset ${entry.assetId}.`);
    const revisionKey = `${entry.flagCode}:${entry.revision}`;
    if (revisions.has(revisionKey)) {
      fail(`manifest contains duplicate ${entry.flagCode} revision ${entry.revision}.`);
    }
    ids.add(entry.assetId);
    revisions.add(revisionKey);
  }
}

export function assertFlagPathAssetMatchesManifest(
  value: unknown,
  manifest: unknown,
): asserts value is FlagPathAsset {
  assertValidFlagPathAsset(value);
  assertValidFlagPathAssetManifest(manifest);
  const entry = manifest.entries.find((candidate) => candidate.assetId === value.assetId);
  if (!entry) fail(`asset ${value.assetId} is not present in the reviewed local manifest.`);
  const expected = {
    assetId: value.assetId,
    flagCode: value.flagCode,
    revision: value.revision,
    contentSha256: value.contentSha256,
    sourceUrl: value.source.url,
    sourceSha256: value.source.sourceSha256,
    retrievedAt: value.source.retrievedAt,
    licenseName: value.source.license.name,
    reviewedAt: value.review.reviewedAt,
  };
  for (const key of Object.keys(expected) as Array<keyof typeof expected>) {
    if (entry[key] !== expected[key]) fail(`asset ${value.assetId} does not match manifest field ${key}.`);
  }
}

export function registeredFlagPathAssetScene(value: unknown, manifest: unknown) {
  assertFlagPathAssetMatchesManifest(value, manifest);
  return flagPathAssetScene(value);
}

function frozenManifest(value: unknown): FlagPathAssetManifest {
  assertValidFlagPathAssetManifest(value);
  return Object.freeze({
    schemaVersion: FLAG_PATH_ASSET_MANIFEST_VERSION,
    entries: Object.freeze(value.entries.map((entry) => Object.freeze({ ...entry }))),
  });
}

/** Reviewed manifest data remains independent from the statically imported asset objects. */
export const FLAG_PATH_ASSET_MANIFEST_V1 = frozenManifest(manifestData);
