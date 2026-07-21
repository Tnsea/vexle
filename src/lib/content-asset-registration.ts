import { createHash } from "node:crypto";

import {
  type ContentAssetIntakeRecord,
  validateContentAssetId,
  validateContentAssetIntakeRecord,
} from "@/lib/content-asset-intake";
import {
  calculateFlagPathAssetDigest,
  assertValidFlagPathAsset,
  assertValidFlagPathAssetGeometry,
} from "@/lib/flag-assets/path-asset";
import {
  assertFlagPathAssetMatchesManifest,
} from "@/lib/flag-assets/manifest";
import {
  FLAG_PATH_ASSET_MANIFEST_VERSION,
  FLAG_PATH_ASSET_VERSION,
  type FlagPathAsset,
  type FlagPathAssetGeometry,
  type FlagPathAssetManifestEntry,
} from "@/lib/flag-assets/types";
import { stableCanonicalJson } from "@/lib/flag-model";
import {
  normalizeContentOperatorRoles,
  validateContentOperatorActor,
  validateContentWorkflowRequestId,
  type ContentOperatorProjection,
} from "@/lib/content-release-workflow";

export const CONTENT_ASSET_REGISTRATION_VERSION =
  "content-asset-registration-v1" as const;
export const CONTENT_ASSET_REGISTRATION_RULES_VERSION =
  "content-asset-registration-rules-v1" as const;
export const CONTENT_ASSET_REGISTRATION_ARTIFACT_VERSION =
  "content-asset-registration-artifact-v1" as const;
export const CONTENT_ASSET_REGISTRATION_BUNDLE_VERSION =
  "content-asset-registration-bundle-v1" as const;

export type ContentAssetRegistrationState =
  | "draft"
  | "review"
  | "approved"
  | "rejected";
export type ContentAssetRegistrationAction = "submit" | "approve" | "reject";
export type ContentAssetRegistrationEventAction =
  | "prepared"
  | "submitted"
  | "approved"
  | "rejected";

export interface ContentAssetRegistrationSourceReference {
  readonly assetId: string;
  readonly revision: number;
  readonly sourceDigest: string;
  readonly previewDigest: string;
  readonly approvedBy: string;
  readonly approvedAt: string;
}

export interface ContentAssetRegistrationEvent {
  readonly sequence: number;
  readonly requestId: string;
  readonly action: ContentAssetRegistrationEventAction;
  readonly actor: string;
  readonly at: string;
  readonly fromState: ContentAssetRegistrationState | null;
  readonly toState: ContentAssetRegistrationState;
  readonly note: string | null;
  readonly geometryChecked: boolean | null;
  readonly licenseChecked: boolean | null;
}

export interface ContentAssetRegistrationArtifact {
  readonly schemaVersion: typeof CONTENT_ASSET_REGISTRATION_ARTIFACT_VERSION;
  readonly asset: FlagPathAsset;
  readonly manifestEntry: FlagPathAssetManifestEntry;
}

export interface ContentAssetRegistrationRecord {
  readonly schemaVersion: typeof CONTENT_ASSET_REGISTRATION_VERSION;
  readonly id: string;
  readonly state: ContentAssetRegistrationState;
  readonly revision: number;
  readonly preparedBy: string;
  readonly approvedBy: string | null;
  readonly createdAt: string;
  readonly submittedAt: string | null;
  readonly approvedAt: string | null;
  readonly rejectedAt: string | null;
  readonly updatedAt: string;
  readonly source: ContentAssetRegistrationSourceReference;
  readonly geometry: FlagPathAssetGeometry;
  readonly geometryDigest: string;
  readonly artifact: ContentAssetRegistrationArtifact | null;
  readonly artifactDigest: string | null;
  readonly events: readonly ContentAssetRegistrationEvent[];
}

export interface ContentAssetRegistrationBundle {
  readonly schemaVersion: typeof CONTENT_ASSET_REGISTRATION_BUNDLE_VERSION;
  readonly registration: {
    readonly id: string;
    readonly revision: number;
    readonly source: ContentAssetRegistrationSourceReference;
  };
  readonly artifact: ContentAssetRegistrationArtifact;
  readonly artifactDigest: string;
}

const SHA256 = /^sha256:[0-9a-f]{64}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const STATES = new Set<ContentAssetRegistrationState>([
  "draft", "review", "approved", "rejected",
]);
const EVENT_ACTIONS = new Set<ContentAssetRegistrationEventAction>([
  "prepared", "submitted", "approved", "rejected",
]);

