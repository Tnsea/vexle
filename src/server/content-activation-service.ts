import { createHash, randomUUID, timingSafeEqual } from "node:crypto";

import {
  CONTENT_ACTIVATION_RULES_VERSION,
  contentActivationMeaningDigest,
  createContentReleaseActivationPlan,
  createContentRollbackActivationPlan,
  type ContentActivationPlanRecord,
} from "@/lib/content-activation";
import {
  assertValidContentDeploymentProvenance,
} from "@/lib/content-release-provenance";
import { currentContentRelease } from "@/lib/content-release-lock";
import {
  contentOperatorSessionDigest,
} from "@/server/content-operator-auth";
import {
  ContentActivationStoreError,
  getContentActivationStore,
} from "@/server/content-activation-store";
import { ContentActivationError } from "@/lib/content-activation";

export const CONTENT_ACTIVATION_WORKBENCH_VERSION = "content-activation-workbench-v1" as const;

export interface ContentActivationConfiguration {
  readonly enabled: boolean;
  readonly stagingEnabled: boolean;
  readonly productionEnabled: boolean;
  readonly rollbackEnabled: boolean;
  readonly workerEnabled: boolean;
  readonly publicKey: string | null;
  readonly keyId: string | null;
  readonly stagingOrigin: string | null;
  readonly workerSecret: string | null;
}

export class ContentActivationServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentActivationServiceError";
  }
}

const KEY_ID = /^[a-z][a-z0-9._-]{2,39}$/;
const BASE64URL = /^[A-Za-z0-9_-]+$/;

function httpsOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      !url.username && !url.password &&
      url.pathname === "/" && !url.search && !url.hash &&
      url.toString() === value
      ? value
      : null;
  } catch {
    return null;
  }
}

export function contentActivationConfiguration(): ContentActivationConfiguration {
  const publicKey = process.env.VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY;
  const keyId = process.env.VEXLE_CONTENT_PROVENANCE_KEY_ID;
  const workerSecret = process.env.VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET;
  const stagingOrigin = httpsOrigin(process.env.VEXLE_CONTENT_STAGING_ORIGIN);
  const validPublicKey = publicKey && BASE64URL.test(publicKey) ? publicKey : null;
  const validKeyId = keyId && KEY_ID.test(keyId) ? keyId : null;
  const validWorkerSecret = workerSecret && BASE64URL.test(workerSecret) && workerSecret.length >= 43 && workerSecret.length <= 200
    ? workerSecret
    : null;
  const enabled = process.env.VEXLE_CONTENT_ACTIVATION_ENABLED === "1" && Boolean(validPublicKey && validKeyId);
  return Object.freeze({
    enabled,
    stagingEnabled: enabled && process.env.VEXLE_CONTENT_STAGING_ACTIVATION_ENABLED === "1" && Boolean(stagingOrigin),
    productionEnabled: enabled && process.env.VEXLE_CONTENT_PRODUCTION_ACTIVATION_ENABLED === "1",
    rollbackEnabled: enabled && process.env.VEXLE_CONTENT_ROLLBACK_ENABLED === "1",
    workerEnabled: enabled && Boolean(validWorkerSecret),
    publicKey: validPublicKey,
    keyId: validKeyId,
    stagingOrigin,
    workerSecret: validWorkerSecret,
  });
}

function availability(configuration: ContentActivationConfiguration) {
  return Object.freeze({
    enabled: configuration.enabled,
    staging: configuration.stagingEnabled,
    production: configuration.productionEnabled,
    rollback: configuration.rollbackEnabled,
    worker: configuration.workerEnabled,
  });
}

function mapServiceError(error: unknown): never {
  if (error instanceof ContentActivationServiceError) throw error;
  if (error instanceof ContentActivationStoreError) {
    throw new ContentActivationServiceError(error.status, error.code, error.message);
  }
  if (error instanceof ContentActivationError) {
    const status = error.code.includes("ROLE") || error.code.includes("ACTOR_CONFLICT") ? 403
      : error.code.includes("NOT_FOUND") ? 404
        : error.code.includes("CONFLICT") || error.code.includes("EXISTS") || error.code.includes("STAGING_REQUIRED") ? 409
          : 400;
    throw new ContentActivationServiceError(status, error.code, error.message);
  }
  throw new ContentActivationServiceError(
    500,
    "CONTENT_ACTIVATION_INTERNAL_ERROR",
    "The activation operation could not be completed.",
  );
}

