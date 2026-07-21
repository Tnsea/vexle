import { randomUUID } from "node:crypto";

import {
  CONTENT_ASSET_REGISTRATION_RULES_VERSION,
  ContentAssetRegistrationError,
  contentAssetRegistrationBundle,
  contentAssetRegistrationGeometryDigest,
  contentAssetRegistrationMeaningDigest,
  createContentAssetRegistration,
  normalizeContentAssetRegistrationRejectionReason,
  transitionContentAssetRegistration,
  type ContentAssetRegistrationAction,
  type ContentAssetRegistrationRecord,
} from "@/lib/content-asset-registration";
import { FLAG_PATH_ASSET_MANIFEST_V1 } from "@/lib/flag-assets/manifest";
import {
  validateContentAssetId,
  type ContentAssetIntakeRecord,
} from "@/lib/content-asset-intake";
import { validateContentWorkflowRequestId } from "@/lib/content-release-workflow";
import {
  ContentOperatorAuthError,
  contentOperatorSessionDigest,
} from "@/server/content-operator-auth";
import {
  ContentAssetStoreError,
  getContentAssetStore,
} from "@/server/content-asset-store";
import {
  ContentAssetRegistrationStoreError,
  getContentAssetRegistrationStore,
} from "@/server/content-asset-registration-store";
import { renderContentAssetRegistrationPreview } from "@/server/content-asset-registration-preview";
import { ContentOperatorStoreError } from "@/server/content-operator-store";

export const CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION =
  "content-asset-registration-workbench-v1" as const;

export class ContentAssetRegistrationServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetRegistrationServiceError";
  }
}

function mapServiceError(error: unknown): never {
  if (error instanceof ContentAssetRegistrationServiceError) throw error;
  if (
    error instanceof ContentAssetRegistrationStoreError ||
    error instanceof ContentAssetStoreError ||
    error instanceof ContentOperatorStoreError ||
    error instanceof ContentOperatorAuthError
  ) {
    throw new ContentAssetRegistrationServiceError(error.status, error.code, error.message);
  }
  if (error instanceof ContentAssetRegistrationError) {
    const status = error.code.includes("ROLE") ? 403
      : error.code.includes("NOT_FOUND") ? 404
        : error.code.includes("CONFLICT") || error.code.includes("EXISTS") || error.code.includes("NOT_APPROVED") ? 409
          : 400;
    throw new ContentAssetRegistrationServiceError(status, error.code, error.message);
  }
  throw new ContentAssetRegistrationServiceError(
    500,
    "CONTENT_ASSET_REGISTRATION_INTERNAL_ERROR",
    "The content asset registration could not be completed.",
  );
}

function requiredSessionDigest(sessionToken: string | null) {
  if (!sessionToken) {
    throw new ContentAssetRegistrationServiceError(
      401,
      "CONTENT_OPERATOR_AUTH_REQUIRED",
      "Operator authentication is required.",
    );
  }
  try {
    return contentOperatorSessionDigest(sessionToken);
  } catch {
    throw new ContentAssetRegistrationServiceError(
      401,
      "CONTENT_OPERATOR_AUTH_REQUIRED",
      "Operator authentication is required.",
    );
  }
}

function sourceStatus(
  registration: ContentAssetRegistrationRecord,
  source: ContentAssetIntakeRecord | undefined,
) {
  if (!source) return "missing" as const;
  if (
    source.state !== "approved" ||
    source.revision !== registration.source.revision ||
    source.evidence.sourceDigest !== registration.source.sourceDigest ||
    source.evidence.previewDigest !== registration.source.previewDigest ||
    source.approvedBy !== registration.source.approvedBy ||
    source.approvedAt !== registration.source.approvedAt
  ) {
    return "withdrawn" as const;
  }
  return "approved" as const;
}

function repositoryStatus(registration: ContentAssetRegistrationRecord) {
  if (registration.state !== "approved" || !registration.artifact) return "pending" as const;
  const asset = registration.artifact.asset;
  const byAsset = FLAG_PATH_ASSET_MANIFEST_V1.entries.find((entry) => entry.assetId === asset.assetId);
  const flagEntries = FLAG_PATH_ASSET_MANIFEST_V1.entries.filter((entry) => entry.flagCode === asset.flagCode);
  if (
    byAsset &&
    byAsset.flagCode === asset.flagCode &&
    byAsset.revision === asset.revision &&
    byAsset.contentSha256 === asset.contentSha256 &&
    byAsset.sourceSha256 === asset.source.sourceSha256
  ) {
    return "registered" as const;
  }
  if (!byAsset && flagEntries.every((entry) => entry.revision < asset.revision)) return "ready" as const;
  return "conflict" as const;
}