export class ContentAssetRegistrationError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetRegistrationError";
  }
}

function fail(code: string, message: string): never {
  throw new ContentAssetRegistrationError(code, message);
}

function plainRecord(value: unknown, context: string) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail("REGISTRATION_PAYLOAD_INVALID", `${context} must be a plain object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    fail("REGISTRATION_PAYLOAD_INVALID", `${context} must be a plain object.`);
  }
  return value as Record<string, unknown>;
}

function exactKeys(
  value: Record<string, unknown>,
  required: readonly string[],
  optional: readonly string[],
  context: string,
) {
  const allowed = new Set([...required, ...optional]);
  if (
    required.some((key) => !Object.prototype.hasOwnProperty.call(value, key)) ||
    Object.keys(value).some((key) => !allowed.has(key))
  ) {
    fail("REGISTRATION_PAYLOAD_INVALID", `${context} has missing or unsupported fields.`);
  }
}

function isCanonicalTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) {
    fail("REGISTRATION_TIME_INVALID", "The registration time is invalid.");
  }
  return new Date(now).toISOString();
}

function digest(value: unknown, context: string) {
  if (typeof value !== "string" || !SHA256.test(value)) {
    fail("REGISTRATION_DIGEST_INVALID", `${context} is invalid.`);
  }
  return value;
}

function sha256(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value), "utf8").digest("hex")}`;
}

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const nested of Object.values(value as Record<string, unknown>)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}

function canonicalClone<T>(value: T): T {
  return JSON.parse(stableCanonicalJson(value)) as T;
}

export function normalizeContentAssetRegistrationRejectionReason(value: unknown) {
  if (typeof value !== "string") {
    fail("REGISTRATION_REJECTION_REASON_INVALID", "A rejection reason is required.");
  }
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length < 10 || normalized.length > 500) {
    fail(
      "REGISTRATION_REJECTION_REASON_INVALID",
      "The rejection reason must be 10–500 characters.",
    );
  }
  return normalized;
}

export function normalizeFlagPathAssetGeometry(value: unknown): FlagPathAssetGeometry {
  try {
    assertValidFlagPathAssetGeometry(value);
    const cloned = canonicalClone(value) as unknown;
    assertValidFlagPathAssetGeometry(cloned);
    return deepFreeze(cloned);
  } catch (error) {
    if (error instanceof ContentAssetRegistrationError) throw error;
    fail(
      "REGISTRATION_GEOMETRY_INVALID",
      error instanceof Error ? error.message : "The registration geometry is invalid.",
    );
  }
}

export function contentAssetRegistrationGeometryDigest(value: unknown) {
  return sha256(normalizeFlagPathAssetGeometry(value));
}

function assertApprovedSource(value: unknown): ContentAssetIntakeRecord {
  let source: ContentAssetIntakeRecord;
  try {
    source = validateContentAssetIntakeRecord(value);
  } catch {
    fail("REGISTRATION_SOURCE_INVALID", "The source asset is invalid.");
  }
  if (
    source.state !== "approved" ||
    source.approvedBy === null ||
    source.approvedAt === null
  ) {
    fail("REGISTRATION_SOURCE_NOT_APPROVED", "The source asset must remain approved.");
  }
  return source;
}

function sourceReference(source: ContentAssetIntakeRecord): ContentAssetRegistrationSourceReference {
  if (!source.approvedBy || !source.approvedAt) {
    fail("REGISTRATION_SOURCE_NOT_APPROVED", "The source asset must remain approved.");
  }
  return deepFreeze({
    assetId: source.id,
    revision: source.revision,
    sourceDigest: source.evidence.sourceDigest,
    previewDigest: source.evidence.previewDigest,
    approvedBy: source.approvedBy,
    approvedAt: source.approvedAt,
  });
}