function sessionDigest(token: string | null) {
  if (!token) return null;
  try {
    return contentOperatorSessionDigest(token);
  } catch {
    return null;
  }
}

function requiredSessionDigest(token: string | null) {
  const digest = sessionDigest(token);
  if (!digest) {
    throw new ContentActivationServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
  }
  return digest;
}

export function projectContentActivationPlan(plan: ContentActivationPlanRecord) {
  return Object.freeze({
    id: plan.id,
    kind: plan.kind,
    environment: plan.environment,
    state: plan.state,
    revision: plan.revision,
    target: Object.freeze({ ...plan.target }),
    provenance: Object.freeze({
      algorithm: plan.provenance.algorithm,
      payload: Object.freeze({ ...plan.provenance.payload }),
      digest: plan.target.provenanceDigest,
    }),
    activateAt: plan.activateAt,
    scheduledBy: plan.scheduledBy,
    note: plan.note,
    rollbackOfPlanId: plan.rollbackOfPlanId,
    targetPlanId: plan.targetPlanId,
    claim: plan.claim ? Object.freeze({
      claimedAt: plan.claim.claimedAt,
      leaseExpiresAt: plan.claim.leaseExpiresAt,
    }) : null,
    success: plan.success ? Object.freeze({ ...plan.success, cacheTags: Object.freeze([...plan.success.cacheTags]) }) : null,
    failure: plan.failure ? Object.freeze({ ...plan.failure }) : null,
    cancellation: plan.cancellation ? Object.freeze({ ...plan.cancellation }) : null,
    createdAt: plan.createdAt,
    updatedAt: plan.updatedAt,
    events: Object.freeze(plan.events.map((event) => Object.freeze({
      sequence: event.sequence,
      action: event.action,
      actor: event.actor,
      at: event.at,
      fromState: event.fromState,
      toState: event.toState,
      note: event.note,
    }))),
  });
}

function baseProjection(configuration: ContentActivationConfiguration) {
  return Object.freeze({
    schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION,
    rulesVersion: CONTENT_ACTIVATION_RULES_VERSION,
    availability: availability(configuration),
    currentRelease: Object.freeze({
      id: currentContentRelease.id,
      digest: currentContentRelease.digest,
      snapshotSchemaVersion: currentContentRelease.snapshotSchemaVersion,
    }),
  });
}

