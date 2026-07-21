import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  copyContentAssetRegistration,
  validateContentAssetRegistrationRecord,
  type ContentAssetRegistrationRecord,
} from "@/lib/content-asset-registration";
import {
  normalizeContentOperatorRoles,
  validateContentOperatorActor,
  validateContentWorkflowRequestId,
} from "@/lib/content-release-workflow";
import {
  getContentAssetStore,
} from "@/server/content-asset-store";
import {
  isContentOperatorProvider,
  isContentOperatorSessionDigest,
  isContentOperatorSubjectHash,
} from "@/server/content-operator-auth";
import {
  getContentOperatorStore,
  type ContentOperatorRecord,
} from "@/server/content-operator-store";

const REGISTRATION_LIMIT = 50;
const DIGEST = /^sha256:[0-9a-f]{64}$/;

interface RegistrationReceipt {
  readonly meaningDigest: string;
  readonly registration: ContentAssetRegistrationRecord;
}

export interface ContentAssetRegistrationWorkbenchRecord {
  readonly operator: ContentOperatorRecord;
  readonly registrations: readonly ContentAssetRegistrationRecord[];
}

export interface ContentAssetRegistrationStore {
  loadRegistrations(input: {
    sessionDigest: string;
    now: number;
  }): Promise<ContentAssetRegistrationWorkbenchRecord | null>;
  loadRegistration(input: {
    sessionDigest: string;
    registrationId: string;
    now: number;
  }): Promise<{ operator: ContentOperatorRecord; registration: ContentAssetRegistrationRecord } | null>;
  restoreReceipt(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    now: number;
  }): Promise<ContentAssetRegistrationRecord | null>;
  createRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }): Promise<ContentAssetRegistrationRecord>;
  transitionRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }): Promise<ContentAssetRegistrationRecord>;
}

export class ContentAssetRegistrationStoreError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetRegistrationStoreError";
  }
}

function fail(status: number, code: string, message: string): never {
  throw new ContentAssetRegistrationStoreError(status, code, message);
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) {
    fail(400, "REGISTRATION_TIME_INVALID", "The registration time is invalid.");
  }
  return new Date(now).toISOString();
}

function registrationId(value: unknown) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(value)) {
    fail(400, "REGISTRATION_ID_INVALID", "The registration ID is invalid.");
  }
  return value;
}

function meaningDigest(value: string) {
  if (!DIGEST.test(value)) fail(400, "REGISTRATION_REQUEST_INVALID", "The registration request is invalid.");
}

async function authenticatedOperator(sessionDigest: string, now: number) {
  canonicalTime(now);
  if (!isContentOperatorSessionDigest(sessionDigest)) return null;
  return (await getContentOperatorStore().resolveSession({ sessionDigest, now }))?.operator ?? null;
}

function receiptResult(
  receipts: Map<string, RegistrationReceipt>,
  requestId: string,
  digest: string,
) {
  const receipt = receipts.get(requestId);
  if (!receipt) return null;
  if (receipt.meaningDigest !== digest) {
    fail(409, "REGISTRATION_REQUEST_CONFLICT", "That request ID was already used for a different operation.");
  }
  return copyContentAssetRegistration(receipt.registration);
}

async function currentSource(sessionDigest: string, registration: ContentAssetRegistrationRecord, now: number) {
  const loaded = await getContentAssetStore().loadAsset({
    sessionDigest,
    assetId: registration.source.assetId,
    now,
  });
  if (!loaded) fail(409, "REGISTRATION_SOURCE_CONFLICT", "The approved source asset is unavailable.");
  if (
    loaded.asset.state !== "approved" ||
    loaded.asset.revision !== registration.source.revision ||
    loaded.asset.evidence.sourceDigest !== registration.source.sourceDigest ||
    loaded.asset.evidence.previewDigest !== registration.source.previewDigest ||
    loaded.asset.approvedBy !== registration.source.approvedBy ||
    loaded.asset.approvedAt !== registration.source.approvedAt
  ) {
    fail(409, "REGISTRATION_SOURCE_CONFLICT", "The approved source asset changed.");
  }
  return loaded.asset;
}

export class MemoryContentAssetRegistrationStore implements ContentAssetRegistrationStore {
  private readonly registrations = new Map<string, ContentAssetRegistrationRecord>();
  private readonly receipts = new Map<string, RegistrationReceipt>();