function validateSourceReference(value: unknown): ContentAssetRegistrationSourceReference {
  const source = plainRecord(value, "registration.source");
  exactKeys(source, [
    "assetId", "revision", "sourceDigest", "previewDigest", "approvedBy", "approvedAt",
  ], [], "registration.source");
  const assetId = validateContentAssetId(source.assetId);
  if (!Number.isSafeInteger(source.revision) || Number(source.revision) < 1) {
    fail("REGISTRATION_RECORD_INVALID", "The source revision is invalid.");
  }
  const approvedBy = validateContentOperatorActor(source.approvedBy);
  if (!isCanonicalTime(source.approvedAt)) {
    fail("REGISTRATION_RECORD_INVALID", "The source approval time is invalid.");
  }
  return deepFreeze({
    assetId,
    revision: Number(source.revision),
    sourceDigest: digest(source.sourceDigest, "registration.source.sourceDigest"),
    previewDigest: digest(source.previewDigest, "registration.source.previewDigest"),
    approvedBy,
    approvedAt: source.approvedAt,
  });
}

function assertSourceStillMatches(
  reference: ContentAssetRegistrationSourceReference,
  value: unknown,
) {
  const source = assertApprovedSource(value);
  if (
    source.id !== reference.assetId ||
    source.revision !== reference.revision ||
    source.evidence.sourceDigest !== reference.sourceDigest ||
    source.evidence.previewDigest !== reference.previewDigest ||
    source.approvedBy !== reference.approvedBy ||
    source.approvedAt !== reference.approvedAt
  ) {
    fail("REGISTRATION_SOURCE_CONFLICT", "The approved source asset changed; prepare a new registration.");
  }
  return source;
}

function manifestEntryFor(asset: FlagPathAsset): FlagPathAssetManifestEntry {
  return deepFreeze({
    assetId: asset.assetId,
    flagCode: asset.flagCode,
    revision: asset.revision,
    contentSha256: asset.contentSha256,
    sourceUrl: asset.source.url,
    sourceSha256: asset.source.sourceSha256,
    retrievedAt: asset.source.retrievedAt,
    licenseName: asset.source.license.name,
    reviewedAt: asset.review.reviewedAt,
  });
}

function buildArtifact(input: {
  geometry: FlagPathAssetGeometry;
  source: ContentAssetIntakeRecord;
  reviewer: string;
  reviewedAt: string;
}): ContentAssetRegistrationArtifact {
  const license = input.source.evidence.source.license;
  const assetWithoutDigest = {
    schemaVersion: FLAG_PATH_ASSET_VERSION,
    assetId: input.geometry.assetId,
    flagCode: input.geometry.flagCode,
    revision: input.geometry.revision,
    coordinateSpace: input.geometry.coordinateSpace,
    ...(input.geometry.transform ? { transform: input.geometry.transform } : {}),
    paths: input.geometry.paths,
    source: {
      url: input.source.evidence.source.url,
      publisher: input.source.evidence.source.publisher,
      retrievedAt: input.source.evidence.source.retrievedAt,
      sourceSha256: input.source.evidence.sourceDigest as `sha256:${string}`,
      license: {
        name: license.name,
        ...(license.spdxId ? { spdxId: license.spdxId } : {}),
        ...(license.url ? { url: license.url } : {}),
        ...(license.notice ? { notice: license.notice } : {}),
      },
    },
    review: {
      status: "approved" as const,
      reviewedAt: input.reviewedAt.slice(0, 10),
      reviewer: input.reviewer,
      geometryChecked: true as const,
      licenseChecked: true as const,
    },
    contentSha256: `sha256:${"0".repeat(64)}`,
  } satisfies FlagPathAsset;
  const asset = deepFreeze({
    ...assetWithoutDigest,
    contentSha256: calculateFlagPathAssetDigest(assetWithoutDigest),
  });
  assertValidFlagPathAsset(asset);
  const manifestEntry = manifestEntryFor(asset);
  assertFlagPathAssetMatchesManifest(asset, {
    schemaVersion: FLAG_PATH_ASSET_MANIFEST_VERSION,
    entries: [manifestEntry],
  });
  return deepFreeze({
    schemaVersion: CONTENT_ASSET_REGISTRATION_ARTIFACT_VERSION,
    asset,
    manifestEntry,
  });
}

export function contentAssetRegistrationArtifactDigest(value: unknown) {
  return sha256(validateContentAssetRegistrationArtifact(value));
}

