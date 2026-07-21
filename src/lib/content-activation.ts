import { createHash } from "node:crypto";

import { stableCanonicalJson } from "@/lib/flag-model";
import {
  verifyContentDeploymentProvenanceSignature,
  type ContentDeploymentEnvironment,
  type ContentDeploymentProvenanceEnvelope,
} from "@/lib/content-release-provenance";
import {
  validateContentReleaseRecord,
  type ContentReleaseRecord,
} from "@/lib/content-release-lock";
import {
  normalizeContentOperatorRoles,
  validateContentOperatorActor,
  type ContentOperatorProjection,
} from "@/lib/content-release-workflow";

export const CONTENT_ACTIVATION_PLAN_VERSION = "content-activation-plan-v1" as const;
export const CONTENT_ACTIVATION_RULES_VERSION = "content-activation-rules-v1" as const;
export const CONTENT_ACTIVATION_CACHE_TAGS = Object.freeze([
  "content-release",
  "daily",
  "events",
  "packs",
  "bounties",
  "flags",
  "grades",
] as const);
export const CONTENT_ACTIVATION_CLAIM_LEASE_MS = 10 * 60_000;
export const CONTENT_ACTIVATION_MAX_SCHEDULE_MS = 30 * 24 * 60 * 60_000;
export const CONTENT_ROLLBACK_MAX_SCHEDULE_MS = 24 * 60 * 60_000;
export const CONTENT_ACTIVATION_MAX_BUILD_AGE_MS = 30 * 24 * 60 * 60_000;
export const CONTENT_ACTIVATION_STAGING_MAX_AGE_MS = 7 * 24 * 60 * 60_000;

export type ContentActivationKind = "release" | "rollback";
export type ContentActivationState =
  | "scheduled"
  | "claimed"
  | "succeeded"
  | "failed"
  | "cancelled";
export type ContentActivationEventAction =
  | "scheduled"
  | "claimed"
  | "reclaimed"
  | "lease_renewed"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface ContentActivationTarget {
  readonly releaseId: string;
  readonly contentDigest: `sha256:${string}`;
  readonly snapshotSchemaVersion: string;
  readonly sourceRevision: string;
  readonly buildId: string;
  readonly keyId: string;
  readonly builtAt: string;
  readonly provenanceDigest: `sha256:${string}`;
}

export interface ContentActivationClaim {
  readonly claimId: string;
  readonly workerRequestId: string;
  readonly claimedAt: string;
  readonly leaseExpiresAt: string;
}

export interface ContentActivationSuccess {
  readonly providerDeploymentId: string;
  readonly deployedRevision: string;
  readonly deployedAt: string;
  readonly cacheTags: readonly string[];
  readonly cacheInvalidatedAt: string;
  readonly baseUrl: string;
  readonly smokeCheckedAt: string;
  readonly smokeStatus: "passed";
}

export interface ContentActivationFailure {
  readonly code: string;
  readonly summary: string;
  readonly failedAt: string;
}

export interface ContentActivationCancellation {
  readonly actor: string;
  readonly reason: string;
  readonly cancelledAt: string;
}

export interface ContentActivationEvent {
  readonly sequence: number;
  readonly requestId: string;
  readonly action: ContentActivationEventAction;
  readonly actor: string;
  readonly at: string;
  readonly fromState: ContentActivationState | null;
  readonly toState: ContentActivationState;
  readonly note: string | null;
  readonly claimId: string | null;
}

export interface ContentActivationPlanRecord {
  readonly schemaVersion: typeof CONTENT_ACTIVATION_PLAN_VERSION;
  readonly id: string;
  readonly kind: ContentActivationKind;
  readonly environment: ContentDeploymentEnvironment;
  readonly state: ContentActivationState;
  readonly revision: number;
  readonly target: ContentActivationTarget;
  readonly provenance: ContentDeploymentProvenanceEnvelope;
  readonly activateAt: string;
  readonly scheduledBy: string;
  readonly note: string | null;
  readonly rollbackOfPlanId: string | null;
  readonly targetPlanId: string | null;
  readonly claim: ContentActivationClaim | null;
  readonly success: ContentActivationSuccess | null;
  readonly failure: ContentActivationFailure | null;
  readonly cancellation: ContentActivationCancellation | null;
  readonly createdAt: string;
  readonly updatedAt: string;
  readonly events: readonly ContentActivationEvent[];
}