  async loadRegistrations(input: { sessionDigest: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) return null;
    const registrations = [...this.registrations.values()]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.id.localeCompare(left.id))
      .slice(0, REGISTRATION_LIMIT)
      .map(copyContentAssetRegistration);
    return Object.freeze({ operator, registrations: Object.freeze(registrations) });
  }

  async loadRegistration(input: { sessionDigest: string; registrationId: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) return null;
    const value = this.registrations.get(registrationId(input.registrationId));
    return value
      ? Object.freeze({ operator, registration: copyContentAssetRegistration(value) })
      : null;
  }

  async restoreReceipt(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    return receiptResult(this.receipts, requestId, input.meaningDigest);
  }

  async createRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const registration = validateContentAssetRegistrationRecord(input.registration);
    if (
      !operator.roles.includes("editor") ||
      registration.preparedBy !== operator.actor ||
      registration.events[0]?.actor !== operator.actor
    ) {
      fail(403, "OPERATOR_ROLE_REQUIRED", "Editor access is required.");
    }
    await currentSource(input.sessionDigest, registration, input.now);
    if (this.registrations.has(registration.id)) {
      fail(409, "REGISTRATION_EXISTS", "That registration already exists.");
    }
    const duplicate = [...this.registrations.values()].find((candidate) =>
      candidate.state !== "rejected" &&
      candidate.geometry.assetId === registration.geometry.assetId);
    if (duplicate) {
      fail(409, "REGISTRATION_CANDIDATE_EXISTS", "That asset already has a live registration.");
    }
    this.registrations.set(registration.id, copyContentAssetRegistration(registration));
    this.receipts.set(requestId, {
      meaningDigest: input.meaningDigest,
      registration: copyContentAssetRegistration(registration),
    });
    return copyContentAssetRegistration(registration);
  }

  async transitionRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const next = validateContentAssetRegistrationRecord(input.registration);
    const current = this.registrations.get(next.id);
    if (!current) fail(404, "REGISTRATION_NOT_FOUND", "That registration was not found.");
    if (current.revision !== input.expectedRevision || next.revision !== current.revision + 1) {
      fail(409, "REGISTRATION_REVISION_CONFLICT", "The registration changed; refresh and try again.");
    }
    if (
      next.events.slice(0, -1).some((event, index) => JSON.stringify(event) !== JSON.stringify(current.events[index])) ||
      JSON.stringify(next.geometry) !== JSON.stringify(current.geometry) ||
      JSON.stringify(next.source) !== JSON.stringify(current.source)
    ) {
      fail(400, "REGISTRATION_PAYLOAD_INVALID", "Immutable registration evidence changed.");
    }
    if (next.events.at(-1)?.actor !== operator.actor) {
      fail(403, "OPERATOR_ROLE_REQUIRED", "The operator does not match the transition.");
    }
    await currentSource(input.sessionDigest, current, input.now);
    this.registrations.set(next.id, copyContentAssetRegistration(next));
    this.receipts.set(requestId, {
      meaningDigest: input.meaningDigest,
      registration: copyContentAssetRegistration(next),
    });
    return copyContentAssetRegistration(next);
  }
}

function requiredSupabaseConfiguration() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail(503, "CONTENT_ASSET_STORE_UNAVAILABLE", "The content asset store is not configured.");
  return { url, key };
}

function rpcValue(data: unknown) {
  return Array.isArray(data) && data.length === 1 ? data[0] : data;
}

function mapRpcError(error: { message: string; code?: string } | null) {
  if (!error) return;
  const match = /^([A-Z][A-Z0-9_]{2,80})(?::\s*(.*))?$/.exec(error.message);
  const code = match?.[1] ?? "CONTENT_ASSET_REGISTRATION_STORE_FAILED";
  const message = match?.[2] || "The content asset registration could not be completed.";
  const status = code.includes("AUTH") ? 401
    : code.includes("ROLE") ? 403
      : code.includes("NOT_FOUND") ? 404
        : code.includes("CONFLICT") || code.includes("EXISTS") ? 409
          : code.includes("INVALID") ? 400
            : 500;
  fail(status, code, message);
}

function parseOperator(value: unknown): ContentOperatorRecord {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration operator is invalid.");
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
    fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration operator is invalid.");
  }
  let roles: ReturnType<typeof normalizeContentOperatorRoles>;
  let actor: string;
  try {
    roles = normalizeContentOperatorRoles(row.roles);
    actor = validateContentOperatorActor(row.actor);
  } catch {
    fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration operator is invalid.");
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

function parseWorkbench(value: unknown): ContentAssetRegistrationWorkbenchRecord | null {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration store returned invalid data.");
  }
  const row = value as Record<string, unknown>;
  if (!Array.isArray(row.registrations)) {
    fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration store returned invalid data.");
  }
  return Object.freeze({
    operator: parseOperator(row.operator),
    registrations: Object.freeze(row.registrations.map(validateContentAssetRegistrationRecord)),
  });
}

