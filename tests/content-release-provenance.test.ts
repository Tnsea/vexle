import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import {
  buildCurrentContentSnapshot,
  type ContentReleaseSnapshot,
} from "@/lib/content-release";
import {
  ContentReleaseDraftError,
  scaffoldContentReleaseDraft,
  scaffoldCurrentContentReleaseDraft,
} from "@/lib/content-release-draft";
import {
  ContentDeploymentProvenanceError,
  createContentDeploymentProvenance,
  verifyContentDeploymentProvenance,
} from "@/lib/content-release-provenance";
import {
  contentReleaseManifest,
  currentContentRelease,
} from "@/lib/content-release-lock";
import { buildReviewedFlagAssetReleaseReferences } from "@/lib/flag-assets/release-references";

const root = process.cwd();
const SOURCE_REVISION = "0123456789abcdef0123456789abcdef01234567";
const OTHER_REVISION = "1123456789abcdef0123456789abcdef01234567";

function keypair() {
  const pair = generateKeyPairSync("ed25519");
  return {
    privateKey: pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url"),
    publicKey: pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url"),
  };
}

function signedFixture() {
  const keys = keypair();
  const snapshot = buildCurrentContentSnapshot();
  const envelope = createContentDeploymentProvenance({
    release: currentContentRelease,
    snapshot,
    environment: "staging",
    sourceRevision: SOURCE_REVISION,
    buildId: "build-2026.07.19.1",
    keyId: "content-key-01",
    builtAt: "2026-07-19T10:00:00.000Z",
    privateKey: keys.privateKey,
  });
  return { ...keys, snapshot, envelope };
}

test("reviewed Flag asset references cover every local manifest entry with source and license evidence", () => {
  const references = buildReviewedFlagAssetReleaseReferences();
  assert.equal(references.length, 1);
  assert.deepEqual(
    {
      assetId: references[0]?.assetId,
      flagCode: references[0]?.flagCode,
      source: references[0]?.source.url,
      publisher: references[0]?.source.publisher,
      license: references[0]?.license.name,
      licenseEvidence: references[0]?.license.url,
      reviewer: references[0]?.review.reviewer,
    },
    {
      assetId: "pt-national-emblem-v1",
      flagCode: "pt",
      source: "https://www.presidencia.pt/media/povd31yj/bandeiranacional.svg",
      publisher: "Presidency of the Portuguese Republic",
      license: "Portuguese Presidency legal notice — attributed non-commercial reuse",
      licenseEvidence: "https://www.presidencia.pt/avisos-legais/",
      reviewer: "Codex local implementation review",
    },
  );
  assert.equal(Object.isFrozen(references), true);
  assert.equal(Object.isFrozen(references[0]?.license), true);
});

test("Draft scaffold emits a frozen review artifact only for an intentional content diff", () => {
  const snapshot = buildCurrentContentSnapshot();
  const changed = {
    ...snapshot,
    daily: { ...snapshot.daily, epochDateKey: "2026-01-02" as const },
  } as unknown as ContentReleaseSnapshot;
  const artifact = scaffoldContentReleaseDraft({
    id: "content-release-2026-07-22-03",
    preparedBy: "next-editor",
    createdAt: "2026-07-22T11:00:00.000Z",
    snapshot: changed,
    baseRelease: currentContentRelease,
    manifest: contentReleaseManifest,
  });
  assert.equal(artifact.schemaVersion, "content-release-draft-artifact-v1");
  assert.equal(artifact.baseRelease.id, currentContentRelease.id);
  assert.notEqual(artifact.snapshotDigest, currentContentRelease.digest);
  assert.equal(artifact.draft.state, "draft");
  assert.equal(artifact.draft.digest, artifact.snapshotDigest);
  assert.equal(artifact.domainSummaries.length, 6);
  assert.equal(Object.isFrozen(artifact), true);
  assert.equal(Object.isFrozen(artifact.draft), true);
});

test("Draft scaffold rejects a clean snapshot, duplicate ID, and reversed history time", () => {
  assert.throws(
    () => scaffoldCurrentContentReleaseDraft({
      id: "content-release-2026-07-20-03",
      preparedBy: "next-editor",
      createdAt: "2026-07-20T08:00:00.000Z",
    }),
    /No content drift exists/,
  );
  const snapshot = buildCurrentContentSnapshot();
  const changed = {
    ...snapshot,
    daily: { ...snapshot.daily, epochDateKey: "2026-01-02" as const },
  } as unknown as ContentReleaseSnapshot;
  assert.throws(
    () => scaffoldContentReleaseDraft({
      id: currentContentRelease.id,
      preparedBy: "next-editor",
      createdAt: "2026-07-20T08:00:00.000Z",
      snapshot: changed,
      baseRelease: currentContentRelease,
      manifest: contentReleaseManifest,
    }),
    /already exists/,
  );
  assert.throws(
    () => scaffoldContentReleaseDraft({
      id: "content-release-2026-07-20-03",
      preparedBy: "next-editor",
      createdAt: "2026-07-19T08:59:59.000Z",
      snapshot: changed,
      baseRelease: currentContentRelease,
      manifest: contentReleaseManifest,
    }),
    ContentReleaseDraftError,
  );
});

