import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  cancelContentActivationPlan,
  claimContentActivationPlan,
  contentActivationMeaningDigest,
  failContentActivationPlan,
  renewContentActivationClaim,
  succeedContentActivationPlan,
  validateContentActivationPlanRecord,
  type ContentActivationPlanRecord,
} from "@/lib/content-activation";
import {
  normalizeContentOperatorRoles,
  validateContentOperatorActor,
  validateContentWorkflowRequestId,
} from "@/lib/content-release-workflow";
import {
  getContentOperatorStore,
  type ContentOperatorRecord,
} from "@/server/content-operator-store";
import {
  isContentOperatorProvider,
  isContentOperatorSessionDigest,
  isContentOperatorSubjectHash,
} from "@/server/content-operator-auth";

const PLAN_LIMIT = 50;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

export interface ContentActivationWorkbenchRecord {
  readonly operator: ContentOperatorRecord;
  readonly plans: readonly ContentActivationPlanRecord[];
  readonly activePlanId: string | null;
}

export interface ContentActivationStore {
  loadPlans(input: { sessionDigest: string; now: number }): Promise<ContentActivationWorkbenchRecord | null>;
  createPlan(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    plan: ContentActivationPlanRecord;
    now: number;
  }): Promise<ContentActivationPlanRecord>;
  cancelPlan(input: {
    sessionDigest: string;
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    reason: unknown;
    now: number;
  }): Promise<ContentActivationPlanRecord>;
  claimDuePlan(input: {
    environment: "staging" | "production";
    requestId: string;
    claimId: string;
    now: number;
  }): Promise<ContentActivationPlanRecord | null>;
  renewPlan(input: {
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    claimId: string;
    now: number;
  }): Promise<ContentActivationPlanRecord>;
  acknowledgePlan(input: {
    planId: string;
    action: "succeed" | "fail";
    requestId: string;
    meaningDigest: string;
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
    stagingOrigin: string;
    now: number;
  }): Promise<ContentActivationPlanRecord>;
}

export class ContentActivationStoreError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentActivationStoreError";
  }
}

function fail(status: number, code: string, message: string): never {
  throw new ContentActivationStoreError(status, code, message);
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) fail(400, "ACTIVATION_TIME_INVALID", "The activation time is invalid.");
  return new Date(now).toISOString();
}

function assertMeaningDigest(value: string) {
  if (!DIGEST.test(value)) fail(400, "ACTIVATION_REQUEST_INVALID", "The activation request is invalid.");
}

function copyPlan(plan: ContentActivationPlanRecord) {
  return validateContentActivationPlanRecord(structuredClone(plan));
}

async function authenticatedOperator(sessionDigest: string, now: number) {
  canonicalTime(now);
  if (!isContentOperatorSessionDigest(sessionDigest)) return null;
  return (await getContentOperatorStore().resolveSession({ sessionDigest, now }))?.operator ?? null;
}

interface ReceiptRecord {
  readonly meaningDigest: string;
  readonly plan: ContentActivationPlanRecord;
}

function receiptResult(
  receipts: Map<string, ReceiptRecord>,
  requestId: string,
  meaningDigest: string,
) {
  const receipt = receipts.get(requestId);
  if (!receipt) return null;
  if (receipt.meaningDigest !== meaningDigest) {
    fail(409, "ACTIVATION_REQUEST_CONFLICT", "That request ID was already used for another operation.");
  }
  return copyPlan(receipt.plan);
}

export class MemoryContentActivationStore implements ContentActivationStore {
  private readonly plans = new Map<string, ContentActivationPlanRecord>();
  private readonly receipts = new Map<string, ReceiptRecord>();
  private activePlanId: string | null = null;