function projectRegistration(
  registration: ContentAssetRegistrationRecord,
  source: ContentAssetIntakeRecord | undefined,
) {
  return Object.freeze({
    id: registration.id,
    state: registration.state,
    revision: registration.revision,
    preparedBy: registration.preparedBy,
    approvedBy: registration.approvedBy,
    createdAt: registration.createdAt,
    submittedAt: registration.submittedAt,
    approvedAt: registration.approvedAt,
    rejectedAt: registration.rejectedAt,
    updatedAt: registration.updatedAt,
    source: registration.source,
    flagCode: registration.geometry.flagCode,
    assetId: registration.geometry.assetId,
    assetRevision: registration.geometry.revision,
    pathCount: registration.geometry.paths.length,
    geometryDigest: registration.geometryDigest,
    artifactDigest: registration.artifactDigest,
    sourceStatus: sourceStatus(registration, source),
    repositoryStatus: repositoryStatus(registration),
    sourcePreviewPath: `/api/v1/ops/content/assets/${registration.source.assetId}/preview`,
    previewPath: `/api/v1/ops/content/registrations/${registration.id}/preview`,
    bundlePath: registration.state === "approved"
      ? `/api/v1/ops/content/registrations/${registration.id}/bundle`
      : null,
    events: Object.freeze(registration.events.map((event) => Object.freeze({ ...event }))),
  });
}

async function exactSource(input: {
  sessionDigest: string;
  registration: ContentAssetRegistrationRecord;
  now: number;
}) {
  const loaded = await getContentAssetStore().loadAsset({
    sessionDigest: input.sessionDigest,
    assetId: input.registration.source.assetId,
    now: input.now,
  });
  if (!loaded || sourceStatus(input.registration, loaded.asset) !== "approved") {
    throw new ContentAssetRegistrationServiceError(
      409,
      "REGISTRATION_SOURCE_CONFLICT",
      "The approved source asset changed; prepare a new registration.",
    );
  }
  return loaded.asset;
}