export function validateContentAssetRegistrationArtifact(
  value: unknown,
): ContentAssetRegistrationArtifact {
  const artifact = plainRecord(value, "registration.artifact");
  exactKeys(artifact, ["schemaVersion", "asset", "manifestEntry"], [], "registration.artifact");
  if (artifact.schemaVersion !== CONTENT_ASSET_REGISTRATION_ARTIFACT_VERSION) {
    fail("REGISTRATION_ARTIFACT_INVALID", "The registration artifact schema is invalid.");
  }
  try {
    assertValidFlagPathAsset(artifact.asset);
    assertFlagPathAssetMatchesManifest(artifact.asset, {
      schemaVersion: FLAG_PATH_ASSET_MANIFEST_VERSION,
      entries: [artifact.manifestEntry],
    });
  } catch {
    fail("REGISTRATION_ARTIFACT_INVALID", "The registration asset and manifest do not agree.");
  }
  return deepFreeze(canonicalClone(value) as ContentAssetRegistrationArtifact);
}

function registrationEvent(value: unknown, index: number): ContentAssetRegistrationEvent {
  const event = plainRecord(value, `registration.events[${index}]`);
  exactKeys(event, [
    "sequence", "requestId", "action", "actor", "at", "fromState", "toState", "note",
    "geometryChecked", "licenseChecked",
  ], [], `registration.events[${index}]`);
  if (
    event.sequence !== index + 1 ||
    typeof event.action !== "string" ||
    !EVENT_ACTIONS.has(event.action as ContentAssetRegistrationEventAction) ||
    !isCanonicalTime(event.at) ||
    (event.fromState !== null && !STATES.has(event.fromState as ContentAssetRegistrationState)) ||
    !STATES.has(event.toState as ContentAssetRegistrationState) ||
    (event.note !== null && typeof event.note !== "string") ||
    ![null, true, false].includes(event.geometryChecked as boolean | null) ||
    ![null, true, false].includes(event.licenseChecked as boolean | null)
  ) {
    fail("REGISTRATION_RECORD_INVALID", "A registration event is invalid.");
  }
  return deepFreeze({
    sequence: index + 1,
    requestId: validateContentWorkflowRequestId(event.requestId),
    action: event.action as ContentAssetRegistrationEventAction,
    actor: validateContentOperatorActor(event.actor),
    at: event.at,
    fromState: event.fromState as ContentAssetRegistrationState | null,
    toState: event.toState as ContentAssetRegistrationState,
    note: event.note as string | null,
    geometryChecked: event.geometryChecked as boolean | null,
    licenseChecked: event.licenseChecked as boolean | null,
  });
}