export class ContentActivationError extends TypeError {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentActivationError";
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const SOURCE_REVISION = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const BUILD_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/;
const KEY_ID = /^[a-z][a-z0-9._-]{2,39}$/;
const PROVIDER_DEPLOYMENT_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/;
const FAILURE_CODE = /^[A-Z][A-Z0-9_]{2,63}$/;

function fail(code: string, message: string): never {
  throw new ContentActivationError(code, message);
}

function canonicalTime(value: unknown, label: string) {
  if (typeof value !== "string") fail("ACTIVATION_TIME_INVALID", `${label} is invalid.`);
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed) || new Date(parsed).toISOString() !== value) {
    fail("ACTIVATION_TIME_INVALID", `${label} is invalid.`);
  }
  return { value, milliseconds: parsed };
}

function timeFromNow(now: number, label: string) {
  if (!Number.isSafeInteger(now) || now < 0) fail("ACTIVATION_TIME_INVALID", `${label} is invalid.`);
  return new Date(now).toISOString();
}

function uuid(value: unknown, label: string) {
  if (typeof value !== "string" || !UUID.test(value)) {
    fail("ACTIVATION_REQUEST_INVALID", `${label} is invalid.`);
  }
  return value.toLowerCase();
}

function normalizedText(value: unknown, label: string, minimum = 10, maximum = 500) {
  if (typeof value !== "string") fail("ACTIVATION_NOTE_INVALID", `${label} is required.`);
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length < minimum || normalized.length > maximum) {
    fail("ACTIVATION_NOTE_INVALID", `${label} must be ${minimum}–${maximum} characters.`);
  }
  return normalized;
}

function optionalNote(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  return normalizedText(value, "The activation note");
}

function publisher(input: ContentOperatorProjection) {
  const actor = validateContentOperatorActor(input.actor);
  const roles = normalizeContentOperatorRoles(input.roles);
  if (!roles.includes("publisher")) {
    fail("ACTIVATION_ROLE_REQUIRED", "Publisher access is required.");
  }
  return actor;
}

function frozen<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const nested of Object.values(value as Record<string, unknown>)) frozen(nested);
    Object.freeze(value);
  }
  return value;
}

function copyPlan(plan: ContentActivationPlanRecord): ContentActivationPlanRecord {
  return frozen(structuredClone(plan) as ContentActivationPlanRecord);
}

export function contentActivationProvenanceDigest(envelope: ContentDeploymentProvenanceEnvelope) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(envelope), "utf8").digest("hex")}` as const;
}

export function contentActivationMeaningDigest(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value), "utf8").digest("hex")}` as const;
}

function targetFromEnvelope(envelope: ContentDeploymentProvenanceEnvelope): ContentActivationTarget {
  return frozen({
    releaseId: envelope.payload.releaseId,
    contentDigest: envelope.payload.contentDigest,
    snapshotSchemaVersion: envelope.payload.snapshotSchemaVersion,
    sourceRevision: envelope.payload.sourceRevision,
    buildId: envelope.payload.buildId,
    keyId: envelope.payload.keyId,
    builtAt: envelope.payload.builtAt,
    provenanceDigest: contentActivationProvenanceDigest(envelope),
  });
}

function sameBuild(left: ContentActivationTarget, right: ContentActivationTarget) {
  return left.releaseId === right.releaseId &&
    left.contentDigest === right.contentDigest &&
    left.snapshotSchemaVersion === right.snapshotSchemaVersion &&
    left.sourceRevision === right.sourceRevision &&
    left.buildId === right.buildId &&
    left.keyId === right.keyId;
}