  async loadPlans(input: { sessionDigest: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) return null;
    const plans = [...this.plans.values()]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.id.localeCompare(left.id))
      .slice(0, PLAN_LIMIT)
      .map(copyPlan);
    return Object.freeze({ operator, plans: Object.freeze(plans), activePlanId: this.activePlanId });
  }

  async createPlan(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    plan: ContentActivationPlanRecord;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const plan = validateContentActivationPlanRecord(input.plan);
    if (!operator.roles.includes("publisher") || plan.scheduledBy !== operator.actor) {
      fail(403, "ACTIVATION_ROLE_REQUIRED", "Publisher access is required.");
    }
    if (this.plans.has(plan.id)) fail(409, "ACTIVATION_PLAN_EXISTS", "That activation plan already exists.");
    if ([...this.plans.values()].some((saved) =>
      saved.environment === plan.environment && (saved.state === "scheduled" || saved.state === "claimed"))) {
      fail(409, "ACTIVATION_LIVE_PLAN_EXISTS", "That environment already has live activation work.");
    }
    if (plan.kind === "rollback") {
      const current = this.activePlanId ? this.plans.get(this.activePlanId) : null;
      const target = plan.targetPlanId ? this.plans.get(plan.targetPlanId) : null;
      if (!current || !target || current.id !== plan.rollbackOfPlanId || current.state !== "succeeded" || target.state !== "succeeded") {
        fail(409, "ACTIVATION_ROLLBACK_CONFLICT", "The active deployment changed before rollback scheduling.");
      }
    }
    this.plans.set(plan.id, copyPlan(plan));
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, plan: copyPlan(plan) });
    return copyPlan(plan);
  }

  async cancelPlan(input: {
    sessionDigest: string;
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    reason: unknown;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const saved = this.plans.get(input.planId);
    if (!saved) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const next = cancelContentActivationPlan({
      plan: saved,
      requestId,
      expectedRevision: input.expectedRevision,
      reason: input.reason,
      operator,
      now: input.now,
    });
    if (this.plans.get(input.planId)?.revision !== saved.revision) {
      fail(409, "ACTIVATION_REVISION_CONFLICT", "The activation plan changed; refresh and try again.");
    }
    this.plans.set(saved.id, copyPlan(next));
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, plan: copyPlan(next) });
    return copyPlan(next);
  }

  async claimDuePlan(input: {
    environment: "staging" | "production";
    requestId: string;
    claimId: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const claimId = validateContentWorkflowRequestId(input.claimId);
    const meaning = contentActivationMeaningDigest({ mode: "claim", environment: input.environment, claimId });
    const restored = receiptResult(this.receipts, requestId, meaning);
    if (restored) return restored;
    const plan = [...this.plans.values()]
      .filter((candidate) => candidate.environment === input.environment && (
        candidate.state === "scheduled" && Date.parse(candidate.activateAt) <= input.now ||
        candidate.state === "claimed" && candidate.claim && Date.parse(candidate.claim.leaseExpiresAt) <= input.now
      ))
      .sort((left, right) => left.activateAt.localeCompare(right.activateAt) || left.id.localeCompare(right.id))[0];
    if (!plan) return null;
    const next = claimContentActivationPlan({
      plan,
      requestId,
      expectedRevision: plan.revision,
      claimId,
      now: input.now,
    });
    this.plans.set(plan.id, copyPlan(next));
    this.receipts.set(requestId, { meaningDigest: meaning, plan: copyPlan(next) });
    return copyPlan(next);
  }

  async acknowledgePlan(input: {
    planId: string;
    action: "succeed" | "fail";
    requestId: string;
    meaningDigest: string;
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
    stagingOrigin: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const saved = this.plans.get(input.planId);
    if (!saved) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const next = input.action === "succeed"
      ? succeedContentActivationPlan({
        plan: saved,
        requestId,
        expectedRevision: input.expectedRevision,
        claimId: input.claimId,
        providerDeploymentId: input.providerDeploymentId,
        deployedRevision: input.deployedRevision,
        deployedAt: input.deployedAt,
        cacheTags: input.cacheTags,
        cacheInvalidatedAt: input.cacheInvalidatedAt,
        baseUrl: input.baseUrl,
        smokeCheckedAt: input.smokeCheckedAt,
        smokeStatus: input.smokeStatus,
        stagingOrigin: input.stagingOrigin,
        now: input.now,
      })
      : failContentActivationPlan({
        plan: saved,
        requestId,
        expectedRevision: input.expectedRevision,
        claimId: input.claimId,
        failureCode: input.failureCode,
        failureSummary: input.failureSummary,
        now: input.now,
      });
    if (this.plans.get(input.planId)?.revision !== saved.revision) {
      fail(409, "ACTIVATION_REVISION_CONFLICT", "The activation plan changed; refresh and try again.");
    }
    this.plans.set(saved.id, copyPlan(next));
    if (next.state === "succeeded" && next.environment === "production") this.activePlanId = next.id;
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, plan: copyPlan(next) });
    return copyPlan(next);
  }

  async renewPlan(input: {
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    claimId: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const saved = this.plans.get(input.planId);
    if (!saved) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const next = renewContentActivationClaim({
      plan: saved,
      requestId,
      expectedRevision: input.expectedRevision,
      claimId: input.claimId,
      now: input.now,
    });
    if (this.plans.get(input.planId)?.revision !== saved.revision) {
      fail(409, "ACTIVATION_REVISION_CONFLICT", "The activation plan changed; refresh and try again.");
    }
    this.plans.set(saved.id, copyPlan(next));
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, plan: copyPlan(next) });
    return copyPlan(next);
  }
}