export function validateContentAssetRegistrationRecord(
  value: unknown,
): ContentAssetRegistrationRecord {
  const record = plainRecord(value, "registration");
  exactKeys(record, [
    "schemaVersion", "id", "state", "revision", "preparedBy", "approvedBy", "createdAt",
    "submittedAt", "approvedAt", "rejectedAt", "updatedAt", "source", "geometry",
    "geometryDigest", "artifact", "artifactDigest", "events",
  ], [], "registration");
  if (record.schemaVersion !== CONTENT_ASSET_REGISTRATION_VERSION) {
    fail("REGISTRATION_RECORD_INVALID", "The registration schema is invalid.");
  }
  if (typeof record.id !== "string" || !UUID.test(record.id)) {
    fail("REGISTRATION_RECORD_INVALID", "The registration ID is invalid.");
  }
  if (typeof record.state !== "string" || !STATES.has(record.state as ContentAssetRegistrationState)) {
    fail("REGISTRATION_RECORD_INVALID", "The registration state is invalid.");
  }
  if (!Array.isArray(record.events) || record.events.length < 1 || record.revision !== record.events.length) {
    fail("REGISTRATION_RECORD_INVALID", "The registration revision is invalid.");
  }
  const preparedBy = validateContentOperatorActor(record.preparedBy);
  const approvedBy = record.approvedBy === null ? null : validateContentOperatorActor(record.approvedBy);
  const times = ["createdAt", "updatedAt"] as const;
  for (const key of times) {
    if (!isCanonicalTime(record[key])) fail("REGISTRATION_RECORD_INVALID", `The ${key} time is invalid.`);
  }
  for (const key of ["submittedAt", "approvedAt", "rejectedAt"] as const) {
    if (record[key] !== null && !isCanonicalTime(record[key])) {
      fail("REGISTRATION_RECORD_INVALID", `The ${key} time is invalid.`);
    }
  }
  const source = validateSourceReference(record.source);
  const geometry = normalizeFlagPathAssetGeometry(record.geometry);
  const geometryDigest = digest(record.geometryDigest, "registration.geometryDigest");
  if (geometryDigest !== contentAssetRegistrationGeometryDigest(geometry)) {
    fail("REGISTRATION_RECORD_INVALID", "The geometry digest does not match the candidate.");
  }
  const events = Object.freeze(record.events.map(registrationEvent));
  const state = record.state as ContentAssetRegistrationState;
  const submitted = events.find((event) => event.action === "submitted") ?? null;
  const approval = events.find((event) => event.action === "approved") ?? null;
  const rejection = events.find((event) => event.action === "rejected") ?? null;
  const eventsValid = events.every((event, index) => {
    if (index === 0) {
      return event.action === "prepared" && event.fromState === null && event.toState === "draft" &&
        event.actor === preparedBy && event.note === null && event.geometryChecked === null &&
        event.licenseChecked === null;
    }
    if (event.fromState !== events[index - 1]?.toState || event.at <= events[index - 1]!.at) return false;
    if (event.action === "submitted") {
      return event.fromState === "draft" && event.toState === "review" && event.actor === preparedBy &&
        event.note === null && event.geometryChecked === null && event.licenseChecked === null;
    }
    if (event.action === "approved") {
      return event.fromState === "review" && event.toState === "approved" && event.actor !== preparedBy &&
        event.note === null && event.geometryChecked === true && event.licenseChecked === true;
    }
    if (event.action === "rejected") {
      return (event.fromState === "review" || event.fromState === "approved") &&
        event.toState === "rejected" && event.actor !== preparedBy &&
        typeof event.note === "string" &&
        event.note === event.note.trim().replace(/\s+/g, " ") &&
        event.note.length >= 10 && event.note.length <= 500 &&
        event.geometryChecked === null && event.licenseChecked === null;
    }
    return false;
  });
  if (!eventsValid || events[0]?.at !== record.createdAt || events.at(-1)?.at !== record.updatedAt) {
    fail("REGISTRATION_RECORD_INVALID", "The registration event history is invalid.");
  }
  const lifecycleValid =
    (state === "draft" && !submitted && !approval && !rejection && record.submittedAt === null && record.approvedAt === null && record.rejectedAt === null) ||
    (state === "review" && submitted && !approval && !rejection && record.submittedAt === submitted.at && record.approvedAt === null && record.rejectedAt === null) ||
    (state === "approved" && submitted && approval && !rejection && record.submittedAt === submitted.at && record.approvedAt === approval.at && record.rejectedAt === null && approvedBy === approval.actor) ||
    (state === "rejected" && rejection && record.rejectedAt === rejection.at && record.submittedAt === submitted?.at && (approval ? record.approvedAt === approval.at && approvedBy === approval.actor : record.approvedAt === null && approvedBy === null));
  if (!lifecycleValid) fail("REGISTRATION_RECORD_INVALID", "The registration lifecycle is invalid.");

  let artifact: ContentAssetRegistrationArtifact | null = null;
  let artifactDigest: string | null = null;
  if (record.artifact !== null || record.artifactDigest !== null) {
    if (record.artifact === null || record.artifactDigest === null || !approval) {
      fail("REGISTRATION_RECORD_INVALID", "The registration artifact lifecycle is invalid.");
    }
    artifact = validateContentAssetRegistrationArtifact(record.artifact);
    artifactDigest = digest(record.artifactDigest, "registration.artifactDigest");
    if (
      artifactDigest !== contentAssetRegistrationArtifactDigest(artifact) ||
      artifact.asset.assetId !== geometry.assetId ||
      artifact.asset.flagCode !== geometry.flagCode ||
      artifact.asset.revision !== geometry.revision ||
      artifact.asset.review.reviewer !== approval.actor ||
      artifact.asset.review.reviewedAt !== approval.at.slice(0, 10) ||
      artifact.asset.source.sourceSha256 !== source.sourceDigest
    ) {
      fail("REGISTRATION_RECORD_INVALID", "The approved artifact does not match its workflow.");
    }
  } else if (approval) {
    fail("REGISTRATION_RECORD_INVALID", "The approved registration artifact is missing.");
  }
  return deepFreeze({
    schemaVersion: CONTENT_ASSET_REGISTRATION_VERSION,
    id: record.id,
    state,
    revision: events.length,
    preparedBy,
    approvedBy,
    createdAt: record.createdAt as string,
    submittedAt: record.submittedAt as string | null,
    approvedAt: record.approvedAt as string | null,
    rejectedAt: record.rejectedAt as string | null,
    updatedAt: record.updatedAt as string,
    source,
    geometry,
    geometryDigest,
    artifact,
    artifactDigest,
    events,
  });
}