function validateSchedule(value: unknown, now: number, maximumMs: number) {
  const schedule = canonicalTime(value, "The activation time");
  if (schedule.milliseconds < now || schedule.milliseconds > now + maximumMs) {
    fail("ACTIVATION_SCHEDULE_INVALID", "The activation time is outside the allowed window.");
  }
  return schedule.value;
}

function validateRelease(release: ContentReleaseRecord) {
  try {
    validateContentReleaseRecord(release);
  } catch {
    fail("ACTIVATION_RELEASE_INVALID", "The repository release is invalid.");
  }
  if (release.state !== "published") {
    fail("ACTIVATION_RELEASE_INVALID", "Only a Published repository release can be scheduled.");
  }
  return release;
}

function validateSignedTarget(input: {
  envelope: unknown;
  publicKey: string;
  release: ContentReleaseRecord;
  environment: ContentDeploymentEnvironment;
  expectedKeyId: string;
  now: number;
}) {
  let envelope: ContentDeploymentProvenanceEnvelope;
  try {
    envelope = verifyContentDeploymentProvenanceSignature({
      envelope: input.envelope,
      publicKey: input.publicKey,
    });
  } catch {
    fail("ACTIVATION_PROVENANCE_INVALID", "The signed deployment provenance is invalid.");
  }
  if (!KEY_ID.test(input.expectedKeyId) || envelope.payload.keyId !== input.expectedKeyId) {
    fail("ACTIVATION_PROVENANCE_MISMATCH", "The deployment key identity does not match.");
  }
  if (
    envelope.payload.releaseId !== input.release.id ||
    envelope.payload.contentDigest !== input.release.digest ||
    envelope.payload.snapshotSchemaVersion !== input.release.snapshotSchemaVersion ||
    envelope.payload.environment !== input.environment
  ) {
    fail("ACTIVATION_PROVENANCE_MISMATCH", "The deployment provenance does not match the requested release.");
  }
  const builtAt = canonicalTime(envelope.payload.builtAt, "The build time").milliseconds;
  if (builtAt > input.now + 30_000 || builtAt < input.now - CONTENT_ACTIVATION_MAX_BUILD_AGE_MS) {
    fail("ACTIVATION_BUILD_EXPIRED", "The signed build is outside the allowed age window.");
  }
  return frozen(envelope);
}

function scheduledPlan(input: {
  planId: unknown;
  requestId: unknown;
  kind: ContentActivationKind;
  environment: ContentDeploymentEnvironment;
  target: ContentActivationTarget;
  provenance: ContentDeploymentProvenanceEnvelope;
  activateAt: string;
  actor: string;
  note: string | null;
  rollbackOfPlanId: string | null;
  targetPlanId: string | null;
  now: number;
}) {
  const id = uuid(input.planId, "The activation plan ID");
  const requestId = uuid(input.requestId, "The activation request ID");
  const at = timeFromNow(input.now, "The activation time");
  return copyPlan({
    schemaVersion: CONTENT_ACTIVATION_PLAN_VERSION,
    id,
    kind: input.kind,
    environment: input.environment,
    state: "scheduled",
    revision: 1,
    target: input.target,
    provenance: input.provenance,
    activateAt: input.activateAt,
    scheduledBy: input.actor,
    note: input.note,
    rollbackOfPlanId: input.rollbackOfPlanId,
    targetPlanId: input.targetPlanId,
    claim: null,
    success: null,
    failure: null,
    cancellation: null,
    createdAt: at,
    updatedAt: at,
    events: [{
      sequence: 1,
      requestId,
      action: "scheduled",
      actor: input.actor,
      at,
      fromState: null,
      toState: "scheduled",
      note: input.note,
      claimId: null,
    }],
  });
}

