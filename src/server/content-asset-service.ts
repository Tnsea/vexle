import { randomUUID } from "node:crypto";

import {
  CONTENT_ASSET_RULES_VERSION,
  ContentAssetIntakeError,
  contentAssetMeaningDigest,
  createContentAssetIntake,
  normalizeContentAssetRejectionReason,
  validateContentAssetId,
  type ContentAssetAction,
  type ContentAssetIntakeRecord,
} from "@/lib/content-asset-intake";
import { validateContentWorkflowRequestId } from "@/lib/content-release-workflow";
import {
  ContentOperatorAuthError,
  contentOperatorSessionDigest,
} from "@/server/content-operator-auth";
import { normalizeContentAssetUpload } from "@/server/content-asset-normalization";
import {
  ContentAssetStoreError,
  getContentAssetStore,
} from "@/server/content-asset-store";
import {
  ContentOperatorStoreError,
  getContentOperatorStore,
} from "@/server/content-operator-store";

export const CONTENT_ASSET_WORKBENCH_VERSION = "content-asset-workbench-v1" as const;

export class ContentAssetServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetServiceError";
  }
}

function mapServiceError(error: unknown): never {
  if (error instanceof ContentAssetServiceError) throw error;
  if (error instanceof ContentAssetStoreError || error instanceof ContentOperatorStoreError || error instanceof ContentOperatorAuthError) {
    throw new ContentAssetServiceError(error.status, error.code, error.message);
  }
  if (error instanceof ContentAssetIntakeError) {
    const status = error.code.includes("ROLE") ? 403
      : error.code.includes("NOT_FOUND") ? 404
        : error.code.includes("CONFLICT") || error.code.includes("EXISTS") ? 409
          : 400;
    throw new ContentAssetServiceError(status, error.code, error.message);
  }
  throw new ContentAssetServiceError(500, "CONTENT_ASSET_INTERNAL_ERROR", "The content asset operation could not be completed.");
}

function requiredSessionDigest(sessionToken: string | null) {
  if (!sessionToken) {
    throw new ContentAssetServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
  }
  try {
    return contentOperatorSessionDigest(sessionToken);
  } catch {
    throw new ContentAssetServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
  }
}

function projectAsset(asset: ContentAssetIntakeRecord) {
  return Object.freeze({
    ...asset,
    evidence: Object.freeze({
      ...asset.evidence,
      source: Object.freeze({
        ...asset.evidence.source,
        license: Object.freeze({ ...asset.evidence.source.license }),
      }),
    }),
    events: Object.freeze(asset.events.map((event) => Object.freeze({ ...event }))),
    previewPath: `/api/v1/ops/content/assets/${asset.id}/preview`,
  });
}

async function resolveActiveOperator(sessionDigest: string, now: number) {
  const resolved = await getContentOperatorStore().resolveSession({ sessionDigest, now });
  if (!resolved) {
    throw new ContentAssetServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
  }
  return resolved.operator;
}

export async function loadContentAssetWorkbench(sessionToken: string | null, now = Date.now()) {
  try {
    const sessionDigest = requiredSessionDigest(sessionToken);
    const workbench = await getContentAssetStore().loadAssets({ sessionDigest, now });
    if (!workbench) {
      throw new ContentAssetServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
    }
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_WORKBENCH_VERSION,
      rulesVersion: CONTENT_ASSET_RULES_VERSION,
      assets: Object.freeze(workbench.assets.map(projectAsset)),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function uploadContentAsset(input: {
  sessionToken: string | null;
  payload: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const operator = await resolveActiveOperator(sessionDigest, now);
    if (!operator.roles.includes("editor")) {
      throw new ContentAssetServiceError(403, "OPERATOR_ROLE_REQUIRED", "Editor access is required.");
    }
    const normalized = await normalizeContentAssetUpload({ payload: input.payload, now });
    const asset = createContentAssetIntake({
      id: randomUUID(),
      evidence: normalized.evidence,
      requestId: normalized.metadata.requestId,
      operator,
      now,
    });
    const meaningDigest = contentAssetMeaningDigest({
      mode: "upload",
      requestId: normalized.metadata.requestId,
      evidence: normalized.evidence,
    });
    const saved = await getContentAssetStore().createAsset({
      sessionDigest,
      requestId: normalized.metadata.requestId,
      meaningDigest,
      asset,
      sourceBytes: normalized.sourceBytes,
      previewBytes: normalized.previewBytes,
      now,
    });
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_WORKBENCH_VERSION,
      asset: projectAsset(saved),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function transitionContentAsset(input: {
  sessionToken: string | null;
  assetId: string;
  action: ContentAssetAction;
  requestId: unknown;
  expectedRevision: number;
  note?: unknown;
  visualChecked?: unknown;
  licenseChecked?: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const assetId = validateContentAssetId(input.assetId);
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const note = input.action === "reject"
      ? normalizeContentAssetRejectionReason(input.note)
      : null;
    const visualChecked = input.action === "approve" ? input.visualChecked === true : null;
    const licenseChecked = input.action === "approve" ? input.licenseChecked === true : null;
    const meaningDigest = contentAssetMeaningDigest({
      mode: "transition",
      assetId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      note,
      visualChecked,
      licenseChecked,
    });
    const saved = await getContentAssetStore().transitionAsset({
      sessionDigest,
      assetId,
      action: input.action,
      requestId,
      meaningDigest,
      expectedRevision: input.expectedRevision,
      note,
      visualChecked,
      licenseChecked,
      now,
    });
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_WORKBENCH_VERSION,
      asset: projectAsset(saved),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function readContentAssetPreview(input: {
  sessionToken: string | null;
  assetId: string;
  now?: number;
}) {
  try {
    const preview = await getContentAssetStore().readPreview({
      sessionDigest: requiredSessionDigest(input.sessionToken),
      assetId: validateContentAssetId(input.assetId),
      now: input.now ?? Date.now(),
    });
    if (!preview) {
      throw new ContentAssetServiceError(404, "ASSET_NOT_FOUND", "That asset was not found.");
    }
    return preview;
  } catch (error) {
    mapServiceError(error);
  }
}