export function copyContentAssetRegistration(
  value: ContentAssetRegistrationRecord,
) {
  return validateContentAssetRegistrationRecord(canonicalClone(value));
}

export function createContentAssetRegistration(input: {
  id: string;
  sourceAsset: unknown;
  geometry: unknown;
  requestId: unknown;
  operator: ContentOperatorProjection;
  now: number;
}) {
  const source = assertApprovedSource(input.sourceAsset);
  const geometry = normalizeFlagPathAssetGeometry(input.geometry);
  const roles = normalizeContentOperatorRoles(input.operator.roles);
  const actor = validateContentOperatorActor(input.operator.actor);
  const requestId = validateContentWorkflowRequestId(input.requestId);
  const at = canonicalTime(input.now);
  if (!roles.includes("editor")) fail("OPERATOR_ROLE_REQUIRED", "Editor access is required.");
  if (typeof input.id !== "string" || !UUID.test(input.id)) {
    fail("REGISTRATION_ID_INVALID", "The registration ID is invalid.");
  }
  if (geometry.flagCode !== source.evidence.flagCode) {
    fail("REGISTRATION_SOURCE_MISMATCH", "The candidate flag does not match its approved source.");
  }
  if (Date.parse(source.approvedAt!) >= input.now) {
    fail("REGISTRATION_TIME_INVALID", "The registration must follow source approval.");
  }
  return validateContentAssetRegistrationRecord({
    schemaVersion: CONTENT_ASSET_REGISTRATION_VERSION,
    id: input.id,
    state: "draft",
    revision: 1,
    preparedBy: actor,
    approvedBy: null,
    createdAt: at,
    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    updatedAt: at,
    source: sourceReference(source),
    geometry,
    geometryDigest: contentAssetRegistrationGeometryDigest(geometry),
    artifact: null,
    artifactDigest: null,
    events: [{
      sequence: 1,
      requestId,
      action: "prepared",
      actor,
      at,
      fromState: null,
      toState: "draft",
      note: null,
      geometryChecked: null,
      licenseChecked: null,
    }],
  });
}