export async function loadContentAssetRegistrationWorkbench(
  sessionToken: string | null,
  now = Date.now(),
) {
  try {
    const sessionDigest = requiredSessionDigest(sessionToken);
    const workbench = await getContentAssetRegistrationStore().loadRegistrations({ sessionDigest, now });
    if (!workbench) {
      throw new ContentAssetRegistrationServiceError(
        401,
        "CONTENT_OPERATOR_AUTH_REQUIRED",
        "Operator authentication is required.",
      );
    }
    const sourceIds = [...new Set(workbench.registrations.map((registration) => registration.source.assetId))];
    const sourceRows = await Promise.all(sourceIds.map(async (assetId) => ({
      assetId,
      loaded: await getContentAssetStore().loadAsset({ sessionDigest, assetId, now }),
    })));
    const sources = new Map(sourceRows.flatMap(({ assetId, loaded }) =>
      loaded ? [[assetId, loaded.asset] as const] : []));
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION,
      rulesVersion: CONTENT_ASSET_REGISTRATION_RULES_VERSION,
      registrations: Object.freeze(workbench.registrations.map((registration) =>
        projectRegistration(registration, sources.get(registration.source.assetId)))),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function prepareContentAssetRegistration(input: {
  sessionToken: string | null;
  sourceAssetId: unknown;
  expectedSourceRevision: unknown;
  geometry: unknown;
  requestId: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const sourceAssetId = validateContentAssetId(input.sourceAssetId);
    if (!Number.isSafeInteger(input.expectedSourceRevision) || Number(input.expectedSourceRevision) < 1) {
      throw new ContentAssetRegistrationServiceError(
        400,
        "REGISTRATION_SOURCE_REVISION_INVALID",
        "The source revision is invalid.",
      );
    }
    const geometryDigest = contentAssetRegistrationGeometryDigest(input.geometry);
    const digest = contentAssetRegistrationMeaningDigest({
      mode: "prepare",
      requestId,
      sourceAssetId,
      expectedSourceRevision: input.expectedSourceRevision,
      geometryDigest,
    });
    const restored = await getContentAssetRegistrationStore().restoreReceipt({
      sessionDigest,
      requestId,
      meaningDigest: digest,
      now,
    });
    if (restored) {
      const source = await getContentAssetStore().loadAsset({ sessionDigest, assetId: restored.source.assetId, now });
      return Object.freeze({
        schemaVersion: CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION,
        registration: projectRegistration(restored, source?.asset),
      });
    }
    const loaded = await getContentAssetStore().loadAsset({ sessionDigest, assetId: sourceAssetId, now });
    if (!loaded) {
      throw new ContentAssetRegistrationServiceError(404, "ASSET_NOT_FOUND", "The source asset was not found.");
    }
    if (loaded.asset.revision !== input.expectedSourceRevision) {
      throw new ContentAssetRegistrationServiceError(
        409,
        "REGISTRATION_SOURCE_CONFLICT",
        "The source asset changed; refresh and try again.",
      );
    }
    const registration = createContentAssetRegistration({
      id: randomUUID(),
      sourceAsset: loaded.asset,
      geometry: input.geometry,
      requestId,
      operator: loaded.operator,
      now,
    });
    const saved = await getContentAssetRegistrationStore().createRegistration({
      sessionDigest,
      requestId,
      meaningDigest: digest,
      registration,
      now,
    });
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION,
      registration: projectRegistration(saved, loaded.asset),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function transitionContentAssetRegistrationService(input: {
  sessionToken: string | null;
  registrationId: string;
  action: ContentAssetRegistrationAction;
  requestId: unknown;
  expectedRevision: number;
  note?: unknown;
  geometryChecked?: unknown;
  licenseChecked?: unknown;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const requestId = validateContentWorkflowRequestId(input.requestId);
    const note = input.action === "reject"
      ? normalizeContentAssetRegistrationRejectionReason(input.note)
      : null;
    const geometryChecked = input.action === "approve" ? input.geometryChecked === true : null;
    const licenseChecked = input.action === "approve" ? input.licenseChecked === true : null;
    const digest = contentAssetRegistrationMeaningDigest({
      mode: "transition",
      registrationId: input.registrationId,
      action: input.action,
      expectedRevision: input.expectedRevision,
      note,
      geometryChecked,
      licenseChecked,
    });
    const restored = await getContentAssetRegistrationStore().restoreReceipt({
      sessionDigest,
      requestId,
      meaningDigest: digest,
      now,
    });
    if (restored) {
      const source = await getContentAssetStore().loadAsset({ sessionDigest, assetId: restored.source.assetId, now });
      return Object.freeze({
        schemaVersion: CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION,
        registration: projectRegistration(restored, source?.asset),
      });
    }
    const loaded = await getContentAssetRegistrationStore().loadRegistration({
      sessionDigest,
      registrationId: input.registrationId,
      now,
    });
    if (!loaded) {
      throw new ContentAssetRegistrationServiceError(
        404,
        "REGISTRATION_NOT_FOUND",
        "That registration was not found.",
      );
    }
    const source = await exactSource({ sessionDigest, registration: loaded.registration, now });
    const next = transitionContentAssetRegistration({
      registration: loaded.registration,
      sourceAsset: source,
      action: input.action,
      requestId,
      expectedRevision: input.expectedRevision,
      operator: loaded.operator,
      now,
      note,
      geometryChecked,
      licenseChecked,
    });
    const saved = await getContentAssetRegistrationStore().transitionRegistration({
      sessionDigest,
      requestId,
      meaningDigest: digest,
      expectedRevision: input.expectedRevision,
      registration: next,
      now,
    });
    return Object.freeze({
      schemaVersion: CONTENT_ASSET_REGISTRATION_WORKBENCH_VERSION,
      registration: projectRegistration(saved, source),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function readContentAssetRegistrationPreview(input: {
  sessionToken: string | null;
  registrationId: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const loaded = await getContentAssetRegistrationStore().loadRegistration({
      sessionDigest,
      registrationId: input.registrationId,
      now,
    });
    if (!loaded) {
      throw new ContentAssetRegistrationServiceError(404, "REGISTRATION_NOT_FOUND", "That registration was not found.");
    }
    await exactSource({ sessionDigest, registration: loaded.registration, now });
    return Object.freeze({
      bytes: await renderContentAssetRegistrationPreview(loaded.registration.geometry),
      geometryDigest: loaded.registration.geometryDigest,
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function readContentAssetRegistrationBundle(input: {
  sessionToken: string | null;
  registrationId: string;
  now?: number;
}) {
  const now = input.now ?? Date.now();
  try {
    const sessionDigest = requiredSessionDigest(input.sessionToken);
    const loaded = await getContentAssetRegistrationStore().loadRegistration({
      sessionDigest,
      registrationId: input.registrationId,
      now,
    });
    if (!loaded) {
      throw new ContentAssetRegistrationServiceError(404, "REGISTRATION_NOT_FOUND", "That registration was not found.");
    }
    await exactSource({ sessionDigest, registration: loaded.registration, now });
    return contentAssetRegistrationBundle(loaded.registration);
  } catch (error) {
    mapServiceError(error);
  }
}