test("Ed25519 provenance binds the Published release, source, build, key, and environment", () => {
  const fixture = signedFixture();
  const verified = verifyContentDeploymentProvenance({
    envelope: fixture.envelope,
    release: currentContentRelease,
    snapshot: fixture.snapshot,
    publicKey: fixture.publicKey,
    expectedEnvironment: "staging",
    expectedSourceRevision: SOURCE_REVISION,
    expectedBuildId: "build-2026.07.19.1",
    expectedKeyId: "content-key-01",
  });
  assert.deepEqual(verified, fixture.envelope);
  assert.equal(verified.algorithm, "ed25519");
  assert.equal(verified.payload.contentDigest, currentContentRelease.digest);
  assert.equal(Object.isFrozen(verified), true);
  assert.equal(Object.isFrozen(verified.payload), true);
});

test("provenance rejects payload/signature tampering and a different key", () => {
  const fixture = signedFixture();
  const tamperedPayload = {
    ...fixture.envelope,
    payload: { ...fixture.envelope.payload, environment: "production" },
  };
  const tamperedSignature = {
    ...fixture.envelope,
    signature: `${fixture.envelope.signature.slice(0, -1)}${fixture.envelope.signature.endsWith("A") ? "B" : "A"}`,
  };
  for (const envelope of [tamperedPayload, tamperedSignature]) {
    assert.throws(
      () => verifyContentDeploymentProvenance({
        envelope,
        release: currentContentRelease,
        snapshot: fixture.snapshot,
        publicKey: fixture.publicKey,
        expectedEnvironment: "staging",
        expectedSourceRevision: SOURCE_REVISION,
        expectedBuildId: "build-2026.07.19.1",
        expectedKeyId: "content-key-01",
      }),
      ContentDeploymentProvenanceError,
    );
  }
  assert.throws(
    () => verifyContentDeploymentProvenance({
      envelope: fixture.envelope,
      release: currentContentRelease,
      snapshot: fixture.snapshot,
      publicKey: keypair().publicKey,
      expectedEnvironment: "staging",
      expectedSourceRevision: SOURCE_REVISION,
      expectedBuildId: "build-2026.07.19.1",
      expectedKeyId: "content-key-01",
    }),
    /signature is not valid/,
  );
});

test("provenance verification fails closed on every deployment expectation mismatch", () => {
  const fixture = signedFixture();
  const cases = [
    { expectedEnvironment: "production" as const },
    { expectedSourceRevision: OTHER_REVISION },
    { expectedBuildId: "build-other" },
    { expectedKeyId: "content-key-02" },
  ];
  for (const changed of cases) {
    assert.throws(
      () => verifyContentDeploymentProvenance({
        envelope: fixture.envelope,
        release: currentContentRelease,
        snapshot: fixture.snapshot,
        publicKey: fixture.publicKey,
        expectedEnvironment: "staging",
        expectedSourceRevision: SOURCE_REVISION,
        expectedBuildId: "build-2026.07.19.1",
        expectedKeyId: "content-key-01",
        ...changed,
      }),
      /does not match the expected deployment/,
    );
  }
});

test("provenance refuses stale release identity and current-lock content drift", () => {
  const fixture = signedFixture();
  const staleRelease = {
    ...currentContentRelease,
    id: "content-release-2026-07-20-04",
    audit: currentContentRelease.audit.map((entry) => ({ ...entry })),
  };
  const staleEnvelope = createContentDeploymentProvenance({
    release: staleRelease,
    snapshot: fixture.snapshot,
    environment: "staging",
    sourceRevision: SOURCE_REVISION,
    buildId: "build-2026.07.19.1",
    keyId: "content-key-01",
    builtAt: "2026-07-19T10:00:00.000Z",
    privateKey: fixture.privateKey,
  });
  assert.throws(
    () => verifyContentDeploymentProvenance({
      envelope: staleEnvelope,
      release: currentContentRelease,
      snapshot: fixture.snapshot,
      publicKey: fixture.publicKey,
      expectedEnvironment: "staging",
      expectedSourceRevision: SOURCE_REVISION,
      expectedBuildId: "build-2026.07.19.1",
      expectedKeyId: "content-key-01",
    }),
    /releaseId does not match/,
  );
  const changed = {
    ...fixture.snapshot,
    daily: { ...fixture.snapshot.daily, epochDateKey: "2026-01-02" as const },
  } as unknown as ContentReleaseSnapshot;
  assert.throws(
    () => verifyContentDeploymentProvenance({
      envelope: fixture.envelope,
      release: currentContentRelease,
      snapshot: changed,
      publicKey: fixture.publicKey,
      expectedEnvironment: "staging",
      expectedSourceRevision: SOURCE_REVISION,
      expectedBuildId: "build-2026.07.19.1",
      expectedKeyId: "content-key-01",
    }),
    /Content drift detected/,
  );
});

