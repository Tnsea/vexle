import { createHash, randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { stableCanonicalJson } from "@/lib/flag-model";
import {
  CONTENT_RELEASE_WORKFLOW_VERSION,
  createContentReleaseWorkflow,
  normalizeContentOperatorRoles,
  transitionContentReleaseWorkflow,
  validateContentOperatorActor,
  validateContentSourceRevision,
  validateContentWorkflowRequestId,
  type ContentOperatorProjection,
  type ContentOperatorProvider,
  type ContentOperatorRole,
  type ContentReleaseWorkflowAction,
  type ContentReleaseWorkflowRecord,
} from "@/lib/content-release-workflow";
import {
  isContentReleaseId,
  validateContentReleaseRecord,
} from "@/lib/content-release-lock";
import {
  isContentOperatorProvider,
  isContentOperatorSessionDigest,
  isContentOperatorSubjectHash,
} from "@/server/content-operator-auth";

const SESSION_MAXIMUM_MS = 8 * 60 * 60_000;
const WORKBENCH_LIMIT = 50;
const DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;

export interface ContentOperatorRecord extends ContentOperatorProjection {
  readonly id: string;
  readonly provider: ContentOperatorProvider;
  readonly subjectHash: string;
  readonly active: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface ContentOperatorWorkbenchRecord {
  readonly operator: ContentOperatorRecord;
  readonly workflows: readonly ContentReleaseWorkflowRecord[];
  readonly sessionExpiresAt: string;
}

export interface ContentOperatorStore {
  provisionOperator(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    actor: string;
    roles: readonly ContentOperatorRole[];
    active: boolean;
    now: number;
  }): Promise<ContentOperatorRecord>;
  createSessionForIdentity(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    sessionDigest: string;
    now: number;
    expiresAt: number;
  }): Promise<ContentOperatorRecord | null>;
  resolveSession(input: {
    sessionDigest: string;
    now: number;
  }): Promise<{ operator: ContentOperatorRecord; expiresAt: string } | null>;
  revokeSession(input: { sessionDigest: string; now: number }): Promise<boolean>;
  loadWorkbench(input: {
    sessionDigest: string;
    now: number;
  }): Promise<ContentOperatorWorkbenchRecord | null>;
  importRelease(input: {
    sessionDigest: string;
    artifact: unknown;
    sourceRevision: unknown;
    requestId: unknown;
    now: number;
  }): Promise<ContentReleaseWorkflowRecord>;
  transitionRelease(input: {
    sessionDigest: string;
    releaseId: string;
    action: ContentReleaseWorkflowAction;
    requestId: unknown;
    expectedRevision: number;
    note?: unknown;
    now: number;
  }): Promise<ContentReleaseWorkflowRecord>;
}

export class ContentOperatorStoreError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentOperatorStoreError";
  }
}

interface SessionRecord {
  readonly digest: string;
  readonly operatorId: string;
  readonly createdAt: number;
  readonly expiresAt: number;
  revokedAt: number | null;
}

interface ReceiptRecord {
  readonly meaningDigest: string;
  readonly workflow: ContentReleaseWorkflowRecord;
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new ContentOperatorStoreError(400, "CONTENT_OPERATOR_TIME_INVALID", "The operator time is invalid.");
  }
  return new Date(now).toISOString();
}

