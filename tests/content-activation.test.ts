import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test, { afterEach, beforeEach } from "node:test";

import {
  CONTENT_ACTIVATION_CACHE_TAGS,
  ContentActivationError,
  cancelContentActivationPlan,
  claimContentActivationPlan,
  createContentReleaseActivationPlan,
  createContentRollbackActivationPlan,
  failContentActivationPlan,
  renewContentActivationClaim,
  succeedContentActivationPlan,
} from "@/lib/content-activation";
import { buildCurrentContentSnapshot } from "@/lib/content-release";
import { createContentDeploymentProvenance } from "@/lib/content-release-provenance";
import { currentContentRelease } from "@/lib/content-release-lock";
import {
  acknowledgeContentActivation,
  claimDueContentActivation,
  loadContentActivationWorkbench,
  projectContentActivationPlan,
  renewContentActivationClaimLease,
  scheduleContentActivation,
} from "@/server/content-activation-service";
import { resetContentActivationStoreForTests } from "@/server/content-activation-store";
import {
  contentOperatorSubjectHash,
  createContentOperatorSessionSecret,
} from "@/server/content-operator-auth";
import {
  getContentOperatorStore,
  resetContentOperatorStoreForTests,
} from "@/server/content-operator-store";

const root = process.cwd();
const NOW = Date.parse("2026-07-19T12:00:00.000Z");
const SOURCE_REVISION = "0123456789abcdef0123456789abcdef01234567";
const KEY_ID = "content-key-01";
const WORKER_SECRET = "w".repeat(43);
const environmentKeys = [
  "VEXLE_USE_MEMORY_DB",
  "VEXLE_CONTENT_OPERATOR_SECRET",
  "VEXLE_CONTENT_ACTIVATION_ENABLED",
  "VEXLE_CONTENT_STAGING_ACTIVATION_ENABLED",
  "VEXLE_CONTENT_PRODUCTION_ACTIVATION_ENABLED",
  "VEXLE_CONTENT_ROLLBACK_ENABLED",
  "VEXLE_CONTENT_STAGING_ORIGIN",
  "VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY",
  "VEXLE_CONTENT_PROVENANCE_KEY_ID",
  "VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET",
] as const;
const originalEnvironment = new Map<string, string | undefined>();