export function transitionContentAssetRegistration(input: {
  registration: ContentAssetRegistrationRecord;
  sourceAsset: unknown;
  action: ContentAssetRegistrationAction;
  requestId: unknown;
  expectedRevision: number;
  operator: ContentOperatorProjection;
  now: number;
  note?: unknown;
  geometryChecked?: unknown;
  licenseChecked?: unknown;
}) {
  const registration = validateContentAssetRegistrationRecord(input.registration);
  const source = assertSourceStillMatches(registration.source, input.sourceAsset);
  const requestId = validateContentWorkflowRequestId(input.requestId);
  const actor = validateContentOperatorActor(input.operator.actor);
  const roles = normalizeContentOperatorRoles(input.operator.roles);
  if (input.expectedRevision !== registration.revision) {
    fail("REGISTRATION_REVISION_CONFLICT", "The registration changed; refresh and try again.");
  }
  const at = canonicalTime(input.now);
  if (at <= registration.updatedAt) {
    fail("REGISTRATION_TIME_INVALID", "The registration time must move forward.");
  }
  let state: ContentAssetRegistrationState;
  let eventAction: ContentAssetRegistrationEventAction;
  let note: string | null = null;
  let geometryChecked: boolean | null = null;
  let licenseChecked: boolean | null = null;
  let approvedBy = registration.approvedBy;
  let submittedAt = registration.submittedAt;
  let approvedAt = registration.approvedAt;
  let rejectedAt = registration.rejectedAt;
  let artifact = registration.artifact;
  let artifactDigest = registration.artifactDigest;
  if (input.action === "submit") {
    if (!roles.includes("editor")) fail("OPERATOR_ROLE_REQUIRED", "Editor access is required.");
    if (registration.state !== "draft" || registration.preparedBy !== actor) {
      fail("REGISTRATION_TRANSITION_INVALID", "Only the preparer can submit this registration.");
    }
    state = "review";
    eventAction = "submitted";
    submittedAt = at;
  } else if (input.action === "approve") {
    if (!roles.includes("reviewer")) fail("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
    if (registration.state !== "review" || registration.preparedBy === actor) {
      fail("REGISTRATION_TRANSITION_INVALID", "An independent reviewer is required.");
    }
    if (input.geometryChecked !== true || input.licenseChecked !== true) {
      fail("REGISTRATION_REVIEW_CHECKS_REQUIRED", "Geometry and licence checks are both required.");
    }
    state = "approved";
    eventAction = "approved";
    geometryChecked = true;
    licenseChecked = true;
    approvedBy = actor;
    approvedAt = at;
    artifact = buildArtifact({ geometry: registration.geometry, source, reviewer: actor, reviewedAt: at });
    artifactDigest = contentAssetRegistrationArtifactDigest(artifact);
  } else if (input.action === "reject") {
    if (!roles.includes("reviewer")) fail("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
    if (!new Set<ContentAssetRegistrationState>(["review", "approved"]).has(registration.state) || registration.preparedBy === actor) {
      fail("REGISTRATION_TRANSITION_INVALID", "An independent reviewer is required.");
    }
    state = "rejected";
    eventAction = "rejected";
    note = normalizeContentAssetRegistrationRejectionReason(input.note);
    rejectedAt = at;
  } else {
    fail("REGISTRATION_ACTION_INVALID", "The registration action is invalid.");
  }
  return validateContentAssetRegistrationRecord({
    ...registration,
    state,
    revision: registration.revision + 1,
    approvedBy,
    submittedAt,
    approvedAt,
    rejectedAt,
    updatedAt: at,
    artifact,
    artifactDigest,
    events: [...registration.events, {
      sequence: registration.revision + 1,
      requestId,
      action: eventAction,
      actor,
      at,
      fromState: registration.state,
      toState: state,
      note,
      geometryChecked,
      licenseChecked,
    }],
  });
}

export function contentAssetRegistrationMeaningDigest(value: unknown) {
  return sha256(value);
}

export function contentAssetRegistrationBundle(
  value: ContentAssetRegistrationRecord,
): ContentAssetRegistrationBundle {
  const registration = validateContentAssetRegistrationRecord(value);
  if (
    registration.state !== "approved" ||
    !registration.artifact ||
    !registration.artifactDigest
  ) {
    fail("REGISTRATION_NOT_APPROVED", "Only an approved registration has a repository bundle.");
  }
  return deepFreeze({
    schemaVersion: CONTENT_ASSET_REGISTRATION_BUNDLE_VERSION,
    registration: {
      id: registration.id,
      revision: registration.revision,
      source: registration.source,
    },
    artifact: registration.artifact,
    artifactDigest: registration.artifactDigest,
  });
}

export function parseContentAssetRegistrationBundle(value: unknown): ContentAssetRegistrationBundle {
  const bundle = plainRecord(value, "bundle");
  exactKeys(bundle, ["schemaVersion", "registration", "artifact", "artifactDigest"], [], "bundle");
  if (bundle.schemaVersion !== CONTENT_ASSET_REGISTRATION_BUNDLE_VERSION) {
    fail("REGISTRATION_BUNDLE_INVALID", "The repository bundle schema is invalid.");
  }
  const registration = plainRecord(bundle.registration, "bundle.registration");
  exactKeys(registration, ["id", "revision", "source"], [], "bundle.registration");
  if (
    typeof registration.id !== "string" || !UUID.test(registration.id) ||
    !Number.isSafeInteger(registration.revision) || Number(registration.revision) < 3
  ) {
    fail("REGISTRATION_BUNDLE_INVALID", "The bundle registration identity is invalid.");
  }
  const source = validateSourceReference(registration.source);
  const artifact = validateContentAssetRegistrationArtifact(bundle.artifact);
  const artifactDigest = digest(bundle.artifactDigest, "bundle.artifactDigest");
  if (
    artifactDigest !== contentAssetRegistrationArtifactDigest(artifact) ||
    artifact.asset.source.sourceSha256 !== source.sourceDigest
  ) {
    fail("REGISTRATION_BUNDLE_INVALID", "The bundle digest or source binding is invalid.");
  }
  return deepFreeze({
    schemaVersion: CONTENT_ASSET_REGISTRATION_BUNDLE_VERSION,
    registration: {
      id: registration.id,
      revision: Number(registration.revision),
      source,
    },
    artifact,
    artifactDigest,
  });
}