function meaningDigest(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value), "utf8").digest("hex")}`;
}

function copyWorkflow(workflow: ContentReleaseWorkflowRecord): ContentReleaseWorkflowRecord {
  return structuredClone(workflow) as ContentReleaseWorkflowRecord;
}

function copyOperator(operator: ContentOperatorRecord): ContentOperatorRecord {
  return Object.freeze({ ...operator, roles: Object.freeze([...operator.roles]) });
}

function validateIdentity(provider: unknown, subjectHash: unknown) {
  if (!isContentOperatorProvider(provider) || !isContentOperatorSubjectHash(subjectHash)) {
    throw new ContentOperatorStoreError(400, "CONTENT_OPERATOR_IDENTITY_INVALID", "The operator identity is invalid.");
  }
}

function validateSessionWindow(now: number, expiresAt: number) {
  canonicalTime(now);
  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    expiresAt - now !== SESSION_MAXIMUM_MS
  ) {
    throw new ContentOperatorStoreError(400, "CONTENT_OPERATOR_SESSION_INVALID", "The operator session is invalid.");
  }
}

function workflowMeaning(input: {
  mode: "import" | "transition";
  releaseId: string;
  artifactDigest?: string;
  sourceRevision?: string;
  action?: ContentReleaseWorkflowAction;
  expectedRevision?: number;
  note?: unknown;
}) {
  return meaningDigest({
    mode: input.mode,
    releaseId: input.releaseId,
    artifactDigest: input.artifactDigest ?? null,
    sourceRevision: input.sourceRevision ?? null,
    action: input.action ?? null,
    expectedRevision: input.expectedRevision ?? null,
    note: input.note ?? null,
  });
}

function receiptResult(
  receipts: Map<string, ReceiptRecord>,
  requestId: string,
  expectedMeaning: string,
) {
  const receipt = receipts.get(requestId);
  if (!receipt) return null;
  if (receipt.meaningDigest !== expectedMeaning) {
    throw new ContentOperatorStoreError(
      409,
      "WORKFLOW_REQUEST_CONFLICT",
      "That request ID was already used for a different operation.",
    );
  }
  return copyWorkflow(receipt.workflow);
}

export class MemoryContentOperatorStore implements ContentOperatorStore {
  private readonly operators = new Map<string, ContentOperatorRecord>();
  private readonly identities = new Map<string, string>();
  private readonly sessions = new Map<string, SessionRecord>();
  private readonly workflows = new Map<string, ContentReleaseWorkflowRecord>();
  private readonly receipts = new Map<string, ReceiptRecord>();

  private authenticated(sessionDigest: string, now: number) {
    canonicalTime(now);
    if (!isContentOperatorSessionDigest(sessionDigest)) return null;
    const session = this.sessions.get(sessionDigest);
    if (!session || session.revokedAt !== null || now >= session.expiresAt) return null;
    const operator = this.operators.get(session.operatorId);
    if (!operator?.active) return null;
    return { operator, session };
  }

  async provisionOperator(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    actor: string;
    roles: readonly ContentOperatorRole[];
    active: boolean;
    now: number;
  }) {
    validateIdentity(input.provider, input.subjectHash);
    const actor = validateContentOperatorActor(input.actor);
    const roles = normalizeContentOperatorRoles(input.roles);
    const at = canonicalTime(input.now);
    const identityKey = `${input.provider}:${input.subjectHash}`;
    const existingId = this.identities.get(identityKey);
    for (const operator of this.operators.values()) {
      if (operator.actor === actor && operator.id !== existingId) {
        throw new ContentOperatorStoreError(409, "CONTENT_OPERATOR_ACTOR_EXISTS", "That operator label is already assigned.");
      }
    }
    const existing = existingId ? this.operators.get(existingId) : null;
    const operator = copyOperator({
      id: existing?.id ?? randomUUID(),
      provider: input.provider,
      subjectHash: input.subjectHash,
      actor,
      roles,
      active: input.active,
      createdAt: existing?.createdAt ?? at,
      updatedAt: at,
    });
    this.operators.set(operator.id, operator);
    this.identities.set(identityKey, operator.id);
    if (!operator.active) {
      for (const session of this.sessions.values()) {
        if (session.operatorId === operator.id && session.revokedAt === null) session.revokedAt = input.now;
      }
    }
    return copyOperator(operator);
  }

  async createSessionForIdentity(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    sessionDigest: string;
    now: number;
    expiresAt: number;
  }) {
    validateIdentity(input.provider, input.subjectHash);
    validateSessionWindow(input.now, input.expiresAt);
    if (!isContentOperatorSessionDigest(input.sessionDigest)) {
      throw new ContentOperatorStoreError(400, "CONTENT_OPERATOR_SESSION_INVALID", "The operator session is invalid.");
    }
    const operatorId = this.identities.get(`${input.provider}:${input.subjectHash}`);
    const operator = operatorId ? this.operators.get(operatorId) : null;
    if (!operator?.active) return null;
    this.sessions.set(input.sessionDigest, {
      digest: input.sessionDigest,
      operatorId: operator.id,
      createdAt: input.now,
      expiresAt: input.expiresAt,
      revokedAt: null,
    });
    return copyOperator(operator);
  }

  async resolveSession(input: { sessionDigest: string; now: number }) {
    const authenticated = this.authenticated(input.sessionDigest, input.now);
    return authenticated
      ? { operator: copyOperator(authenticated.operator), expiresAt: new Date(authenticated.session.expiresAt).toISOString() }
      : null;
  }

  async revokeSession(input: { sessionDigest: string; now: number }) {
    canonicalTime(input.now);
    if (!isContentOperatorSessionDigest(input.sessionDigest)) return false;
    const session = this.sessions.get(input.sessionDigest);
    if (!session || session.revokedAt !== null) return false;
    session.revokedAt = input.now;
    return true;
  }

  async loadWorkbench(input: { sessionDigest: string; now: number }) {
    const authenticated = this.authenticated(input.sessionDigest, input.now);
    if (!authenticated) return null;
    const workflows = [...this.workflows.values()]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) ||
        right.artifact.draft.id.localeCompare(left.artifact.draft.id))
      .slice(0, WORKBENCH_LIMIT)
      .map(copyWorkflow);
    return Object.freeze({
      operator: copyOperator(authenticated.operator),
      workflows: Object.freeze(workflows),
      sessionExpiresAt: new Date(authenticated.session.expiresAt).toISOString(),
    });
  }

  async importRelease(input: {
    sessionDigest: string;
    artifact: unknown;
    sourceRevision: unknown;
    requestId: unknown;
    now: number;
  }) {
    const authenticated = this.authenticated(input.sessionDigest, input.now);
    if (!authenticated) {
      throw new ContentOperatorStoreError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    }
    const workflow = createContentReleaseWorkflow({
      artifact: input.artifact,
      sourceRevision: input.sourceRevision,
      requestId: input.requestId,
      operator: authenticated.operator,
      now: input.now,
    });
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const releaseId = workflow.artifact.draft.id;
    const expectedMeaning = workflowMeaning({
      mode: "import",
      releaseId,
      artifactDigest: workflow.artifactDigest,
      sourceRevision: workflow.sourceRevision,
    });
    const restored = receiptResult(this.receipts, requestId, expectedMeaning);
    if (restored) return restored;
    if (this.workflows.has(releaseId)) {
      throw new ContentOperatorStoreError(409, "WORKFLOW_RELEASE_EXISTS", "That release is already in the workbench.");
    }
    const saved = copyWorkflow(workflow);
    this.workflows.set(releaseId, saved);
    this.receipts.set(requestId, { meaningDigest: expectedMeaning, workflow: copyWorkflow(saved) });
    return copyWorkflow(saved);
  }

  async transitionRelease(input: {
    sessionDigest: string;
    releaseId: string;
    action: ContentReleaseWorkflowAction;
    requestId: unknown;
    expectedRevision: number;
    note?: unknown;
    now: number;
  }) {
    const authenticated = this.authenticated(input.sessionDigest, input.now);
    if (!authenticated) {
      throw new ContentOperatorStoreError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    }
    if (!isContentReleaseId(input.releaseId)) {
      throw new ContentOperatorStoreError(400, "WORKFLOW_RELEASE_INVALID", "The release ID is invalid.");
    }
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const expectedMeaning = workflowMeaning({
      mode: "transition",
      releaseId: input.releaseId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      note: input.note,
    });
    const restored = receiptResult(this.receipts, requestId, expectedMeaning);
    if (restored) return restored;
    const current = this.workflows.get(input.releaseId);
    if (!current) {
      throw new ContentOperatorStoreError(404, "WORKFLOW_RELEASE_NOT_FOUND", "That release was not found.");
    }
    const next = transitionContentReleaseWorkflow({
      workflow: copyWorkflow(current),
      action: input.action,
      requestId,
      expectedRevision: input.expectedRevision,
      note: input.note,
      operator: authenticated.operator,
      now: input.now,
    });
    if (this.workflows.get(input.releaseId)?.revision !== current.revision) {
      throw new ContentOperatorStoreError(409, "WORKFLOW_REVISION_CONFLICT", "The release changed; refresh and try again.");
    }
    const saved = copyWorkflow(next);
    this.workflows.set(input.releaseId, saved);
    this.receipts.set(requestId, { meaningDigest: expectedMeaning, workflow: copyWorkflow(saved) });
    return copyWorkflow(saved);
  }
}

function requiredSupabaseConfiguration() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new ContentOperatorStoreError(
      503,
      "CONTENT_OPERATOR_STORE_UNAVAILABLE",
      "The content operator store is not configured.",
    );
  }
  return { url, key };
}

function rpcValue(data: unknown) {
  return Array.isArray(data) && data.length === 1 ? data[0] : data;
}

function parseOperator(value: unknown): ContentOperatorRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The operator store returned invalid data.");
  }
  const row = value as Record<string, unknown>;
  validateIdentity(row.provider, row.subjectHash);
  const roles = normalizeContentOperatorRoles(Array.isArray(row.roles) ? row.roles : []);
  const actor = validateContentOperatorActor(row.actor);
  if (
    typeof row.id !== "string" ||
    typeof row.active !== "boolean" ||
    typeof row.createdAt !== "string" ||
    typeof row.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(row.createdAt)) ||
    !Number.isFinite(Date.parse(row.updatedAt))
  ) {
    throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The operator store returned invalid data.");
  }
  return copyOperator({
    id: row.id,
    provider: row.provider as ContentOperatorProvider,
    subjectHash: row.subjectHash as string,
    actor,
    roles,
    active: row.active,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

function parseWorkflow(value: unknown): ContentReleaseWorkflowRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The workflow store returned invalid data.");
  }
  const workflow = value as unknown as ContentReleaseWorkflowRecord;
  try {
    const expectedDomainKeys = ["daily", "events", "packs", "bounties", "flags", "grades"];
    const validActions = new Set(["imported", "submitted", "approved", "rejected"]);
    const validStates = new Set(["draft", "review", "approved", "rejected"]);
    if (
      workflow.schemaVersion !== CONTENT_RELEASE_WORKFLOW_VERSION ||
      !workflow.artifact ||
      workflow.artifact.schemaVersion !== "content-release-draft-artifact-v1" ||
      !workflow.artifact.baseRelease ||
      !workflow.artifact.draft ||
      !DIGEST_PATTERN.test(workflow.artifactDigest) ||
      !DIGEST_PATTERN.test(workflow.artifact.snapshotDigest) ||
      !DIGEST_PATTERN.test(workflow.artifact.baseRelease.digest) ||
      !isContentReleaseId(workflow.artifact.baseRelease.id) ||
      !Array.isArray(workflow.artifact.domainSummaries) ||
      workflow.artifact.domainSummaries.length !== expectedDomainKeys.length ||
      workflow.artifact.domainSummaries.some((summary, index) => summary.key !== expectedDomainKeys[index]) ||
      !Array.isArray(workflow.events) ||
      !Number.isSafeInteger(workflow.revision) ||
      workflow.revision !== workflow.events.length ||
      workflow.events.length < 1 ||
      workflow.events.some((event, index) =>
        event.sequence !== index + 1 ||
        !validateContentWorkflowRequestId(event.requestId) ||
        !validActions.has(event.action) ||
        !validStates.has(event.toState) ||
        index === 0 !== (event.fromState === null) ||
        !Number.isFinite(Date.parse(event.at)) ||
        new Date(Date.parse(event.at)).toISOString() !== event.at) ||
      workflow.events.at(-1)?.toState !== workflow.artifact.draft.state ||
      !Number.isFinite(Date.parse(workflow.importedAt)) ||
      new Date(Date.parse(workflow.importedAt)).toISOString() !== workflow.importedAt ||
      !Number.isFinite(Date.parse(workflow.updatedAt)) ||
      new Date(Date.parse(workflow.updatedAt)).toISOString() !== workflow.updatedAt
    ) {
      throw new TypeError("Invalid workflow.");
    }
    validateContentSourceRevision(workflow.sourceRevision);
    validateContentReleaseRecord(workflow.artifact.draft);
  } catch {
    throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The workflow store returned invalid data.");
  }
  return copyWorkflow(workflow);
}

function mapRpcError(error: { message: string; code?: string } | null) {
  if (!error) return;
  const match = /^([A-Z][A-Z0-9_]{2,80})(?::\s*(.*))?$/.exec(error.message);
  const code = match?.[1] ?? "CONTENT_OPERATOR_STORE_FAILED";
  const message = match?.[2] || "The content operator operation could not be completed.";
  const status = code.includes("AUTH") ? 401
    : code.includes("ROLE") ? 403
      : code.includes("NOT_FOUND") ? 404
        : code.includes("CONFLICT") || code.includes("EXISTS") ? 409
          : 500;
  throw new ContentOperatorStoreError(status, code, message);
}

export class SupabaseContentOperatorStore implements ContentOperatorStore {
  constructor(private readonly client: SupabaseClient) {}

  private async rpc(name: string, input: Record<string, unknown>) {
    const response = await this.client.rpc(name, input);
    mapRpcError(response.error);
    return rpcValue(response.data);
  }

  async provisionOperator(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    actor: string;
    roles: readonly ContentOperatorRole[];
    active: boolean;
    now: number;
  }) {
    validateIdentity(input.provider, input.subjectHash);
    const data = await this.rpc("content_operator_provision_v1", {
      p_provider: input.provider,
      p_subject_hash: input.subjectHash,
      p_actor: validateContentOperatorActor(input.actor),
      p_roles: normalizeContentOperatorRoles(input.roles),
      p_active: input.active,
      p_now: canonicalTime(input.now),
    });
    return parseOperator(data);
  }

  async createSessionForIdentity(input: {
    provider: ContentOperatorProvider;
    subjectHash: string;
    sessionDigest: string;
    now: number;
    expiresAt: number;
  }) {
    validateIdentity(input.provider, input.subjectHash);
    validateSessionWindow(input.now, input.expiresAt);
    const data = await this.rpc("content_operator_create_session_v1", {
      p_provider: input.provider,
      p_subject_hash: input.subjectHash,
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
      p_expires_at: canonicalTime(input.expiresAt),
    });
    return data === null ? null : parseOperator(data);
  }

  async resolveSession(input: { sessionDigest: string; now: number }) {
    const data = await this.rpc("content_operator_resolve_session_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
    });
    if (data === null) return null;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The operator store returned invalid data.");
    }
    const row = data as Record<string, unknown>;
    if (typeof row.expiresAt !== "string") {
      throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The operator store returned invalid data.");
    }
    return { operator: parseOperator(row.operator), expiresAt: row.expiresAt };
  }

  async revokeSession(input: { sessionDigest: string; now: number }) {
    const data = await this.rpc("content_operator_revoke_session_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
    });
    return data === true;
  }

  async loadWorkbench(input: { sessionDigest: string; now: number }) {
    const data = await this.rpc("content_operator_workbench_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
      p_limit: WORKBENCH_LIMIT,
    });
    if (data === null) return null;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The workflow store returned invalid data.");
    }
    const row = data as Record<string, unknown>;
    if (!Array.isArray(row.workflows) || typeof row.sessionExpiresAt !== "string") {
      throw new ContentOperatorStoreError(500, "CONTENT_OPERATOR_STORE_INVALID", "The workflow store returned invalid data.");
    }
    return Object.freeze({
      operator: parseOperator(row.operator),
      workflows: Object.freeze(row.workflows.map(parseWorkflow)),
      sessionExpiresAt: row.sessionExpiresAt,
    });
  }

  private async existingReceipt(
    sessionDigest: string,
    requestId: string,
    expectedMeaning: string,
    now: number,
  ) {
    const data = await this.rpc("content_operator_receipt_v1", {
      p_session_digest: sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: expectedMeaning,
      p_now: canonicalTime(now),
    });
    return data === null ? null : parseWorkflow(data);
  }

  private async commit(input: {
    mode: "import" | "transition";
    sessionDigest: string;
    requestId: string;
    meaning: string;
    releaseId: string;
    expectedRevision: number | null;
    action: ContentReleaseWorkflowAction | null;
    workflow: ContentReleaseWorkflowRecord;
    now: number;
  }) {
    const data = await this.rpc("content_operator_commit_release_v1", {
      p_mode: input.mode,
      p_session_digest: input.sessionDigest,
      p_request_id: input.requestId,
      p_meaning_digest: input.meaning,
      p_release_id: input.releaseId,
      p_expected_revision: input.expectedRevision,
      p_action: input.action,
      p_workflow: input.workflow,
      p_now: canonicalTime(input.now),
    });
    return parseWorkflow(data);
  }

  async importRelease(input: {
    sessionDigest: string;
    artifact: unknown;
    sourceRevision: unknown;
    requestId: unknown;
    now: number;
  }) {
    const resolved = await this.resolveSession({ sessionDigest: input.sessionDigest, now: input.now });
    if (!resolved) {
      throw new ContentOperatorStoreError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    }
    const workflow = createContentReleaseWorkflow({
      artifact: input.artifact,
      sourceRevision: input.sourceRevision,
      requestId: input.requestId,
      operator: resolved.operator,
      now: input.now,
    });
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const releaseId = workflow.artifact.draft.id;
    const expectedMeaning = workflowMeaning({
      mode: "import",
      releaseId,
      artifactDigest: workflow.artifactDigest,
      sourceRevision: workflow.sourceRevision,
    });
    const restored = await this.existingReceipt(input.sessionDigest, requestId, expectedMeaning, input.now);
    if (restored) return restored;
    return this.commit({
      mode: "import",
      sessionDigest: input.sessionDigest,
      requestId,
      meaning: expectedMeaning,
      releaseId,
      expectedRevision: null,
      action: null,
      workflow,
      now: input.now,
    });
  }

  async transitionRelease(input: {
    sessionDigest: string;
    releaseId: string;
    action: ContentReleaseWorkflowAction;
    requestId: unknown;
    expectedRevision: number;
    note?: unknown;
    now: number;
  }) {
    if (!isContentReleaseId(input.releaseId)) {
      throw new ContentOperatorStoreError(400, "WORKFLOW_RELEASE_INVALID", "The release ID is invalid.");
    }
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const expectedMeaning = workflowMeaning({
      mode: "transition",
      releaseId: input.releaseId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      note: input.note,
    });
    const restored = await this.existingReceipt(input.sessionDigest, requestId, expectedMeaning, input.now);
    if (restored) return restored;
    const workbench = await this.loadWorkbench({ sessionDigest: input.sessionDigest, now: input.now });
    if (!workbench) {
      throw new ContentOperatorStoreError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    }
    const current = workbench.workflows.find((workflow) => workflow.artifact.draft.id === input.releaseId);
    if (!current) {
      throw new ContentOperatorStoreError(404, "WORKFLOW_RELEASE_NOT_FOUND", "That release was not found.");
    }
    const next = transitionContentReleaseWorkflow({
      workflow: current,
      action: input.action,
      requestId,
      expectedRevision: input.expectedRevision,
      note: input.note,
      operator: workbench.operator,
      now: input.now,
    });
    return this.commit({
      mode: "transition",
      sessionDigest: input.sessionDigest,
      requestId,
      meaning: expectedMeaning,
      releaseId: input.releaseId,
      expectedRevision: input.expectedRevision,
      action: input.action,
      workflow: next,
      now: input.now,
    });
  }
}

declare global {
  var vexleContentOperatorStore: ContentOperatorStore | undefined;
  var vexleContentOperatorStoreMode: string | undefined;
}

export function getContentOperatorStore(): ContentOperatorStore {
  const mode = process.env.VEXLE_USE_MEMORY_DB === "1" ? "memory" : "supabase";
  if (globalThis.vexleContentOperatorStore && globalThis.vexleContentOperatorStoreMode === mode) {
    return globalThis.vexleContentOperatorStore;
  }
  if (mode === "memory") {
    globalThis.vexleContentOperatorStore = new MemoryContentOperatorStore();
  } else {
    const configuration = requiredSupabaseConfiguration();
    const client = createClient(configuration.url, configuration.key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    globalThis.vexleContentOperatorStore = new SupabaseContentOperatorStore(client);
  }
  globalThis.vexleContentOperatorStoreMode = mode;
  return globalThis.vexleContentOperatorStore;
}

export function resetContentOperatorStoreForTests() {
  globalThis.vexleContentOperatorStore = undefined;
  globalThis.vexleContentOperatorStoreMode = undefined;
}