export function createContentReleaseActivationPlan(input: {
  planId: unknown;
  requestId: unknown;
  environment: ContentDeploymentEnvironment;
  activateAt: unknown;
  note?: unknown;
  operator: ContentOperatorProjection;
  release: ContentReleaseRecord;
  envelope: unknown;
  publicKey: string;
  expectedKeyId: string;
  stagingPlan?: ContentActivationPlanRecord | null;
  now: number;
}) {
  const release = validateRelease(input.release);
  if (input.environment !== "staging" && input.environment !== "production") {
    fail("ACTIVATION_ENVIRONMENT_INVALID", "The deployment environment is invalid.");
  }
  const actor = publisher(input.operator);
  if (release.approvedBy === actor) {
    fail("ACTIVATION_ACTOR_CONFLICT", "The release approver cannot schedule its deployment.");
  }
  const provenance = validateSignedTarget({
    envelope: input.envelope,
    publicKey: input.publicKey,
    release,
    environment: input.environment,
    expectedKeyId: input.expectedKeyId,
    now: input.now,
  });
  const target = targetFromEnvelope(provenance);
  if (input.environment === "production") {
    const staging = input.stagingPlan;
    if (
      !staging ||
      staging.environment !== "staging" ||
      staging.state !== "succeeded" ||
      !staging.success ||
      !sameBuild(staging.target, target) ||
      Date.parse(staging.success.smokeCheckedAt) < input.now - CONTENT_ACTIVATION_STAGING_MAX_AGE_MS ||
      Date.parse(staging.success.smokeCheckedAt) > input.now
    ) {
      fail("ACTIVATION_STAGING_REQUIRED", "A matching recent staging deployment must succeed first.");
    }
  }
  return scheduledPlan({
    planId: input.planId,
    requestId: input.requestId,
    kind: "release",
    environment: input.environment,
    target,
    provenance,
    activateAt: validateSchedule(input.activateAt, input.now, CONTENT_ACTIVATION_MAX_SCHEDULE_MS),
    actor,
    note: optionalNote(input.note),
    rollbackOfPlanId: null,
    targetPlanId: null,
    now: input.now,
  });
}

export function createContentRollbackActivationPlan(input: {
  planId: unknown;
  requestId: unknown;
  activateAt: unknown;
  note: unknown;
  operator: ContentOperatorProjection;
  currentActivePlan: ContentActivationPlanRecord;
  targetPlan: ContentActivationPlanRecord;
  publicKey: string;
  expectedKeyId: string;
  now: number;
}) {
  const actor = publisher(input.operator);
  const current = validateContentActivationPlanRecord(input.currentActivePlan);
  const target = validateContentActivationPlanRecord(input.targetPlan);
  if (
    current.id === target.id ||
    current.environment !== "production" ||
    target.environment !== "production" ||
    current.state !== "succeeded" ||
    target.state !== "succeeded" ||
    !current.success ||
    !target.success ||
    Date.parse(target.success.smokeCheckedAt) >= Date.parse(current.success.smokeCheckedAt)
  ) {
    fail("ACTIVATION_ROLLBACK_INVALID", "The rollback target is not an earlier successful production plan.");
  }
  let verified: ContentDeploymentProvenanceEnvelope;
  try {
    verified = verifyContentDeploymentProvenanceSignature({
      envelope: target.provenance,
      publicKey: input.publicKey,
    });
  } catch {
    fail("ACTIVATION_PROVENANCE_INVALID", "The rollback provenance signature is invalid.");
  }
  if (
    verified.payload.environment !== "production" ||
    verified.payload.keyId !== input.expectedKeyId ||
    verified.payload.releaseId !== target.target.releaseId ||
    verified.payload.contentDigest !== target.target.contentDigest ||
    verified.payload.snapshotSchemaVersion !== target.target.snapshotSchemaVersion ||
    verified.payload.sourceRevision !== target.target.sourceRevision ||
    verified.payload.buildId !== target.target.buildId ||
    verified.payload.builtAt !== target.target.builtAt
  ) {
    fail("ACTIVATION_PROVENANCE_MISMATCH", "The rollback provenance does not match its target plan.");
  }
  return scheduledPlan({
    planId: input.planId,
    requestId: input.requestId,
    kind: "rollback",
    environment: "production",
    target: target.target,
    provenance: verified,
    activateAt: validateSchedule(input.activateAt, input.now, CONTENT_ROLLBACK_MAX_SCHEDULE_MS),
    actor,
    note: normalizedText(input.note, "The rollback reason"),
    rollbackOfPlanId: current.id,
    targetPlanId: target.id,
    now: input.now,
  });
}