function uuid(value: number) {
  return `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
}

function keys() {
  const pair = generateKeyPairSync("ed25519");
  return {
    privateKey: pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url"),
    publicKey: pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url"),
  };
}

function envelope(input: {
  privateKey: string;
  environment: "staging" | "production";
  buildId: string;
  builtAt?: string;
}) {
  return createContentDeploymentProvenance({
    release: currentContentRelease,
    snapshot: buildCurrentContentSnapshot(),
    environment: input.environment,
    sourceRevision: SOURCE_REVISION,
    buildId: input.buildId,
    keyId: KEY_ID,
    builtAt: input.builtAt ?? new Date(NOW - 60_000).toISOString(),
    privateKey: input.privateKey,
  });
}

function successfulPlan(input: {
  privateKey: string;
  publicKey: string;
  environment: "staging" | "production";
  buildId: string;
  start: number;
  idBase: number;
  stagingPlan?: ReturnType<typeof succeedContentActivationPlan>;
}) {
  const scheduled = createContentReleaseActivationPlan({
    planId: uuid(input.idBase),
    requestId: uuid(input.idBase + 1),
    environment: input.environment,
    activateAt: new Date(input.start + 1_000).toISOString(),
    note: "Deploy the reviewed immutable content release.",
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: envelope({
      privateKey: input.privateKey,
      environment: input.environment,
      buildId: input.buildId,
    }),
    publicKey: input.publicKey,
    expectedKeyId: KEY_ID,
    stagingPlan: input.stagingPlan,
    now: input.start,
  });
  const claimed = claimContentActivationPlan({
    plan: scheduled,
    requestId: uuid(input.idBase + 2),
    expectedRevision: 1,
    claimId: uuid(input.idBase + 3),
    now: input.start + 1_000,
  });
  return succeedContentActivationPlan({
    plan: claimed,
    requestId: uuid(input.idBase + 4),
    expectedRevision: 2,
    claimId: uuid(input.idBase + 3),
    providerDeploymentId: `provider-${input.buildId}`,
    deployedRevision: SOURCE_REVISION,
    deployedAt: new Date(input.start + 2_000).toISOString(),
    cacheTags: [...CONTENT_ACTIVATION_CACHE_TAGS],
    cacheInvalidatedAt: new Date(input.start + 3_000).toISOString(),
    baseUrl: input.environment === "production" ? "https://vexle.net/" : "https://staging.vexle.net/",
    smokeCheckedAt: new Date(input.start + 4_000).toISOString(),
    smokeStatus: "passed",
    stagingOrigin: "https://staging.vexle.net/",
    now: input.start + 5_000,
  });
}

beforeEach(() => {
  for (const key of environmentKeys) originalEnvironment.set(key, process.env[key]);
  process.env.VEXLE_USE_MEMORY_DB = "1";
  process.env.VEXLE_CONTENT_OPERATOR_SECRET = "activation-operator-secret-that-is-independent";
  resetContentOperatorStoreForTests();
  resetContentActivationStoreForTests();
});

afterEach(() => {
  resetContentActivationStoreForTests();
  resetContentOperatorStoreForTests();
  for (const key of environmentKeys) {
    const value = originalEnvironment.get(key);
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  originalEnvironment.clear();
});

async function publisherSession() {
  const store = getContentOperatorStore();
  const subjectHash = contentOperatorSubjectHash("google", "activation-publisher-subject");
  await store.provisionOperator({
    provider: "google",
    subjectHash,
    actor: "release-publisher",
    roles: ["publisher"],
    active: true,
    now: NOW,
  });
  const session = createContentOperatorSessionSecret();
  await store.createSessionForIdentity({
    provider: "google",
    subjectHash,
    sessionDigest: session.digest,
    now: NOW,
    expiresAt: NOW + 8 * 60 * 60_000,
  });
  return session.token;
}

function configureActivation(publicKey: string) {
  process.env.VEXLE_CONTENT_ACTIVATION_ENABLED = "1";
  process.env.VEXLE_CONTENT_STAGING_ACTIVATION_ENABLED = "1";
  process.env.VEXLE_CONTENT_PRODUCTION_ACTIVATION_ENABLED = "1";
  process.env.VEXLE_CONTENT_ROLLBACK_ENABLED = "1";
  process.env.VEXLE_CONTENT_STAGING_ORIGIN = "https://staging.vexle.net/";
  process.env.VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY = publicKey;
  process.env.VEXLE_CONTENT_PROVENANCE_KEY_ID = KEY_ID;
  process.env.VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET = WORKER_SECRET;
}

test("signed activation lifecycle is due-only and requires complete deployment evidence", () => {
  const pair = keys();
  const signed = envelope({ privateKey: pair.privateKey, environment: "staging", buildId: "build-core-01" });
  const plan = createContentReleaseActivationPlan({
    planId: uuid(1),
    requestId: uuid(2),
    environment: "staging",
    activateAt: new Date(NOW + 60_000).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: signed,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  });
  assert.equal(plan.state, "scheduled");
  assert.throws(() => claimContentActivationPlan({
    plan,
    requestId: uuid(3),
    expectedRevision: 1,
    claimId: uuid(4),
    now: NOW + 59_999,
  }), /not due/i);
  const claimed = claimContentActivationPlan({
    plan,
    requestId: uuid(3),
    expectedRevision: 1,
    claimId: uuid(4),
    now: NOW + 60_000,
  });
  assert.equal(claimed.state, "claimed");
  assert.equal(claimed.events.at(-1)?.actor, "deployment-worker");
  assert.throws(() => succeedContentActivationPlan({
    plan: claimed,
    requestId: uuid(5),
    expectedRevision: 2,
    claimId: uuid(4),
    providerDeploymentId: "deploy-core-01",
    deployedRevision: SOURCE_REVISION,
    deployedAt: new Date(NOW + 61_000).toISOString(),
    cacheTags: CONTENT_ACTIVATION_CACHE_TAGS.slice(0, -1),
    cacheInvalidatedAt: new Date(NOW + 62_000).toISOString(),
    baseUrl: "https://staging.vexle.net/",
    smokeCheckedAt: new Date(NOW + 63_000).toISOString(),
    smokeStatus: "passed",
    stagingOrigin: "https://staging.vexle.net/",
    now: NOW + 64_000,
  }), /cache invalidation evidence/i);
  const succeeded = succeedContentActivationPlan({
    plan: claimed,
    requestId: uuid(5),
    expectedRevision: 2,
    claimId: uuid(4),
    providerDeploymentId: "deploy-core-01",
    deployedRevision: SOURCE_REVISION,
    deployedAt: new Date(NOW + 61_000).toISOString(),
    cacheTags: [...CONTENT_ACTIVATION_CACHE_TAGS],
    cacheInvalidatedAt: new Date(NOW + 62_000).toISOString(),
    baseUrl: "https://staging.vexle.net/",
    smokeCheckedAt: new Date(NOW + 63_000).toISOString(),
    smokeStatus: "passed",
    stagingOrigin: "https://staging.vexle.net/",
    now: NOW + 64_000,
  });
  assert.equal(succeeded.state, "succeeded");
  assert.equal(succeeded.success?.cacheTags.length, 7);
  const browserProjection = projectContentActivationPlan(succeeded);
  assert.equal("signature" in browserProjection.provenance, false);
  assert.equal("claimId" in (browserProjection.claim ?? {}), false);
  assert.doesNotMatch(JSON.stringify(browserProjection), new RegExp(signed.signature.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
});

test("activation rejects tampering, actor conflict, stale scheduling, and invalid cancellation", () => {
  const pair = keys();
  const signed = envelope({ privateKey: pair.privateKey, environment: "staging", buildId: "build-guard-01" });
  assert.throws(() => createContentReleaseActivationPlan({
    planId: uuid(10),
    requestId: uuid(11),
    environment: "staging",
    activateAt: new Date(NOW + 1_000).toISOString(),
    operator: { actor: currentContentRelease.approvedBy!, roles: ["publisher"] },
    release: currentContentRelease,
    envelope: signed,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  }), /approver/i);
  assert.throws(() => createContentReleaseActivationPlan({
    planId: uuid(10),
    requestId: uuid(11),
    environment: "staging",
    activateAt: new Date(NOW - 1).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: signed,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  }), /allowed window/i);
  const tampered = { ...signed, payload: { ...signed.payload, buildId: "tampered-build" } };
  assert.throws(() => createContentReleaseActivationPlan({
    planId: uuid(10),
    requestId: uuid(11),
    environment: "staging",
    activateAt: new Date(NOW + 1_000).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: tampered,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  }), (error: unknown) => error instanceof ContentActivationError && error.code === "ACTIVATION_PROVENANCE_INVALID");
  const scheduled = createContentReleaseActivationPlan({
    planId: uuid(10),
    requestId: uuid(11),
    environment: "staging",
    activateAt: new Date(NOW + 1_000).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: signed,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  });
  assert.throws(() => cancelContentActivationPlan({
    plan: scheduled,
    requestId: uuid(12),
    expectedRevision: 99,
    reason: "Cancel this incorrect activation plan.",
    operator: { actor: "release-publisher", roles: ["publisher"] },
    now: NOW + 1,
  }), /changed/i);
  const cancelled = cancelContentActivationPlan({
    plan: scheduled,
    requestId: uuid(12),
    expectedRevision: 1,
    reason: "Cancel this incorrect activation plan.",
    operator: { actor: "release-publisher", roles: ["publisher"] },
    now: NOW + 1,
  });
  assert.equal(cancelled.state, "cancelled");
  assert.throws(() => claimContentActivationPlan({
    plan: cancelled,
    requestId: uuid(13),
    expectedRevision: 2,
    claimId: uuid(14),
    now: NOW + 1_000,
  }), /cannot be claimed/i);
});

test("production requires the same recent staging build and rollback creates a new plan", () => {
  const pair = keys();
  const stagingA = successfulPlan({
    ...pair,
    environment: "staging",
    buildId: "build-a",
    start: NOW,
    idBase: 100,
  });
  assert.throws(() => createContentReleaseActivationPlan({
    planId: uuid(110),
    requestId: uuid(111),
    environment: "production",
    activateAt: new Date(NOW + 10_000).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: envelope({ privateKey: pair.privateKey, environment: "production", buildId: "build-b" }),
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    stagingPlan: stagingA,
    now: NOW + 6_000,
  }), /matching recent staging deployment/i);
  const productionA = successfulPlan({
    ...pair,
    environment: "production",
    buildId: "build-a",
    start: NOW + 10_000,
    idBase: 120,
    stagingPlan: stagingA,
  });
  const stagingB = successfulPlan({
    ...pair,
    environment: "staging",
    buildId: "build-b",
    start: NOW + 20_000,
    idBase: 130,
  });
  const productionB = successfulPlan({
    ...pair,
    environment: "production",
    buildId: "build-b",
    start: NOW + 30_000,
    idBase: 140,
    stagingPlan: stagingB,
  });
  const rollback = createContentRollbackActivationPlan({
    planId: uuid(150),
    requestId: uuid(151),
    activateAt: new Date(NOW + 40_000).toISOString(),
    note: "Rollback after the newer production smoke regression.",
    operator: { actor: "release-publisher", roles: ["publisher"] },
    currentActivePlan: productionB,
    targetPlan: productionA,
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW + 36_000,
  });
  assert.equal(rollback.kind, "rollback");
  assert.equal(rollback.rollbackOfPlanId, productionB.id);
  assert.equal(rollback.targetPlanId, productionA.id);
  assert.deepEqual(rollback.target, productionA.target);
  assert.notEqual(rollback.id, productionA.id);
});

test("claims renew append-only, reclaim only after the renewed lease, and unsafe failures fail closed", () => {
  const pair = keys();
  const scheduled = createContentReleaseActivationPlan({
    planId: uuid(200),
    requestId: uuid(201),
    environment: "staging",
    activateAt: new Date(NOW).toISOString(),
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: envelope({ privateKey: pair.privateKey, environment: "staging", buildId: "build-reclaim" }),
    publicKey: pair.publicKey,
    expectedKeyId: KEY_ID,
    now: NOW,
  });
  const first = claimContentActivationPlan({ plan: scheduled, requestId: uuid(202), expectedRevision: 1, claimId: uuid(203), now: NOW });
  const renewed = renewContentActivationClaim({
    plan: first,
    requestId: uuid(204),
    expectedRevision: 2,
    claimId: uuid(203),
    now: NOW + 9 * 60_000,
  });
  assert.equal(renewed.events.at(-1)?.action, "lease_renewed");
  assert.equal(renewed.claim?.claimedAt, first.claim?.claimedAt);
  assert.equal(renewed.claim?.leaseExpiresAt, new Date(NOW + 19 * 60_000).toISOString());
  assert.throws(() => claimContentActivationPlan({
    plan: renewed,
    requestId: uuid(205),
    expectedRevision: 3,
    claimId: uuid(206),
    now: NOW + 10 * 60_000,
  }), /cannot be claimed/i);
  const reclaimed = claimContentActivationPlan({
    plan: renewed,
    requestId: uuid(205),
    expectedRevision: 3,
    claimId: uuid(206),
    now: NOW + 19 * 60_000,
  });
  assert.equal(reclaimed.events.at(-1)?.action, "reclaimed");
  assert.throws(() => failContentActivationPlan({
    plan: reclaimed,
    requestId: uuid(207),
    expectedRevision: 4,
    claimId: uuid(203),
    failureCode: "PROVIDER_FAILED",
    failureSummary: "Provider rejected the requested deployment.",
    now: NOW + 19 * 60_000 + 1,
  }), /claim is invalid/i);
  assert.throws(() => failContentActivationPlan({
    plan: reclaimed,
    requestId: uuid(207),
    expectedRevision: 4,
    claimId: uuid(206),
    failureCode: "bad-code",
    failureSummary: "Provider rejected the requested deployment.",
    now: NOW + 19 * 60_000 + 1,
  }), /failure code/i);
  const failed = failContentActivationPlan({
    plan: reclaimed,
    requestId: uuid(207),
    expectedRevision: 4,
    claimId: uuid(206),
    failureCode: "PROVIDER_FAILED",
    failureSummary: "Provider rejected the requested deployment.",
    now: NOW + 19 * 60_000 + 1,
  });
  assert.equal(failed.state, "failed");
});

test("Memory orchestration runs staging then production with idempotency and separate worker authority", async () => {
  const pair = keys();
  configureActivation(pair.publicKey);
  const token = await publisherSession();
  const stagingEnvelope = envelope({ privateKey: pair.privateKey, environment: "staging", buildId: "build-service" });
  const scheduleRequest = uuid(300);
  const scheduled = await scheduleContentActivation({
    sessionToken: token,
    kind: "release",
    environment: "staging",
    activateAt: new Date(NOW + 10_000).toISOString(),
    note: "Schedule the reviewed build for staging smoke checks.",
    envelope: stagingEnvelope,
    requestId: scheduleRequest,
    now: NOW,
  });
  const restored = await scheduleContentActivation({
    sessionToken: token,
    kind: "release",
    environment: "staging",
    activateAt: new Date(NOW + 10_000).toISOString(),
    note: "Schedule the reviewed build for staging smoke checks.",
    envelope: stagingEnvelope,
    requestId: scheduleRequest,
    now: NOW,
  });
  assert.equal(restored.plan.id, scheduled.plan.id);
  await assert.rejects(claimDueContentActivation({
    authorization: `Bearer ${"x".repeat(43)}`,
    environment: "staging",
    requestId: uuid(301),
    claimId: uuid(302),
    now: NOW + 10_000,
  }), /authentication is required/i);
  const claimedStaging = await claimDueContentActivation({
    authorization: `Bearer ${WORKER_SECRET}`,
    environment: "staging",
    requestId: uuid(301),
    claimId: uuid(302),
    now: NOW + 10_000,
  });
  assert.equal(claimedStaging.plan?.state, "claimed");
  assert.equal(claimedStaging.plan?.provenance.signature, stagingEnvelope.signature);
  const renewedStaging = await renewContentActivationClaimLease({
    authorization: `Bearer ${WORKER_SECRET}`,
    planId: claimedStaging.plan!.id,
    requestId: uuid(308),
    expectedRevision: 2,
    claimId: uuid(302),
    now: NOW + 11_000,
  });
  assert.equal(renewedStaging.plan.revision, 3);
  assert.equal(renewedStaging.plan.events.at(-1)?.action, "lease_renewed");
  const stagingSuccess = await acknowledgeContentActivation({
    authorization: `Bearer ${WORKER_SECRET}`,
    planId: claimedStaging.plan!.id,
    action: "succeed",
    requestId: uuid(303),
    expectedRevision: 3,
    claimId: uuid(302),
    providerDeploymentId: "staging-provider-build-service",
    deployedRevision: SOURCE_REVISION,
    deployedAt: new Date(NOW + 12_000).toISOString(),
    cacheTags: [...CONTENT_ACTIVATION_CACHE_TAGS],
    cacheInvalidatedAt: new Date(NOW + 13_000).toISOString(),
    baseUrl: "https://staging.vexle.net/",
    smokeCheckedAt: new Date(NOW + 14_000).toISOString(),
    smokeStatus: "passed",
    now: NOW + 15_000,
  });
  assert.equal(stagingSuccess.plan.state, "succeeded");

  const productionEnvelope = envelope({ privateKey: pair.privateKey, environment: "production", buildId: "build-service" });
  const production = await scheduleContentActivation({
    sessionToken: token,
    kind: "release",
    environment: "production",
    activateAt: new Date(NOW + 20_000).toISOString(),
    note: "Promote the staging-verified build to production.",
    envelope: productionEnvelope,
    requestId: uuid(304),
    now: NOW + 16_000,
  });
  const claimedProduction = await claimDueContentActivation({
    authorization: `Bearer ${WORKER_SECRET}`,
    environment: "production",
    requestId: uuid(305),
    claimId: uuid(306),
    now: NOW + 20_000,
  });
  assert.equal(claimedProduction.plan?.id, production.plan.id);
  await acknowledgeContentActivation({
    authorization: `Bearer ${WORKER_SECRET}`,
    planId: production.plan.id,
    action: "succeed",
    requestId: uuid(307),
    expectedRevision: 2,
    claimId: uuid(306),
    providerDeploymentId: "production-provider-build-service",
    deployedRevision: SOURCE_REVISION,
    deployedAt: new Date(NOW + 21_000).toISOString(),
    cacheTags: [...CONTENT_ACTIVATION_CACHE_TAGS],
    cacheInvalidatedAt: new Date(NOW + 22_000).toISOString(),
    baseUrl: "https://vexle.net/",
    smokeCheckedAt: new Date(NOW + 23_000).toISOString(),
    smokeStatus: "passed",
    now: NOW + 24_000,
  });
  const workbench = await loadContentActivationWorkbench(token, NOW + 25_000);
  assert.equal(workbench.authenticated, true);
  assert.equal(workbench.authenticated && workbench.activePlanId, production.plan.id);
  assert.equal(JSON.stringify(workbench).includes(stagingEnvelope.signature), false);
  assert.equal(JSON.stringify(workbench).includes(productionEnvelope.signature), false);
});

test("activation SQL, routes, environment contract, and Publisher UI remain private and operational-only", async () => {
  const [migration, component, service, workerClaim, workerRenew, workerAck, deploymentWorker, workerScript, envExample] = await Promise.all([
    readFile(join(root, "supabase/migrations/202607190016_content_activation_orchestration.sql"), "utf8"),
    readFile(join(root, "src/components/ContentOperatorWorkbench.tsx"), "utf8"),
    readFile(join(root, "src/server/content-activation-service.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/activations/worker/claim/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/activations/worker/[planId]/renew/route.ts"), "utf8"),
    readFile(join(root, "src/app/api/v1/ops/content/activations/worker/[planId]/ack/route.ts"), "utf8"),
    readFile(join(root, "src/server/content-deployment-worker.ts"), "utf8"),
    readFile(join(root, "scripts/run-content-deployment-worker.ts"), "utf8"),
    readFile(join(root, ".env.example"), "utf8"),
  ]);
  for (const table of ["plans", "events", "receipts", "state"]) {
    assert.match(migration, new RegExp(`content_activation_${table}`));
  }
  assert.match(migration, /content_activation_one_live_environment/);
  assert.match(migration, /for update skip locked/i);
  assert.match(migration, /lease_renewed/);
  assert.match(migration, /p_mode in \('renew', 'ack'\)/);
  assert.match(migration, /ACTIVATION_STAGING_REQUIRED/);
  assert.match(migration, /active_plan_id = p_plan_id/);
  assert.match(migration, /enable row level security/g);
  assert.match(migration, /revoke all on table public\.content_activation_plans from public, anon, authenticated/);
  assert.match(migration, /grant execute on function public\.content_activation_claim_v1[^;]+service_role/);
  assert.doesNotMatch(migration, /grant [^;]+ to (?:anon|authenticated)/i);
  assert.match(component, /Schedule signed deployment/);
  assert.match(component, /Schedule rollback/);
  assert.match(component, /Cancel schedule/);
  assert.match(component, /browser projection intentionally excludes the raw Ed25519 signature/i);
  assert.match(component, /min-h-11/);
  assert.match(service, /timingSafeEqual/);
  assert.match(workerClaim, /authorization/);
  assert.match(workerRenew, /authorization/);
  assert.match(workerAck, /authorization/);
  assert.match(workerClaim, /payload_too_large[^]*413/);
  assert.match(workerAck, /payload_too_large[^]*413/);
  assert.match(envExample, /VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET/);
  assert.match(envExample, /VEXLE_VERCEL_PROJECT_ID/);
  assert.match(deploymentWorker, /https:\/\/api\.vercel\.com/);
  assert.match(deploymentWorker, /invalidate-by-tags/);
  assert.match(deploymentWorker, /withGitRepoInfo/);
  assert.match(workerScript, /content-deployment-worker-v1|CONTENT_DEPLOYMENT_WORKER_RULES_VERSION/);
  for (const source of [service, workerClaim, workerRenew, workerAck, deploymentWorker, workerScript]) {
    assert.doesNotMatch(source, /@\/server\/(?:game|growth|ranking|gallery|share|party|account)-service/);
  }
});
