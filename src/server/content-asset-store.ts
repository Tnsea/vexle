import { createHash } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import {
  CONTENT_ASSET_MAX_BYTES,
  contentAssetSourceExtension,
  copyContentAssetIntake,
  transitionContentAssetIntake,
  validateContentAssetId,
  validateContentAssetIntakeRecord,
  type ContentAssetAction,
  type ContentAssetIntakeRecord,
} from "@/lib/content-asset-intake";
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

const ASSET_LIMIT = 50;
const DIGEST = /^sha256:[0-9a-f]{64}$/;
const STORAGE_KEY = /^[0-9a-f-]{36}\/(?:source\.(?:png|svg)|preview\.png)$/;
const BUCKET = /^[a-z0-9][a-z0-9._-]{2,62}$/;
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

interface StoredContentAsset {
  readonly asset: ContentAssetIntakeRecord;
  readonly sourceKey: string;
  readonly previewKey: string;
}

interface AssetReceipt {
  readonly meaningDigest: string;
  readonly asset: ContentAssetIntakeRecord;
}

export interface ContentAssetWorkbenchRecord {
  readonly operator: ContentOperatorRecord;
  readonly assets: readonly ContentAssetIntakeRecord[];
}

export interface ContentAssetPreviewRecord {
  readonly bytes: Uint8Array;
  readonly digest: string;
}

export interface ContentAssetStore {
  loadAssets(input: { sessionDigest: string; now: number }): Promise<ContentAssetWorkbenchRecord | null>;
  loadAsset(input: {
    sessionDigest: string;
    assetId: string;
    now: number;
  }): Promise<{ operator: ContentOperatorRecord; asset: ContentAssetIntakeRecord } | null>;
  createAsset(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    asset: ContentAssetIntakeRecord;
    sourceBytes: Uint8Array;
    previewBytes: Uint8Array;
    now: number;
  }): Promise<ContentAssetIntakeRecord>;
  transitionAsset(input: {
    sessionDigest: string;
    assetId: string;
    action: ContentAssetAction;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    note?: unknown;
    visualChecked?: unknown;
    licenseChecked?: unknown;
    now: number;
  }): Promise<ContentAssetIntakeRecord>;
  readPreview(input: {
    sessionDigest: string;
    assetId: string;
    now: number;
  }): Promise<ContentAssetPreviewRecord | null>;
}

export class ContentAssetStoreError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetStoreError";
  }
}

function fail(status: number, code: string, message: string): never {
  throw new ContentAssetStoreError(status, code, message);
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) fail(400, "ASSET_TIME_INVALID", "The asset time is invalid.");
  return new Date(now).toISOString();
}