function revision(plan: ContentActivationPlanRecord, expectedRevision: number) {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision !== plan.revision) {
    fail("ACTIVATION_REVISION_CONFLICT", "The activation plan changed; refresh and try again.");
  }
}

function nextEvent(
  plan: ContentActivationPlanRecord,
  input: {
    requestId: unknown;
    action: ContentActivationEventAction;
    actor: string;
    at: string;
    fromState: ContentActivationState;
    toState: ContentActivationState;
    note?: string | null;
    claimId?: string | null;
  },
) {
  return {
    sequence: plan.events.length + 1,
    requestId: uuid(input.requestId, "The activation request ID"),
    action: input.action,
    actor: input.actor,
    at: input.at,
    fromState: input.fromState,
    toState: input.toState,
    note: input.note ?? null,
    claimId: input.claimId ?? null,
  } satisfies ContentActivationEvent;
}

export function cancelContentActivationPlan(input: {
  plan: ContentActivationPlanRecord;
  requestId: unknown;
  expectedRevision: number;
  reason: unknown;
  operator: ContentOperatorProjection;
  now: number;
}) {
  const plan = validateContentActivationPlanRecord(input.plan);
  revision(plan, input.expectedRevision);
  if (plan.state !== "scheduled") fail("ACTIVATION_TRANSITION_INVALID", "Only scheduled work can be cancelled.");
  const actor = publisher(input.operator);
  const at = timeFromNow(input.now, "The cancellation time");
  const reason = normalizedText(input.reason, "The cancellation reason");
  return copyPlan({
    ...plan,
    state: "cancelled",
    revision: plan.revision + 1,
    cancellation: { actor, reason, cancelledAt: at },
    updatedAt: at,
    events: [...plan.events, nextEvent(plan, {
      requestId: input.requestId,
      action: "cancelled",
      actor,
      at,
      fromState: "scheduled",
      toState: "cancelled",
      note: reason,
    })],
  });
}

export function claimContentActivationPlan(input: {
  plan: ContentActivationPlanRecord;
  requestId: unknown;
  expectedRevision: number;
  claimId: unknown;
  now: number;
}) {
  const plan = validateContentActivationPlanRecord(input.plan);
  revision(plan, input.expectedRevision);
  const reclaim = plan.state === "claimed" && plan.claim && input.now >= Date.parse(plan.claim.leaseExpiresAt);
  if (plan.state !== "scheduled" && !reclaim) {
    fail("ACTIVATION_TRANSITION_INVALID", "That activation plan cannot be claimed.");
  }
  if (input.now < Date.parse(plan.activateAt)) {
    fail("ACTIVATION_NOT_DUE", "The activation plan is not due yet.");
  }
  const claimId = uuid(input.claimId, "The deployment claim ID");
  const workerRequestId = uuid(input.requestId, "The worker request ID");
  const at = timeFromNow(input.now, "The claim time");
  const claim = frozen({
    claimId,
    workerRequestId,
    claimedAt: at,
    leaseExpiresAt: timeFromNow(input.now + CONTENT_ACTIVATION_CLAIM_LEASE_MS, "The claim lease"),
  });
  return copyPlan({
    ...plan,
    state: "claimed",
    revision: plan.revision + 1,
    claim,
    success: null,
    failure: null,
    cancellation: null,
    updatedAt: at,
    events: [...plan.events, nextEvent(plan, {
      requestId: workerRequestId,
      action: reclaim ? "reclaimed" : "claimed",
      actor: "deployment-worker",
      at,
      fromState: plan.state,
      toState: "claimed",
      claimId,
    })],
  });
}