export class SupabaseContentAssetRegistrationStore implements ContentAssetRegistrationStore {
  constructor(private readonly client: SupabaseClient) {}

  private async rpc(name: string, input: Record<string, unknown>) {
    const response = await this.client.rpc(name, input);
    mapRpcError(response.error);
    return rpcValue(response.data);
  }

  async loadRegistrations(input: { sessionDigest: string; now: number }) {
    return parseWorkbench(await this.rpc("content_asset_registration_workbench_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
      p_limit: REGISTRATION_LIMIT,
    }));
  }

  async loadRegistration(input: { sessionDigest: string; registrationId: string; now: number }) {
    const context = parseWorkbench(await this.rpc("content_asset_registration_get_v1", {
      p_session_digest: input.sessionDigest,
      p_registration_id: registrationId(input.registrationId),
      p_now: canonicalTime(input.now),
    }));
    if (!context || context.registrations.length === 0) return null;
    if (context.registrations.length !== 1) {
      fail(500, "CONTENT_ASSET_REGISTRATION_STORE_INVALID", "The registration store returned invalid data.");
    }
    return Object.freeze({ operator: context.operator, registration: context.registrations[0]! });
  }

  private async existingReceipt(sessionDigest: string, requestId: string, digest: string, now: number) {
    const data = await this.rpc("content_asset_registration_receipt_v1", {
      p_session_digest: sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: digest,
      p_now: canonicalTime(now),
    });
    return data === null ? null : validateContentAssetRegistrationRecord(data);
  }

  async restoreReceipt(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    return this.existingReceipt(input.sessionDigest, requestId, input.meaningDigest, input.now);
  }

  async createRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(input.sessionDigest, requestId, input.meaningDigest, input.now);
    if (restored) return restored;
    const registration = validateContentAssetRegistrationRecord(input.registration);
    return validateContentAssetRegistrationRecord(await this.rpc("content_asset_registration_commit_v1", {
      p_mode: "prepare",
      p_session_digest: input.sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_registration_id: registration.id,
      p_expected_revision: null,
      p_registration: registration,
      p_now: canonicalTime(input.now),
    }));
  }

  async transitionRegistration(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    registration: ContentAssetRegistrationRecord;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    meaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(input.sessionDigest, requestId, input.meaningDigest, input.now);
    if (restored) return restored;
    const registration = validateContentAssetRegistrationRecord(input.registration);
    return validateContentAssetRegistrationRecord(await this.rpc("content_asset_registration_commit_v1", {
      p_mode: "transition",
      p_session_digest: input.sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_registration_id: registration.id,
      p_expected_revision: input.expectedRevision,
      p_registration: registration,
      p_now: canonicalTime(input.now),
    }));
  }
}

declare global {
  var vexleContentAssetRegistrationStore: ContentAssetRegistrationStore | undefined;
  var vexleContentAssetRegistrationStoreSignature: string | undefined;
}

function storeSignature() {
  return process.env.VEXLE_USE_MEMORY_DB === "1"
    ? "memory"
    : `${process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || ""}|${process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || ""}`;
}

export function getContentAssetRegistrationStore(): ContentAssetRegistrationStore {
  const signature = storeSignature();
  if (
    !globalThis.vexleContentAssetRegistrationStore ||
    globalThis.vexleContentAssetRegistrationStoreSignature !== signature
  ) {
    if (process.env.VEXLE_USE_MEMORY_DB === "1") {
      globalThis.vexleContentAssetRegistrationStore = new MemoryContentAssetRegistrationStore();
    } else {
      const { url, key } = requiredSupabaseConfiguration();
      globalThis.vexleContentAssetRegistrationStore = new SupabaseContentAssetRegistrationStore(
        createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }),
      );
    }
    globalThis.vexleContentAssetRegistrationStoreSignature = signature;
  }
  return globalThis.vexleContentAssetRegistrationStore;
}

export function resetContentAssetRegistrationStoreForTests() {
  globalThis.vexleContentAssetRegistrationStore = undefined;
  globalThis.vexleContentAssetRegistrationStoreSignature = undefined;
}
