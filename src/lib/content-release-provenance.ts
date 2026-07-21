import {
  createPrivateKey,
  createPublicKey,
  sign as cryptoSign,
  verify as cryptoVerify,
} from "node:crypto";

import type { ContentReleaseSnapshot } from "@/lib/content-release";
import { stableCanonicalJson } from "@/lib/flag-model";
import {
  type ContentReleaseRecord,
  validateContentReleaseLock,
} from "@/lib/content-release-lock";

export const CONTENT_DEPLOYMENT_PROVENANCE_VERSION =
  "content-deployment-provenance-v1" as const;
export const CONTENT_DEPLOYMENT_PROVENANCE_ALGORITHM = "ed25519" as const;
export const CONTENT_DEPLOYMENT_ENVIRONMENTS = Object.freeze([
  "preview",
  "staging",
  "production",
] as const);

export type ContentDeploymentEnvironment =
  typeof CONTENT_DEPLOYMENT_ENVIRONMENTS[number];

export interface ContentDeploymentProvenancePayload {
  readonly schemaVersion: typeof CONTENT_DEPLOYMENT_PROVENANCE_VERSION;
  readonly releaseId: string;
  readonly contentDigest: `sha256:${string}`;
  readonly snapshotSchemaVersion: string;
  readonly environment: ContentDeploymentEnvironment;
  readonly sourceRevision: string;
  readonly buildId: string;
  readonly keyId: string;
  readonly builtAt: string;
}

export interface ContentDeploymentProvenanceEnvelope {
  readonly payload: ContentDeploymentProvenancePayload;
  readonly algorithm: typeof CONTENT_DEPLOYMENT_PROVENANCE_ALGORITHM;
  readonly signature: string;
}

export class ContentDeploymentProvenanceError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "ContentDeploymentProvenanceError";
  }
}

const RELEASE_ID = /^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$/;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const SOURCE_REVISION = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const BUILD_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const KEY_ID = /^[a-z][a-z0-9._-]{2,39}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function fail(message: string): never {
  throw new ContentDeploymentProvenanceError(message);
}