export async function loadContentActivationWorkbench(
  sessionToken: string | null,
  now = Date.now(),
) {
  const configuration = contentActivationConfiguration();
  const base = baseProjection(configuration);
  const digest = sessionDigest(sessionToken);
  if (!digest) return Object.freeze({ ...base, authenticated: false as const });
  try {
    const context = await getContentActivationStore().loadPlans({ sessionDigest: digest, now });
    if (!context) return Object.freeze({ ...base, authenticated: false as const });
    return Object.freeze({
      ...base,
      authenticated: true as const,
      operator: Object.freeze({ actor: context.operator.actor, roles: Object.freeze([...context.operator.roles]) }),
      activePlanId: context.activePlanId,
      plans: Object.freeze(context.plans.map(projectContentActivationPlan)),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

function requiredConfiguration(
  configuration: ContentActivationConfiguration,
  environment: "staging" | "production",
) {
  if (!configuration.enabled || !configuration.publicKey || !configuration.keyId) {
    throw new ContentActivationServiceError(503, "CONTENT_ACTIVATION_UNAVAILABLE", "Content activation is not configured.");
  }
  if (environment === "staging" && !configuration.stagingEnabled) {
    throw new ContentActivationServiceError(503, "CONTENT_STAGING_UNAVAILABLE", "Staging activation is not enabled.");
  }
  if (environment === "production" && !configuration.productionEnabled) {
    throw new ContentActivationServiceError(503, "CONTENT_PRODUCTION_UNAVAILABLE", "Production activation is not enabled.");
  }
  return { publicKey: configuration.publicKey, keyId: configuration.keyId };
}

function planMeaning(plan: ContentActivationPlanRecord) {
  return contentActivationMeaningDigest({
    mode: "create",
    kind: plan.kind,
    environment: plan.environment,
    target: plan.target,
    activateAt: plan.activateAt,
    scheduledBy: plan.scheduledBy,
    note: plan.note,
    rollbackOfPlanId: plan.rollbackOfPlanId,
    targetPlanId: plan.targetPlanId,
  });
}

function matchingStagingPlan(
  plans: readonly ContentActivationPlanRecord[],
  envelopeValue: unknown,
) {
  try {
    assertValidContentDeploymentProvenance(envelopeValue);
  } catch {
    return null;
  }
  const payload = envelopeValue.payload;
  return plans.find((candidate) =>
    candidate.environment === "staging" &&
    candidate.state === "succeeded" &&
    candidate.target.releaseId === payload.releaseId &&
    candidate.target.contentDigest === payload.contentDigest &&
    candidate.target.snapshotSchemaVersion === payload.snapshotSchemaVersion &&
    candidate.target.sourceRevision === payload.sourceRevision &&
    candidate.target.buildId === payload.buildId &&
    candidate.target.keyId === payload.keyId
  ) ?? null;
}

export async function scheduleContentActivation(input: {
  sessionToken: string | null;
  kind: "release" | "rollback";
  environment?: "staging" | "production";
  activateAt: unknown;
  note?: unknown;
  envelope?: unknown;
  targetPlanId?: unknown;
  requestId: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  const configuration = contentActivationConfiguration();
  const digest = requiredSessionDigest(input.sessionToken);
  try {
    const context = await getContentActivationStore().loadPlans({ sessionDigest: digest, now });
    if (!context) throw new ContentActivationServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    let plan: ContentActivationPlanRecord;
    if (input.kind === "release") {
      const environment = input.environment;
      if (environment !== "staging" && environment !== "production") {
        throw new ContentActivationServiceError(400, "ACTIVATION_ENVIRONMENT_INVALID", "The deployment environment is invalid.");
      }
      const trusted = requiredConfiguration(configuration, environment);
      const stagingPlan = environment === "production"
        ? matchingStagingPlan(context.plans, input.envelope)
        : null;
      plan = createContentReleaseActivationPlan({
        planId: randomUUID(),
        requestId: input.requestId,
        environment,
        activateAt: input.activateAt,
        note: input.note,
        operator: context.operator,
        release: currentContentRelease,
        envelope: input.envelope,
        publicKey: trusted.publicKey,
        expectedKeyId: trusted.keyId,
        stagingPlan,
        now,
      });
    } else if (input.kind === "rollback") {
      if (!configuration.rollbackEnabled || !configuration.publicKey || !configuration.keyId) {
        throw new ContentActivationServiceError(503, "CONTENT_ROLLBACK_UNAVAILABLE", "Production rollback is not enabled.");
      }
      if (typeof input.targetPlanId !== "string") {
        throw new ContentActivationServiceError(400, "ACTIVATION_ROLLBACK_INVALID", "A rollback target is required.");
      }
      const current = context.activePlanId
        ? context.plans.find((candidate) => candidate.id === context.activePlanId)
        : null;
      const target = context.plans.find((candidate) => candidate.id === input.targetPlanId);
      if (!current || !target) {
        throw new ContentActivationServiceError(409, "ACTIVATION_ROLLBACK_CONFLICT", "The rollback target is unavailable.");
      }
      plan = createContentRollbackActivationPlan({
        planId: randomUUID(),
        requestId: input.requestId,
        activateAt: input.activateAt,
        note: input.note,
        operator: context.operator,
        currentActivePlan: current,
        targetPlan: target,
        publicKey: configuration.publicKey,
        expectedKeyId: configuration.keyId,
        now,
      });
    } else {
      throw new ContentActivationServiceError(400, "ACTIVATION_KIND_INVALID", "The activation kind is invalid.");
    }
    const saved = await getContentActivationStore().createPlan({
      sessionDigest: digest,
      requestId: plan.events[0]!.requestId,
      meaningDigest: planMeaning(plan),
      plan,
      now,
    });
    return Object.freeze({ schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION, plan: projectContentActivationPlan(saved) });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function cancelScheduledContentActivation(input: {
  sessionToken: string | null;
  planId: string;
  requestId: string;
  expectedRevision: number;
  reason: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const meaning = contentActivationMeaningDigest({
      mode: "cancel",
      planId: input.planId,
      expectedRevision: input.expectedRevision,
      reason: input.reason,
    });
    const plan = await getContentActivationStore().cancelPlan({
      sessionDigest: requiredSessionDigest(input.sessionToken),
      planId: input.planId,
      requestId: input.requestId,
      meaningDigest: meaning,
      expectedRevision: input.expectedRevision,
      reason: input.reason,
      now,
    });
    return Object.freeze({ schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION, plan: projectContentActivationPlan(plan) });
  } catch (error) {
    mapServiceError(error);
  }
}

function workerAuthorized(authorization: string | null, configuration: ContentActivationConfiguration) {
  if (!configuration.workerEnabled || !configuration.workerSecret || !authorization?.startsWith("Bearer ")) return false;
  const supplied = authorization.slice("Bearer ".length);
  if (!BASE64URL.test(supplied) || supplied.length < 43 || supplied.length > 200) return false;
  const expectedDigest = createHash("sha256").update(configuration.workerSecret, "utf8").digest();
  const suppliedDigest = createHash("sha256").update(supplied, "utf8").digest();
  return timingSafeEqual(expectedDigest, suppliedDigest);
}

function requiredWorker(authorization: string | null) {
  const configuration = contentActivationConfiguration();
  if (!workerAuthorized(authorization, configuration)) {
    throw new ContentActivationServiceError(401, "CONTENT_ACTIVATION_WORKER_AUTH_REQUIRED", "Deployment worker authentication is required.");
  }
  return configuration;
}

export async function claimDueContentActivation(input: {
  authorization: string | null;
  environment: "staging" | "production";
  requestId: string;
  claimId: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const configuration = requiredWorker(input.authorization);
    requiredConfiguration(configuration, input.environment);
    const plan = await getContentActivationStore().claimDuePlan({
      environment: input.environment,
      requestId: input.requestId,
      claimId: input.claimId,
      now,
    });
    return Object.freeze({
      schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION,
      plan: plan ? Object.freeze(structuredClone(plan)) : null,
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function renewContentActivationClaimLease(input: {
  authorization: string | null;
  planId: string;
  requestId: string;
  expectedRevision: number;
  claimId: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    requiredWorker(input.authorization);
    const meaningDigest = contentActivationMeaningDigest({
      mode: "renew",
      planId: input.planId,
      expectedRevision: input.expectedRevision,
      claimId: input.claimId,
    });
    const plan = await getContentActivationStore().renewPlan({
      planId: input.planId,
      requestId: input.requestId,
      meaningDigest,
      expectedRevision: input.expectedRevision,
      claimId: input.claimId,
      now,
    });
    return Object.freeze({ schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION, plan });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function acknowledgeContentActivation(input: {
  authorization: string | null;
  planId: string;
  action: "succeed" | "fail";
  requestId: string;
  expectedRevision: number;
  claimId: string;
  providerDeploymentId?: unknown;
  deployedRevision?: unknown;
  deployedAt?: unknown;
  cacheTags?: unknown;
  cacheInvalidatedAt?: unknown;
  baseUrl?: unknown;
  smokeCheckedAt?: unknown;
  smokeStatus?: unknown;
  failureCode?: unknown;
  failureSummary?: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const configuration = requiredWorker(input.authorization);
    const meaning = contentActivationMeaningDigest({
      mode: "ack",
      planId: input.planId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      claimId: input.claimId,
      providerDeploymentId: input.providerDeploymentId ?? null,
      deployedRevision: input.deployedRevision ?? null,
      deployedAt: input.deployedAt ?? null,
      cacheTags: input.cacheTags ?? null,
      cacheInvalidatedAt: input.cacheInvalidatedAt ?? null,
      baseUrl: input.baseUrl ?? null,
      smokeCheckedAt: input.smokeCheckedAt ?? null,
      smokeStatus: input.smokeStatus ?? null,
      failureCode: input.failureCode ?? null,
      failureSummary: input.failureSummary ?? null,
    });
    const plan = await getContentActivationStore().acknowledgePlan({
      ...input,
      meaningDigest: meaning,
      stagingOrigin: configuration.stagingOrigin ?? "https://staging.invalid/",
      now,
    });
    return Object.freeze({ schemaVersion: CONTENT_ACTIVATION_WORKBENCH_VERSION, plan: projectContentActivationPlan(plan) });
  } catch (error) {
    mapServiceError(error);
  }
}