test("Draft and provenance libraries stay operational-only while scripts isolate key environment access", async () => {
  const [draftSource, provenanceSource, createScript, verifyScript, pageSource, nextConfigSource] = await Promise.all([
    readFile(join(root, "src/lib/content-release-draft.ts"), "utf8"),
    readFile(join(root, "src/lib/content-release-provenance.ts"), "utf8"),
    readFile(join(root, "scripts/create-content-provenance.ts"), "utf8"),
    readFile(join(root, "scripts/verify-content-deployment.ts"), "utf8"),
    readFile(join(root, "src/app/ops/content/page.tsx"), "utf8"),
    readFile(join(root, "next.config.ts"), "utf8"),
  ]);
  for (const source of [draftSource, provenanceSource]) {
    assert.doesNotMatch(source, /@\/server\/|localStorage|document\.cookie|supabase|process\.env/);
  }
  assert.match(createScript, /VEXLE_CONTENT_PROVENANCE_PRIVATE_KEY/);
  assert.match(verifyScript, /VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY/);
  assert.doesNotMatch(createScript, /console\.(?:log|error)\([^\n]*privateKey/);
  assert.match(pageSource, /Repository release workflow/);
  assert.match(pageSource, /Reviewed Flag asset evidence/);
  assert.match(pageSource, /Signed deployment/);
  assert.doesNotMatch(pageSource, /<form|<input|<button|SiteAnalytics|JsonLd/);
  assert.doesNotMatch(pageSource, /VEXLE_CONTENT_PROVENANCE_|process\.env|\.signature/);
  assert.match(nextConfigSource, /source: "\/ops\/content\/:path\*"/);
  assert.match(nextConfigSource, /public, no-store/);
  assert.match(nextConfigSource, /noindex, nofollow, noarchive, nosnippet/);
});

test("provenance create and deploy-verify repository commands interoperate without exposing the private key", async () => {
  const keys = keypair();
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "vexle-content-provenance-"));
  const envelopePath = join(temporaryDirectory, "provenance.json");
  try {
    const created = spawnSync(process.execPath, [
      "--import",
      "tsx",
      "scripts/create-content-provenance.ts",
      "--environment",
      "staging",
      "--source-revision",
      SOURCE_REVISION,
      "--build-id",
      "build-cli-01",
      "--key-id",
      "content-key-01",
      "--built-at",
      "2026-07-19T10:30:00.000Z",
    ], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        VEXLE_CONTENT_PROVENANCE_PRIVATE_KEY: keys.privateKey,
      },
    });
    assert.equal(created.status, 0, created.stderr);
    assert.doesNotMatch(`${created.stdout}\n${created.stderr}`, new RegExp(keys.privateKey, "u"));
    const parsed = JSON.parse(created.stdout) as { payload?: { buildId?: string } };
    assert.equal(parsed.payload?.buildId, "build-cli-01");
    await writeFile(envelopePath, created.stdout, { encoding: "utf8", flag: "wx" });

    const verified = spawnSync(process.execPath, [
      "--import",
      "tsx",
      "scripts/verify-content-deployment.ts",
      "--file",
      envelopePath,
      "--environment",
      "staging",
      "--source-revision",
      SOURCE_REVISION,
      "--build-id",
      "build-cli-01",
      "--key-id",
      "content-key-01",
    ], {
      cwd: root,
      encoding: "utf8",
      env: {
        ...process.env,
        VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY: keys.publicKey,
      },
    });
    assert.equal(verified.status, 0, verified.stderr);
    assert.match(verified.stdout, /build-cli-01 is verified for staging/);
    assert.doesNotMatch(`${verified.stdout}\n${verified.stderr}`, new RegExp(keys.privateKey, "u"));
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true });
  }
});