function plainRecord(value: unknown, label: string) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail(`${label} must be a plain object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    fail(`${label} must be a plain object.`);
  }
  return value as Record<string, unknown>;
}

function exactKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string,
) {
  const actual = Object.keys(value);
  if (
    actual.length !== expected.length ||
    expected.some((key) => !Object.prototype.hasOwnProperty.call(value, key))
  ) {
    fail(`${label} has missing or unsupported fields.`);
  }
}

function canonicalTimestamp(value: unknown, label: string): asserts value is string {
  if (typeof value !== "string") fail(`${label} must be a canonical UTC timestamp.`);
  const timestamp = Date.parse(value);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString() !== value) {
    fail(`${label} must be a canonical UTC timestamp.`);
  }
}

function canonicalBase64url(value: string, expectedBytes?: number) {
  if (!BASE64URL.test(value)) fail("Deployment provenance contains invalid base64url data.");
  const decoded = Buffer.from(value, "base64url");
  if (
    decoded.length === 0 ||
    decoded.toString("base64url") !== value ||
    expectedBytes !== undefined && decoded.length !== expectedBytes
  ) {
    fail("Deployment provenance contains invalid base64url data.");
  }
  return decoded;
}

function importPrivateKey(value: string) {
  try {
    const key = createPrivateKey({
      key: canonicalBase64url(value),
      format: "der",
      type: "pkcs8",
    });
    if (key.asymmetricKeyType !== "ed25519") fail("The provenance private key must be Ed25519.");
    return key;
  } catch (error) {
    if (error instanceof ContentDeploymentProvenanceError) throw error;
    fail("The provenance private key is invalid.");
  }
}

function importPublicKey(value: string) {
  try {
    const key = createPublicKey({
      key: canonicalBase64url(value),
      format: "der",
      type: "spki",
    });
    if (key.asymmetricKeyType !== "ed25519") fail("The provenance public key must be Ed25519.");
    return key;
  } catch (error) {
    if (error instanceof ContentDeploymentProvenanceError) throw error;
    fail("The provenance public key is invalid.");
  }
}

function assertValidPayload(
  value: unknown,
): asserts value is ContentDeploymentProvenancePayload {
  const payload = plainRecord(value, "Deployment provenance payload");
  exactKeys(payload, [
    "schemaVersion",
    "releaseId",
    "contentDigest",
    "snapshotSchemaVersion",
    "environment",
    "sourceRevision",
    "buildId",
    "keyId",
    "builtAt",
  ], "Deployment provenance payload");
  if (payload.schemaVersion !== CONTENT_DEPLOYMENT_PROVENANCE_VERSION) {
    fail("The deployment provenance schema is unsupported.");
  }
  if (typeof payload.releaseId !== "string" || !RELEASE_ID.test(payload.releaseId)) {
    fail("The deployment provenance release ID is invalid.");
  }
  if (typeof payload.contentDigest !== "string" || !DIGEST.test(payload.contentDigest)) {
    fail("The deployment provenance content digest is invalid.");
  }
  if (
    typeof payload.snapshotSchemaVersion !== "string" ||
    !/^content-snapshot-v[1-9][0-9]*$/.test(payload.snapshotSchemaVersion)
  ) {
    fail("The deployment provenance snapshot schema is invalid.");
  }
  if (
    typeof payload.environment !== "string" ||
    !CONTENT_DEPLOYMENT_ENVIRONMENTS.includes(payload.environment as ContentDeploymentEnvironment)
  ) {
    fail("The deployment provenance environment is invalid.");
  }
  if (
    typeof payload.sourceRevision !== "string" ||
    !SOURCE_REVISION.test(payload.sourceRevision)
  ) {
    fail("The deployment provenance source revision is invalid.");
  }
  if (typeof payload.buildId !== "string" || !BUILD_ID.test(payload.buildId)) {
    fail("The deployment provenance build ID is invalid.");
  }
  if (typeof payload.keyId !== "string" || !KEY_ID.test(payload.keyId)) {
    fail("The deployment provenance key ID is invalid.");
  }
  canonicalTimestamp(payload.builtAt, "Deployment provenance build timestamp");
}

export function assertValidContentDeploymentProvenance(
  value: unknown,
): asserts value is ContentDeploymentProvenanceEnvelope {
  const envelope = plainRecord(value, "Deployment provenance envelope");
  exactKeys(envelope, ["payload", "algorithm", "signature"], "Deployment provenance envelope");
  assertValidPayload(envelope.payload);
  if (envelope.algorithm !== CONTENT_DEPLOYMENT_PROVENANCE_ALGORITHM) {
    fail("The deployment provenance signature algorithm is unsupported.");
  }
  if (typeof envelope.signature !== "string") {
    fail("The deployment provenance signature is invalid.");
  }
  canonicalBase64url(envelope.signature, 64);
}

function freezeEnvelope(
  envelope: ContentDeploymentProvenanceEnvelope,
): ContentDeploymentProvenanceEnvelope {
  return Object.freeze({
    payload: Object.freeze({ ...envelope.payload }),
    algorithm: envelope.algorithm,
    signature: envelope.signature,
  });
}

function signingBytes(payload: ContentDeploymentProvenancePayload) {
  return Buffer.from(stableCanonicalJson(payload), "utf8");
}

export function createContentDeploymentProvenance(input: {
  release: ContentReleaseRecord;
  snapshot: ContentReleaseSnapshot;
  environment: ContentDeploymentEnvironment;
  sourceRevision: string;
  buildId: string;
  keyId: string;
  builtAt: string;
  privateKey: string;
}) {
  validateContentReleaseLock(input.release, input.snapshot);
  const payload: ContentDeploymentProvenancePayload = {
    schemaVersion: CONTENT_DEPLOYMENT_PROVENANCE_VERSION,
    releaseId: input.release.id,
    contentDigest: input.release.digest,
    snapshotSchemaVersion: input.release.snapshotSchemaVersion,
    environment: input.environment,
    sourceRevision: input.sourceRevision,
    buildId: input.buildId,
    keyId: input.keyId,
    builtAt: input.builtAt,
  };
  assertValidPayload(payload);
  const signature = cryptoSign(
    null,
    signingBytes(payload),
    importPrivateKey(input.privateKey),
  ).toString("base64url");
  return freezeEnvelope({
    payload,
    algorithm: CONTENT_DEPLOYMENT_PROVENANCE_ALGORITHM,
    signature,
  });
}

export function verifyContentDeploymentProvenance(input: {
  envelope: unknown;
  release: ContentReleaseRecord;
  snapshot: ContentReleaseSnapshot;
  publicKey: string;
  expectedEnvironment: ContentDeploymentEnvironment;
  expectedSourceRevision: string;
  expectedBuildId: string;
  expectedKeyId: string;
}) {
  validateContentReleaseLock(input.release, input.snapshot);
  const envelope = verifyContentDeploymentProvenanceSignature({
    envelope: input.envelope,
    publicKey: input.publicKey,
  });

  const expected = {
    releaseId: input.release.id,
    contentDigest: input.release.digest,
    snapshotSchemaVersion: input.release.snapshotSchemaVersion,
    environment: input.expectedEnvironment,
    sourceRevision: input.expectedSourceRevision,
    buildId: input.expectedBuildId,
    keyId: input.expectedKeyId,
  } as const;
  for (const [key, value] of Object.entries(expected)) {
    if (envelope.payload[key as keyof typeof expected] !== value) {
      fail(`The deployment provenance ${key} does not match the expected deployment.`);
    }
  }
  return freezeEnvelope(envelope);
}

/**
 * Verifies only the canonical envelope shape and Ed25519 signature. Callers must still
 * compare every payload field with their own trusted release/build/environment facts.
 * This is used by the activation outbox, whose target release is an immutable
 * repository record rather than the currently executing snapshot.
 */
export function verifyContentDeploymentProvenanceSignature(input: {
  envelope: unknown;
  publicKey: string;
}) {
  assertValidContentDeploymentProvenance(input.envelope);
  const envelope = input.envelope;
  const verified = cryptoVerify(
    null,
    signingBytes(envelope.payload),
    importPublicKey(input.publicKey),
    canonicalBase64url(envelope.signature, 64),
  );
  if (!verified) fail("The deployment provenance signature is not valid.");
  return freezeEnvelope(envelope);
}