function requiredSupabaseConfiguration() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail(503, "CONTENT_ACTIVATION_STORE_UNAVAILABLE", "The activation store is not configured.");
  return { url, key };
}

function rpcValue(data: unknown) {
  return Array.isArray(data) && data.length === 1 ? data[0] : data;
}

function mapRpcError(error: { message: string; code?: string } | null) {
  if (!error) return;
  const match = /^([A-Z][A-Z0-9_]{2,80})(?::\s*(.*))?$/.exec(error.message);
  const code = match?.[1] ?? "CONTENT_ACTIVATION_STORE_FAILED";
  const message = match?.[2] || "The activation operation could not be completed.";
  const status = code.includes("AUTH") || code.includes("WORKER") ? 401
    : code.includes("ROLE") ? 403
      : code.includes("NOT_FOUND") ? 404
        : code.includes("CONFLICT") || code.includes("EXISTS") || code.includes("STALE") ? 409
          : code.includes("INVALID") || code.includes("DUE") ? 400
            : 500;
  fail(status, code, message);
}

function parseOperator(value: unknown): ContentOperatorRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation operator is invalid.");
  }
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    !isContentOperatorProvider(row.provider) ||
    !isContentOperatorSubjectHash(row.subjectHash) ||
    !Array.isArray(row.roles) ||
    typeof row.active !== "boolean" ||
    typeof row.createdAt !== "string" ||
    typeof row.updatedAt !== "string"
  ) {
    fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation operator is invalid.");
  }
  let actor: string;
  let roles: ReturnType<typeof normalizeContentOperatorRoles>;
  try {
    actor = validateContentOperatorActor(row.actor);
    roles = normalizeContentOperatorRoles(row.roles);
    if (
      canonicalTime(Date.parse(row.createdAt)) !== row.createdAt ||
      canonicalTime(Date.parse(row.updatedAt)) !== row.updatedAt
    ) {
      fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation operator is invalid.");
    }
  } catch {
    fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation operator is invalid.");
  }
  return Object.freeze({
    id: row.id,
    provider: row.provider,
    subjectHash: row.subjectHash,
    actor,
    roles,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function parseWorkbench(value: unknown): ContentActivationWorkbenchRecord | null {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation store returned invalid data.");
  }
  const row = value as Record<string, unknown>;
  if (!Array.isArray(row.plans) || !(row.activePlanId === null || typeof row.activePlanId === "string")) {
    fail(500, "CONTENT_ACTIVATION_STORE_INVALID", "The activation store returned invalid data.");
  }
  return Object.freeze({
    operator: parseOperator(row.operator),
    plans: Object.freeze(row.plans.map(validateContentActivationPlanRecord)),
    activePlanId: row.activePlanId,
  });
}

export class SupabaseContentActivationStore implements ContentActivationStore {
  constructor(private readonly client: SupabaseClient) {}

  private async rpc(name: string, input: Record<string, unknown>) {
    const response = await this.client.rpc(name, input);
    mapRpcError(response.error);
    return rpcValue(response.data);
  }

  async loadPlans(input: { sessionDigest: string; now: number }) {
    return parseWorkbench(await this.rpc("content_activation_workbench_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
      p_limit: PLAN_LIMIT,
    }));
  }

  private async existingReceipt(requestId: string, meaningDigest: string) {
    const data = await this.rpc("content_activation_receipt_v1", {
      p_request_id: requestId,
      p_meaning_digest: meaningDigest,
    });
    return data === null ? null : validateContentActivationPlanRecord(data);
  }

  async createPlan(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    plan: ContentActivationPlanRecord;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(requestId, input.meaningDigest);
    if (restored) return restored;
    return validateContentActivationPlanRecord(await this.rpc("content_activation_commit_v1", {
      p_mode: "create",
      p_session_digest: input.sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_plan_id: input.plan.id,
      p_expected_revision: null,
      p_plan: validateContentActivationPlanRecord(input.plan),
      p_now: canonicalTime(input.now),
    }));
  }

  async cancelPlan(input: {
    sessionDigest: string;
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    reason: unknown;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(requestId, input.meaningDigest);
    if (restored) return restored;
    const context = parseWorkbench(await this.rpc("content_activation_get_v1", {
      p_session_digest: input.sessionDigest,
      p_plan_id: input.planId,
      p_now: canonicalTime(input.now),
    }));
    if (!context || context.plans.length !== 1) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const next = cancelContentActivationPlan({
      plan: context.plans[0]!,
      requestId,
      expectedRevision: input.expectedRevision,
      reason: input.reason,
      operator: context.operator,
      now: input.now,
    });
    return validateContentActivationPlanRecord(await this.rpc("content_activation_commit_v1", {
      p_mode: "cancel",
      p_session_digest: input.sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_plan_id: input.planId,
      p_expected_revision: input.expectedRevision,
      p_plan: next,
      p_now: canonicalTime(input.now),
    }));
  }

  async claimDuePlan(input: {
    environment: "staging" | "production";
    requestId: string;
    claimId: string;
    now: number;
  }) {
    const data = await this.rpc("content_activation_claim_v1", {
      p_environment: input.environment,
      p_request_id: validateContentWorkflowRequestId(input.requestId),
      p_claim_id: validateContentWorkflowRequestId(input.claimId),
      p_now: canonicalTime(input.now),
    });
    return data === null ? null : validateContentActivationPlanRecord(data);
  }

  async acknowledgePlan(input: {
    planId: string;
    action: "succeed" | "fail";
    requestId: string;
    meaningDigest: string;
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
    stagingOrigin: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(requestId, input.meaningDigest);
    if (restored) return restored;
    const raw = await this.rpc("content_activation_worker_get_v1", {
      p_plan_id: input.planId,
      p_now: canonicalTime(input.now),
    });
    if (raw === null) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const plan = validateContentActivationPlanRecord(raw);
    const next = input.action === "succeed"
      ? succeedContentActivationPlan({
        plan,
        requestId,
        expectedRevision: input.expectedRevision,
        claimId: input.claimId,
        providerDeploymentId: input.providerDeploymentId,
        deployedRevision: input.deployedRevision,
        deployedAt: input.deployedAt,
        cacheTags: input.cacheTags,
        cacheInvalidatedAt: input.cacheInvalidatedAt,
        baseUrl: input.baseUrl,
        smokeCheckedAt: input.smokeCheckedAt,
        smokeStatus: input.smokeStatus,
        stagingOrigin: input.stagingOrigin,
        now: input.now,
      })
      : failContentActivationPlan({
        plan,
        requestId,
        expectedRevision: input.expectedRevision,
        claimId: input.claimId,
        failureCode: input.failureCode,
        failureSummary: input.failureSummary,
        now: input.now,
      });
    return validateContentActivationPlanRecord(await this.rpc("content_activation_commit_v1", {
      p_mode: "ack",
      p_session_digest: null,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_plan_id: input.planId,
      p_expected_revision: input.expectedRevision,
      p_plan: next,
      p_now: canonicalTime(input.now),
    }));
  }

  async renewPlan(input: {
    planId: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    claimId: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(requestId, input.meaningDigest);
    if (restored) return restored;
    const raw = await this.rpc("content_activation_worker_get_v1", {
      p_plan_id: input.planId,
      p_now: canonicalTime(input.now),
    });
    if (raw === null) fail(404, "ACTIVATION_PLAN_NOT_FOUND", "That activation plan was not found.");
    const next = renewContentActivationClaim({
      plan: validateContentActivationPlanRecord(raw),
      requestId,
      expectedRevision: input.expectedRevision,
      claimId: input.claimId,
      now: input.now,
    });
    return validateContentActivationPlanRecord(await this.rpc("content_activation_commit_v1", {
      p_mode: "renew",
      p_session_digest: null,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_plan_id: input.planId,
      p_expected_revision: input.expectedRevision,
      p_plan: next,
      p_now: canonicalTime(input.now),
    }));
  }
}

declare global {
  var vexleContentActivationStore: ContentActivationStore | undefined;
  var vexleContentActivationStoreMode: string | undefined;
}

export function getContentActivationStore(): ContentActivationStore {
  const mode = process.env.VEXLE_USE_MEMORY_DB === "1" ? "memory" : "supabase";
  if (globalThis.vexleContentActivationStore && globalThis.vexleContentActivationStoreMode === mode) {
    return globalThis.vexleContentActivationStore;
  }
  if (mode === "memory") {
    globalThis.vexleContentActivationStore = new MemoryContentActivationStore();
  } else {
    const configuration = requiredSupabaseConfiguration();
    globalThis.vexleContentActivationStore = new SupabaseContentActivationStore(createClient(configuration.url, configuration.key, {
      auth: { persistSession: false, autoRefreshToken: false },
    }));
  }
  globalThis.vexleContentActivationStoreMode = mode;
  return globalThis.vexleContentActivationStore;
}

export function resetContentActivationStoreForTests() {
  globalThis.vexleContentActivationStore = undefined;
  globalThis.vexleContentActivationStoreMode = undefined;
}