function digest(bytes: Uint8Array) {
  return `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
}

function copyBytes(bytes: Uint8Array) {
  return Uint8Array.from(bytes);
}

function assertMeaningDigest(value: string) {
  if (!DIGEST.test(value)) fail(400, "ASSET_REQUEST_INVALID", "The asset request is invalid.");
}

function assertStorageKey(value: unknown) {
  if (typeof value !== "string" || !STORAGE_KEY.test(value)) {
    fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset store returned invalid object data.");
  }
  return value;
}

function assertStoredBytes(asset: ContentAssetIntakeRecord, sourceBytes: Uint8Array, previewBytes: Uint8Array) {
  if (
    sourceBytes.byteLength < 1 ||
    sourceBytes.byteLength > CONTENT_ASSET_MAX_BYTES ||
    previewBytes.byteLength < PNG_SIGNATURE.length ||
    previewBytes.byteLength > CONTENT_ASSET_MAX_BYTES ||
    !Buffer.from(previewBytes.subarray(0, PNG_SIGNATURE.length)).equals(PNG_SIGNATURE) ||
    asset.evidence.byteSize !== sourceBytes.byteLength ||
    asset.evidence.previewByteSize !== previewBytes.byteLength ||
    asset.evidence.sourceDigest !== digest(sourceBytes) ||
    asset.evidence.previewDigest !== digest(previewBytes)
  ) {
    fail(400, "ASSET_BINARY_INVALID", "The asset bytes do not match their evidence.");
  }
}

function receiptResult(receipts: Map<string, AssetReceipt>, requestId: string, meaningDigest: string) {
  const receipt = receipts.get(requestId);
  if (!receipt) return null;
  if (receipt.meaningDigest !== meaningDigest) {
    fail(409, "ASSET_REQUEST_CONFLICT", "That request ID was already used for a different operation.");
  }
  return copyContentAssetIntake(receipt.asset);
}

async function authenticatedOperator(sessionDigest: string, now: number) {
  canonicalTime(now);
  if (!isContentOperatorSessionDigest(sessionDigest)) return null;
  return (await getContentOperatorStore().resolveSession({ sessionDigest, now }))?.operator ?? null;
}

export class MemoryContentAssetStore implements ContentAssetStore {
  private readonly assets = new Map<string, StoredContentAsset>();
  private readonly objects = new Map<string, Uint8Array>();
  private readonly receipts = new Map<string, AssetReceipt>();

  async loadAssets(input: { sessionDigest: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) return null;
    const assets = [...this.assets.values()]
      .map((stored) => stored.asset)
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt) || right.id.localeCompare(left.id))
      .slice(0, ASSET_LIMIT)
      .map(copyContentAssetIntake);
    return Object.freeze({ operator, assets: Object.freeze(assets) });
  }

  async loadAsset(input: { sessionDigest: string; assetId: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) return null;
    const stored = this.assets.get(validateContentAssetId(input.assetId));
    return stored
      ? Object.freeze({ operator, asset: copyContentAssetIntake(stored.asset) })
      : null;
  }

  async createAsset(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    asset: ContentAssetIntakeRecord;
    sourceBytes: Uint8Array;
    previewBytes: Uint8Array;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const asset = validateContentAssetIntakeRecord(input.asset);
    if (!operator.roles.includes("editor") || operator.actor !== asset.uploader) {
      fail(403, "OPERATOR_ROLE_REQUIRED", "Editor access is required.");
    }
    assertStoredBytes(asset, input.sourceBytes, input.previewBytes);
    if (this.assets.has(asset.id)) fail(409, "ASSET_EXISTS", "That asset already exists.");
    const sourceKey = `${asset.id}/source.${contentAssetSourceExtension(asset.evidence.mimeType)}`;
    const previewKey = `${asset.id}/preview.png`;
    this.objects.set(sourceKey, copyBytes(input.sourceBytes));
    this.objects.set(previewKey, copyBytes(input.previewBytes));
    this.assets.set(asset.id, { asset: copyContentAssetIntake(asset), sourceKey, previewKey });
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, asset: copyContentAssetIntake(asset) });
    return copyContentAssetIntake(asset);
  }

  async transitionAsset(input: {
    sessionDigest: string;
    assetId: string;
    action: ContentAssetAction;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    note?: unknown;
    visualChecked?: unknown;
    licenseChecked?: unknown;
    now: number;
  }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const assetId = validateContentAssetId(input.assetId);
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = receiptResult(this.receipts, requestId, input.meaningDigest);
    if (restored) return restored;
    const stored = this.assets.get(assetId);
    if (!stored) fail(404, "ASSET_NOT_FOUND", "That asset was not found.");
    const next = transitionContentAssetIntake({
      asset: stored.asset,
      action: input.action,
      requestId,
      expectedRevision: input.expectedRevision,
      operator,
      now: input.now,
      note: input.note,
      visualChecked: input.visualChecked,
      licenseChecked: input.licenseChecked,
    });
    if (this.assets.get(assetId)?.asset.revision !== stored.asset.revision) {
      fail(409, "ASSET_REVISION_CONFLICT", "The asset changed; refresh and try again.");
    }
    this.assets.set(assetId, { ...stored, asset: copyContentAssetIntake(next) });
    this.receipts.set(requestId, { meaningDigest: input.meaningDigest, asset: copyContentAssetIntake(next) });
    return copyContentAssetIntake(next);
  }

  async readPreview(input: { sessionDigest: string; assetId: string; now: number }) {
    const operator = await authenticatedOperator(input.sessionDigest, input.now);
    if (!operator) fail(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    const stored = this.assets.get(validateContentAssetId(input.assetId));
    if (!stored) return null;
    const bytes = this.objects.get(stored.previewKey);
    if (!bytes || digest(bytes) !== stored.asset.evidence.previewDigest) {
      fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset preview is unavailable.");
    }
    return Object.freeze({ bytes: copyBytes(bytes), digest: stored.asset.evidence.previewDigest });
  }
}

function requiredSupabaseConfiguration() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) fail(503, "CONTENT_ASSET_STORE_UNAVAILABLE", "The content asset store is not configured.");
  return { url, key };
}

function bucketName() {
  const value = process.env.VEXLE_CONTENT_ASSET_BUCKET || "vexle-content-intake";
  if (!BUCKET.test(value)) fail(503, "CONTENT_ASSET_STORE_UNAVAILABLE", "The content asset bucket is invalid.");
  return value;
}

function rpcValue(data: unknown) {
  return Array.isArray(data) && data.length === 1 ? data[0] : data;
}

function mapRpcError(error: { message: string; code?: string } | null) {
  if (!error) return;
  const match = /^([A-Z][A-Z0-9_]{2,80})(?::\s*(.*))?$/.exec(error.message);
  const code = match?.[1] ?? "CONTENT_ASSET_STORE_FAILED";
  const message = match?.[2] || "The content asset operation could not be completed.";
  const status = code.includes("AUTH") ? 401
    : code.includes("ROLE") ? 403
      : code.includes("NOT_FOUND") ? 404
        : code.includes("CONFLICT") || code.includes("EXISTS") ? 409
          : code.includes("INVALID") ? 400
            : 500;
  fail(status, code, message);
}

function parseWorkbench(value: unknown): ContentAssetWorkbenchRecord | null {
  if (value === null) return null;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset store returned invalid data.");
  }
  const row = value as Record<string, unknown>;
  if (!Array.isArray(row.assets) || !row.operator || typeof row.operator !== "object" || Array.isArray(row.operator)) {
    fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset store returned invalid data.");
  }
  const operatorRow = row.operator as Record<string, unknown>;
  if (
    typeof operatorRow.id !== "string" ||
    !isContentOperatorProvider(operatorRow.provider) ||
    !isContentOperatorSubjectHash(operatorRow.subjectHash) ||
    !Array.isArray(operatorRow.roles) ||
    typeof operatorRow.active !== "boolean" ||
    typeof operatorRow.createdAt !== "string" ||
    typeof operatorRow.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(operatorRow.createdAt)) ||
    new Date(Date.parse(operatorRow.createdAt)).toISOString() !== operatorRow.createdAt ||
    !Number.isFinite(Date.parse(operatorRow.updatedAt)) ||
    new Date(Date.parse(operatorRow.updatedAt)).toISOString() !== operatorRow.updatedAt
  ) {
    fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset operator projection is invalid.");
  }
  let roles: ReturnType<typeof normalizeContentOperatorRoles>;
  let actor: string;
  try {
    roles = normalizeContentOperatorRoles(operatorRow.roles);
    actor = validateContentOperatorActor(operatorRow.actor);
  } catch {
    fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset operator roles are invalid.");
  }
  return Object.freeze({
    operator: Object.freeze({
      id: operatorRow.id,
      provider: operatorRow.provider,
      subjectHash: operatorRow.subjectHash,
      actor,
      roles: Object.freeze(roles),
      active: operatorRow.active,
      createdAt: operatorRow.createdAt,
      updatedAt: operatorRow.updatedAt,
    }),
    assets: Object.freeze(row.assets.map(validateContentAssetIntakeRecord)),
  });
}

export class SupabaseContentAssetStore implements ContentAssetStore {
  private readonly bucket: string;

  constructor(private readonly client: SupabaseClient, bucket = bucketName()) {
    if (!BUCKET.test(bucket)) fail(503, "CONTENT_ASSET_STORE_UNAVAILABLE", "The content asset bucket is invalid.");
    this.bucket = bucket;
  }

  private async rpc(name: string, input: Record<string, unknown>) {
    const response = await this.client.rpc(name, input);
    mapRpcError(response.error);
    return rpcValue(response.data);
  }

  async loadAssets(input: { sessionDigest: string; now: number }) {
    return parseWorkbench(await this.rpc("content_asset_workbench_v1", {
      p_session_digest: input.sessionDigest,
      p_now: canonicalTime(input.now),
      p_limit: ASSET_LIMIT,
    }));
  }

  async loadAsset(input: { sessionDigest: string; assetId: string; now: number }) {
    const context = parseWorkbench(await this.rpc("content_asset_get_v1", {
      p_session_digest: input.sessionDigest,
      p_asset_id: validateContentAssetId(input.assetId),
      p_now: canonicalTime(input.now),
    }));
    if (!context || context.assets.length === 0) return null;
    if (context.assets.length !== 1) {
      fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset store returned invalid data.");
    }
    return Object.freeze({ operator: context.operator, asset: context.assets[0]! });
  }

  private async existingReceipt(sessionDigest: string, requestId: string, meaningDigest: string, now: number) {
    const data = await this.rpc("content_asset_receipt_v1", {
      p_session_digest: sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: meaningDigest,
      p_now: canonicalTime(now),
    });
    return data === null ? null : validateContentAssetIntakeRecord(data);
  }

  private async removeObjects(keys: readonly string[]) {
    await this.client.storage.from(this.bucket).remove([...keys]).catch(() => undefined);
  }

  async createAsset(input: {
    sessionDigest: string;
    requestId: string;
    meaningDigest: string;
    asset: ContentAssetIntakeRecord;
    sourceBytes: Uint8Array;
    previewBytes: Uint8Array;
    now: number;
  }) {
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(input.sessionDigest, requestId, input.meaningDigest, input.now);
    if (restored) return restored;
    const asset = validateContentAssetIntakeRecord(input.asset);
    assertStoredBytes(asset, input.sourceBytes, input.previewBytes);
    const sourceKey = `${asset.id}/source.${contentAssetSourceExtension(asset.evidence.mimeType)}`;
    const previewKey = `${asset.id}/preview.png`;
    assertStorageKey(sourceKey);
    assertStorageKey(previewKey);
    const sourceUpload = await this.client.storage.from(this.bucket).upload(sourceKey, input.sourceBytes, {
      cacheControl: "0",
      contentType: asset.evidence.mimeType,
      upsert: false,
    });
    if (sourceUpload.error) fail(503, "CONTENT_ASSET_STORAGE_FAILED", "The source object could not be stored.");
    const previewUpload = await this.client.storage.from(this.bucket).upload(previewKey, input.previewBytes, {
      cacheControl: "0",
      contentType: "image/png",
      upsert: false,
    });
    if (previewUpload.error) {
      await this.removeObjects([sourceKey]);
      fail(503, "CONTENT_ASSET_STORAGE_FAILED", "The preview object could not be stored.");
    }
    try {
      const committed = validateContentAssetIntakeRecord(await this.rpc("content_asset_commit_v1", {
        p_mode: "upload",
        p_session_digest: input.sessionDigest,
        p_request_id: requestId,
        p_meaning_digest: input.meaningDigest,
        p_asset_id: asset.id,
        p_expected_revision: null,
        p_action: null,
        p_asset: asset,
        p_source_key: sourceKey,
        p_preview_key: previewKey,
        p_now: canonicalTime(input.now),
      }));
      if (committed.id !== asset.id) await this.removeObjects([sourceKey, previewKey]);
      return committed;
    } catch (error) {
      await this.removeObjects([sourceKey, previewKey]);
      throw error;
    }
  }

  async transitionAsset(input: {
    sessionDigest: string;
    assetId: string;
    action: ContentAssetAction;
    requestId: string;
    meaningDigest: string;
    expectedRevision: number;
    note?: unknown;
    visualChecked?: unknown;
    licenseChecked?: unknown;
    now: number;
  }) {
    const assetId = validateContentAssetId(input.assetId);
    const requestId = validateContentWorkflowRequestId(input.requestId);
    assertMeaningDigest(input.meaningDigest);
    const restored = await this.existingReceipt(input.sessionDigest, requestId, input.meaningDigest, input.now);
    if (restored) return restored;
    const context = parseWorkbench(await this.rpc("content_asset_get_v1", {
      p_session_digest: input.sessionDigest,
      p_asset_id: assetId,
      p_now: canonicalTime(input.now),
    }));
    if (!context || context.assets.length !== 1) fail(404, "ASSET_NOT_FOUND", "That asset was not found.");
    const next = transitionContentAssetIntake({
      asset: context.assets[0]!,
      action: input.action,
      requestId,
      expectedRevision: input.expectedRevision,
      operator: context.operator,
      now: input.now,
      note: input.note,
      visualChecked: input.visualChecked,
      licenseChecked: input.licenseChecked,
    });
    return validateContentAssetIntakeRecord(await this.rpc("content_asset_commit_v1", {
      p_mode: "transition",
      p_session_digest: input.sessionDigest,
      p_request_id: requestId,
      p_meaning_digest: input.meaningDigest,
      p_asset_id: assetId,
      p_expected_revision: input.expectedRevision,
      p_action: input.action,
      p_asset: next,
      p_source_key: null,
      p_preview_key: null,
      p_now: canonicalTime(input.now),
    }));
  }

  async readPreview(input: { sessionDigest: string; assetId: string; now: number }) {
    const assetId = validateContentAssetId(input.assetId);
    const data = await this.rpc("content_asset_preview_v1", {
      p_session_digest: input.sessionDigest,
      p_asset_id: assetId,
      p_now: canonicalTime(input.now),
    });
    if (data === null) return null;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset preview projection is invalid.");
    }
    const row = data as Record<string, unknown>;
    const key = assertStorageKey(row.previewKey);
    if (typeof row.previewDigest !== "string" || !DIGEST.test(row.previewDigest)) {
      fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset preview projection is invalid.");
    }
    const downloaded = await this.client.storage.from(this.bucket).download(key);
    if (downloaded.error || !downloaded.data) fail(503, "CONTENT_ASSET_STORAGE_FAILED", "The asset preview is unavailable.");
    const bytes = new Uint8Array(await downloaded.data.arrayBuffer());
    if (
      bytes.byteLength < PNG_SIGNATURE.length ||
      bytes.byteLength > CONTENT_ASSET_MAX_BYTES ||
      digest(bytes) !== row.previewDigest ||
      !Buffer.from(bytes.subarray(0, PNG_SIGNATURE.length)).equals(PNG_SIGNATURE)
    ) {
      fail(500, "CONTENT_ASSET_STORE_INVALID", "The asset preview failed integrity validation.");
    }
    return Object.freeze({ bytes, digest: row.previewDigest });
  }
}

declare global {
  var vexleContentAssetStore: ContentAssetStore | undefined;
  var vexleContentAssetStoreMode: string | undefined;
}

export function getContentAssetStore(): ContentAssetStore {
  const mode = process.env.VEXLE_USE_MEMORY_DB === "1" ? "memory" : "supabase";
  if (globalThis.vexleContentAssetStore && globalThis.vexleContentAssetStoreMode === mode) {
    return globalThis.vexleContentAssetStore;
  }
  if (mode === "memory") {
    globalThis.vexleContentAssetStore = new MemoryContentAssetStore();
  } else {
    const configuration = requiredSupabaseConfiguration();
    globalThis.vexleContentAssetStore = new SupabaseContentAssetStore(createClient(configuration.url, configuration.key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    }));
  }
  globalThis.vexleContentAssetStoreMode = mode;
  return globalThis.vexleContentAssetStore;
}

export function resetContentAssetStoreForTests() {
  globalThis.vexleContentAssetStore = undefined;
  globalThis.vexleContentAssetStoreMode = undefined;
}