function activeClaim(plan: ContentActivationPlanRecord, claimId: unknown, now: number) {
  if (plan.state !== "claimed" || !plan.claim || uuid(claimId, "The deployment claim ID") !== plan.claim.claimId) {
    fail("ACTIVATION_CLAIM_INVALID", "The deployment claim is invalid.");
  }
  if (now > Date.parse(plan.claim.leaseExpiresAt)) {
    fail("ACTIVATION_CLAIM_EXPIRED", "The deployment claim has expired.");
  }
  return plan.claim;
}

export function renewContentActivationClaim(input: {
  plan: ContentActivationPlanRecord;
  requestId: unknown;
  expectedRevision: number;
  claimId: unknown;
  now: number;
}) {
  const plan = validateContentActivationPlanRecord(input.plan);
  revision(plan, input.expectedRevision);
  const claim = activeClaim(plan, input.claimId, input.now);
  const at = timeFromNow(input.now, "The claim renewal time");
  const renewed = frozen({
    ...claim,
    leaseExpiresAt: timeFromNow(input.now + CONTENT_ACTIVATION_CLAIM_LEASE_MS, "The claim lease"),
  });
  return copyPlan({
    ...plan,
    revision: plan.revision + 1,
    claim: renewed,
    updatedAt: at,
    events: [...plan.events, nextEvent(plan, {
      requestId: input.requestId,
      action: "lease_renewed",
      actor: "deployment-worker",
      at,
      fromState: "claimed",
      toState: "claimed",
      claimId: claim.claimId,
    })],
  });
}

function expectedBaseUrl(value: unknown, environment: ContentDeploymentEnvironment, stagingOrigin: string) {
  if (typeof value !== "string") fail("ACTIVATION_EVIDENCE_INVALID", "The deployment origin is invalid.");
  const expected = environment === "production" ? "https://vexle.net/" : stagingOrigin;
  try {
    const parsed = new URL(value);
    const configured = new URL(expected);
    if (
      parsed.toString() !== value ||
      configured.toString() !== expected ||
      parsed.protocol !== "https:" ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash ||
      parsed.origin !== configured.origin
    ) {
      fail("ACTIVATION_EVIDENCE_INVALID", "The deployment origin is invalid.");
    }
  } catch (error) {
    if (error instanceof ContentActivationError) throw error;
    fail("ACTIVATION_EVIDENCE_INVALID", "The deployment origin is invalid.");
  }
  return value;
}

export function succeedContentActivationPlan(input: {
  plan: ContentActivationPlanRecord;
  requestId: unknown;
  expectedRevision: number;
  claimId: unknown;
  providerDeploymentId: unknown;
  deployedRevision: unknown;
  deployedAt: unknown;
  cacheTags: unknown;
  cacheInvalidatedAt: unknown;
  baseUrl: unknown;
  smokeCheckedAt: unknown;
  smokeStatus: unknown;
  stagingOrigin: string;
  now: number;
}) {
  const plan = validateContentActivationPlanRecord(input.plan);
  revision(plan, input.expectedRevision);
  const claim = activeClaim(plan, input.claimId, input.now);
  if (typeof input.providerDeploymentId !== "string" || !PROVIDER_DEPLOYMENT_ID.test(input.providerDeploymentId)) {
    fail("ACTIVATION_EVIDENCE_INVALID", "The provider deployment ID is invalid.");
  }
  if (input.deployedRevision !== plan.target.sourceRevision || !SOURCE_REVISION.test(plan.target.sourceRevision)) {
    fail("ACTIVATION_EVIDENCE_INVALID", "The deployed revision does not match the plan.");
  }
  const cacheTags = input.cacheTags;
  if (
    !Array.isArray(cacheTags) ||
    cacheTags.length !== CONTENT_ACTIVATION_CACHE_TAGS.length ||
    CONTENT_ACTIVATION_CACHE_TAGS.some((tag, index) => cacheTags[index] !== tag)
  ) {
    fail("ACTIVATION_EVIDENCE_INVALID", "The cache invalidation evidence is incomplete.");
  }
  const deployedAt = canonicalTime(input.deployedAt, "The deployment completion time");
  const cacheAt = canonicalTime(input.cacheInvalidatedAt, "The cache invalidation time");
  const smokeAt = canonicalTime(input.smokeCheckedAt, "The smoke check time");
  if (
    input.smokeStatus !== "passed" ||
    deployedAt.milliseconds < Date.parse(claim.claimedAt) ||
    cacheAt.milliseconds < deployedAt.milliseconds ||
    smokeAt.milliseconds < cacheAt.milliseconds ||
    smokeAt.milliseconds > input.now
  ) {
    fail("ACTIVATION_EVIDENCE_INVALID", "The deployment evidence is inconsistent.");
  }
  const at = timeFromNow(input.now, "The acknowledgement time");
  const success = frozen({
    providerDeploymentId: input.providerDeploymentId,
    deployedRevision: input.deployedRevision,
    deployedAt: deployedAt.value,
    cacheTags: Object.freeze([...CONTENT_ACTIVATION_CACHE_TAGS]),
    cacheInvalidatedAt: cacheAt.value,
    baseUrl: expectedBaseUrl(input.baseUrl, plan.environment, input.stagingOrigin),
    smokeCheckedAt: smokeAt.value,
    smokeStatus: "passed" as const,
  });
  return copyPlan({
    ...plan,
    state: "succeeded",
    revision: plan.revision + 1,
    success,
    failure: null,
    updatedAt: at,
    events: [...plan.events, nextEvent(plan, {
      requestId: input.requestId,
      action: "succeeded",
      actor: "deployment-worker",
      at,
      fromState: "claimed",
      toState: "succeeded",
      claimId: claim.claimId,
    })],
  });
}

export function failContentActivationPlan(input: {
  plan: ContentActivationPlanRecord;
  requestId: unknown;
  expectedRevision: number;
  claimId: unknown;
  failureCode: unknown;
  failureSummary: unknown;
  now: number;
}) {
  const plan = validateContentActivationPlanRecord(input.plan);
  revision(plan, input.expectedRevision);
  const claim = activeClaim(plan, input.claimId, input.now);
  if (typeof input.failureCode !== "string" || !FAILURE_CODE.test(input.failureCode)) {
    fail("ACTIVATION_FAILURE_INVALID", "The deployment failure code is invalid.");
  }
  const summary = normalizedText(input.failureSummary, "The deployment failure summary");
  const at = timeFromNow(input.now, "The failure time");
  return copyPlan({
    ...plan,
    state: "failed",
    revision: plan.revision + 1,
    success: null,
    failure: { code: input.failureCode, summary, failedAt: at },
    updatedAt: at,
    events: [...plan.events, nextEvent(plan, {
      requestId: input.requestId,
      action: "failed",
      actor: "deployment-worker",
      at,
      fromState: "claimed",
      toState: "failed",
      note: summary,
      claimId: claim.claimId,
    })],
  });
}

export function validateContentActivationPlanRecord(value: unknown): ContentActivationPlanRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("ACTIVATION_RECORD_INVALID", "The activation plan is invalid.");
  }
  const plan = value as ContentActivationPlanRecord;
  if (
    plan.schemaVersion !== CONTENT_ACTIVATION_PLAN_VERSION ||
    typeof plan.id !== "string" || !UUID.test(plan.id) ||
    !(["release", "rollback"] as const).includes(plan.kind) ||
    !(["staging", "production"] as const).includes(plan.environment as "staging" | "production") ||
    !(["scheduled", "claimed", "succeeded", "failed", "cancelled"] as const).includes(plan.state) ||
    !Number.isSafeInteger(plan.revision) || plan.revision < 1 ||
    !Array.isArray(plan.events) || plan.events.length !== plan.revision ||
    !plan.target || !plan.provenance ||
    !DIGEST.test(plan.target.contentDigest) || !DIGEST.test(plan.target.provenanceDigest) ||
    !SOURCE_REVISION.test(plan.target.sourceRevision) || !BUILD_ID.test(plan.target.buildId) || !KEY_ID.test(plan.target.keyId)
  ) {
    fail("ACTIVATION_RECORD_INVALID", "The activation plan is invalid.");
  }
  canonicalTime(plan.activateAt, "The activation time");
  canonicalTime(plan.createdAt, "The creation time");
  canonicalTime(plan.updatedAt, "The update time");
  validateContentOperatorActor(plan.scheduledBy);
  try {
    const digest = contentActivationProvenanceDigest(plan.provenance);
    if (
      digest !== plan.target.provenanceDigest ||
      plan.provenance.payload.releaseId !== plan.target.releaseId ||
      plan.provenance.payload.contentDigest !== plan.target.contentDigest ||
      plan.provenance.payload.snapshotSchemaVersion !== plan.target.snapshotSchemaVersion ||
      plan.provenance.payload.environment !== plan.environment ||
      plan.provenance.payload.sourceRevision !== plan.target.sourceRevision ||
      plan.provenance.payload.buildId !== plan.target.buildId ||
      plan.provenance.payload.keyId !== plan.target.keyId ||
      plan.provenance.payload.builtAt !== plan.target.builtAt
    ) {
      fail("ACTIVATION_RECORD_INVALID", "The activation provenance is inconsistent.");
    }
  } catch (error) {
    if (error instanceof ContentActivationError) throw error;
    fail("ACTIVATION_RECORD_INVALID", "The activation provenance is invalid.");
  }
  if (
    plan.kind === "release" && (plan.rollbackOfPlanId !== null || plan.targetPlanId !== null) ||
    plan.kind === "rollback" && (
      typeof plan.rollbackOfPlanId !== "string" || !UUID.test(plan.rollbackOfPlanId) ||
      typeof plan.targetPlanId !== "string" || !UUID.test(plan.targetPlanId) ||
      plan.rollbackOfPlanId === plan.targetPlanId ||
      plan.environment !== "production"
    )
  ) {
    fail("ACTIVATION_RECORD_INVALID", "The activation rollback reference is invalid.");
  }
  let state: ContentActivationState | null = null;
  for (let index = 0; index < plan.events.length; index += 1) {
    const event = plan.events[index];
    canonicalTime(event.at, "The event time");
    uuid(event.requestId, "The event request ID");
    validateContentOperatorActor(event.actor);
    if (event.sequence !== index + 1 || event.fromState !== state) {
      fail("ACTIVATION_RECORD_INVALID", "The activation audit sequence is invalid.");
    }
    const allowed = event.action === "scheduled" && state === null && event.toState === "scheduled" ||
      event.action === "claimed" && state === "scheduled" && event.toState === "claimed" ||
      event.action === "reclaimed" && state === "claimed" && event.toState === "claimed" ||
      event.action === "lease_renewed" && state === "claimed" && event.toState === "claimed" ||
      event.action === "succeeded" && state === "claimed" && event.toState === "succeeded" ||
      event.action === "failed" && state === "claimed" && event.toState === "failed" ||
      event.action === "cancelled" && state === "scheduled" && event.toState === "cancelled";
    if (!allowed) fail("ACTIVATION_RECORD_INVALID", "The activation audit transition is invalid.");
    state = event.toState;
  }
  if (state !== plan.state || plan.events[0]?.at !== plan.createdAt || plan.events.at(-1)?.at !== plan.updatedAt) {
    fail("ACTIVATION_RECORD_INVALID", "The activation lifecycle is inconsistent.");
  }
  if (
    plan.state === "scheduled" && (plan.claim || plan.success || plan.failure || plan.cancellation) ||
    plan.state === "claimed" && (!plan.claim || plan.success || plan.failure || plan.cancellation) ||
    plan.state === "succeeded" && (!plan.claim || !plan.success || plan.failure || plan.cancellation) ||
    plan.state === "failed" && (!plan.claim || plan.success || !plan.failure || plan.cancellation) ||
    plan.state === "cancelled" && (plan.claim || plan.success || plan.failure || !plan.cancellation)
  ) {
    fail("ACTIVATION_RECORD_INVALID", "The activation evidence does not match its state.");
  }
  return copyPlan(plan);
}
