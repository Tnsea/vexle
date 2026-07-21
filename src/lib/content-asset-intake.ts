import { createHash } from "node:crypto";

import { stableCanonicalJson } from "@/lib/flag-model";
import {
  validateContentOperatorActor,
  validateContentWorkflowRequestId,
  type ContentOperatorProjection,
} from "@/lib/content-release-workflow";

export const CONTENT_ASSET_INTAKE_VERSION = "content-asset-intake-v1" as const;
export const CONTENT_ASSET_RULES_VERSION = "content-asset-rules-v1" as const;
export const CONTENT_ASSET_PURPOSE = "flag-source-reference" as const;
export const CONTENT_ASSET_MIME_TYPES = ["image/png", "image/svg+xml"] as const;
export const CONTENT_ASSET_MAX_BYTES = 1_048_576;
export const CONTENT_ASSET_MAX_PIXELS = 16_000_000;
export const CONTENT_ASSET_MAX_DIMENSION = 4_096;
export const CONTENT_ASSET_PREVIEW_WIDTH = 960;
export const CONTENT_ASSET_PREVIEW_HEIGHT = 576;

export type ContentAssetMimeType = typeof CONTENT_ASSET_MIME_TYPES[number];
export type ContentAssetState = "draft" | "review" | "approved" | "rejected";
export type ContentAssetAction = "submit" | "approve" | "reject";
export type ContentAssetEventAction = "uploaded" | "submitted" | "approved" | "rejected";

export interface ContentAssetLicenseEvidence {
  readonly name: string;
  readonly spdxId: string | null;
  readonly url: string | null;
  readonly notice: string | null;
}

export interface ContentAssetSourceEvidence {
  readonly url: string;
  readonly publisher: string;
  readonly retrievedAt: string;
  readonly license: ContentAssetLicenseEvidence;
}

export interface ContentAssetBinaryEvidence {
  readonly purpose: typeof CONTENT_ASSET_PURPOSE;
  readonly flagCode: string;
  readonly title: string;
  readonly filename: string;
  readonly mimeType: ContentAssetMimeType;
  readonly byteSize: number;
  readonly width: number;
  readonly height: number;
  readonly sourceDigest: string;
  readonly previewDigest: string;
  readonly previewByteSize: number;
  readonly source: ContentAssetSourceEvidence;
}

export interface ContentAssetEvent {
  readonly sequence: number;
  readonly requestId: string;
  readonly action: ContentAssetEventAction;
  readonly actor: string;
  readonly at: string;
  readonly fromState: ContentAssetState | null;
  readonly toState: ContentAssetState;
  readonly note: string | null;
  readonly visualChecked: boolean | null;
  readonly licenseChecked: boolean | null;
}

export interface ContentAssetIntakeRecord {
  readonly schemaVersion: typeof CONTENT_ASSET_INTAKE_VERSION;
  readonly id: string;
  readonly state: ContentAssetState;
  readonly revision: number;
  readonly uploader: string;
  readonly approvedBy: string | null;
  readonly createdAt: string;
  readonly submittedAt: string | null;
  readonly approvedAt: string | null;
  readonly rejectedAt: string | null;
  readonly updatedAt: string;
  readonly evidence: ContentAssetBinaryEvidence;
  readonly events: readonly ContentAssetEvent[];
}

export interface ContentAssetUploadMetadata {
  readonly requestId: string;
  readonly purpose: typeof CONTENT_ASSET_PURPOSE;
  readonly flagCode: string;
  readonly title: string;
  readonly filename: string;
  readonly mimeType: ContentAssetMimeType;
  readonly sourceUrl: string;
  readonly publisher: string;
  readonly retrievedAt: string;
  readonly licenseName: string;
  readonly licenseSpdxId: string | null;
  readonly licenseUrl: string | null;
  readonly licenseNotice: string | null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const FLAG_CODE = /^[a-z]{2}$/;
const FILENAME = /^[A-Za-z0-9][A-Za-z0-9._ -]{0,119}$/;
const SPDX_ID = /^[A-Za-z0-9][A-Za-z0-9.+-]{0,63}$/;
const SHA256 = /^sha256:[0-9a-f]{64}$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const VALID_STATES = new Set<ContentAssetState>(["draft", "review", "approved", "rejected"]);
const VALID_EVENT_ACTIONS = new Set<ContentAssetEventAction>(["uploaded", "submitted", "approved", "rejected"]);

export class ContentAssetIntakeError extends Error {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentAssetIntakeError";
  }
}

function fail(code: string, message: string): never {
  throw new ContentAssetIntakeError(code, message);
}

function plainRecord(value: unknown, context: string) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    fail("ASSET_PAYLOAD_INVALID", `${context} must be an object.`);
  }
  const prototype = Object.getPrototypeOf(value);
  if (prototype !== Object.prototype && prototype !== null) {
    fail("ASSET_PAYLOAD_INVALID", `${context} must be a plain object.`);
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
  if (required.some((key) => !Object.prototype.hasOwnProperty.call(value, key)) ||
      Object.keys(value).some((key) => !allowed.has(key))) {
    fail("ASSET_PAYLOAD_INVALID", `${context} has missing or unsupported fields.`);
  }
}

function trimmedText(value: unknown, context: string, minimum: number, maximum: number) {
  if (
    typeof value !== "string" ||
    value.trim() !== value ||
    value.length < minimum ||
    value.length > maximum ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) {
    fail("ASSET_METADATA_INVALID", `${context} is invalid.`);
  }
  return value;
}

function optionalText(value: unknown, context: string, maximum: number) {
  if (value === null || value === undefined || value === "") return null;
  return trimmedText(value, context, 1, maximum);
}

function httpsUrl(value: unknown, context: string) {
  const source = trimmedText(value, context, 1, 2_048);
  try {
    const parsed = new URL(source);
    if (parsed.protocol !== "https:" || parsed.username || parsed.password) throw new TypeError();
    return parsed.toString();
  } catch {
    fail("ASSET_METADATA_INVALID", `${context} must be an HTTPS URL without credentials.`);
  }
}

function optionalHttpsUrl(value: unknown, context: string) {
  if (value === null || value === undefined || value === "") return null;
  return httpsUrl(value, context);
}

function calendarDate(value: unknown, context: string, now?: number) {
  if (typeof value !== "string" || !DATE.test(value)) {
    fail("ASSET_METADATA_INVALID", `${context} must be YYYY-MM-DD.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    fail("ASSET_METADATA_INVALID", `${context} is not a valid calendar date.`);
  }
  if (now !== undefined && value > new Date(now).toISOString().slice(0, 10)) {
    fail("ASSET_METADATA_INVALID", `${context} cannot be in the future.`);
  }
  return value;
}

function canonicalTime(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) fail("ASSET_TIME_INVALID", "The asset time is invalid.");
  return new Date(now).toISOString();
}

function isCanonicalTime(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

export function normalizeContentAssetRejectionReason(value: unknown) {
  if (typeof value !== "string") fail("ASSET_REJECTION_REASON_INVALID", "A rejection reason is required.");
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length < 10 || normalized.length > 500) {
    fail("ASSET_REJECTION_REASON_INVALID", "The rejection reason must be 10–500 characters.");
  }
  return normalized;
}

function hasRole(operator: ContentOperatorProjection, role: "editor" | "reviewer") {
  return operator.roles.includes(role);
}

function copyEvidence(evidence: ContentAssetBinaryEvidence): ContentAssetBinaryEvidence {
  return Object.freeze({
    ...evidence,
    source: Object.freeze({
      ...evidence.source,
      license: Object.freeze({ ...evidence.source.license }),
    }),
  });
}

export function copyContentAssetIntake(record: ContentAssetIntakeRecord): ContentAssetIntakeRecord {
  return Object.freeze({
    ...record,
    evidence: copyEvidence(record.evidence),
    events: Object.freeze(record.events.map((event) => Object.freeze({ ...event }))),
  });
}

export function normalizeContentAssetUploadMetadata(value: unknown, now: number): ContentAssetUploadMetadata {
  canonicalTime(now);
  const input = plainRecord(value, "upload");
  exactKeys(input, [
    "requestId", "purpose", "flagCode", "title", "filename", "mimeType", "sourceUrl",
    "publisher", "retrievedAt", "licenseName", "licenseSpdxId", "licenseUrl", "licenseNotice",
  ], [], "upload");
  const requestId = validateContentWorkflowRequestId(input.requestId);
  if (input.purpose !== CONTENT_ASSET_PURPOSE) {
    fail("ASSET_METADATA_INVALID", "The asset purpose is invalid.");
  }
  if (typeof input.flagCode !== "string" || !FLAG_CODE.test(input.flagCode)) {
    fail("ASSET_METADATA_INVALID", "The flag code must be two lowercase letters.");
  }
  const filename = trimmedText(input.filename, "filename", 1, 120);
  if (!FILENAME.test(filename) || filename.includes("..")) {
    fail("ASSET_METADATA_INVALID", "The filename is invalid.");
  }
  if (!CONTENT_ASSET_MIME_TYPES.includes(input.mimeType as ContentAssetMimeType)) {
    fail("ASSET_METADATA_INVALID", "The asset MIME type is unsupported.");
  }
  const mimeType = input.mimeType as ContentAssetMimeType;
  const expectedExtension = mimeType === "image/png" ? ".png" : ".svg";
  if (!filename.toLowerCase().endsWith(expectedExtension)) {
    fail("ASSET_METADATA_INVALID", "The filename extension does not match the MIME type.");
  }
  const licenseSpdxId = optionalText(input.licenseSpdxId, "licenseSpdxId", 64);
  if (licenseSpdxId !== null && !SPDX_ID.test(licenseSpdxId)) {
    fail("ASSET_METADATA_INVALID", "The SPDX identifier is invalid.");
  }
  const licenseUrl = optionalHttpsUrl(input.licenseUrl, "licenseUrl");
  if (licenseSpdxId === null && licenseUrl === null) {
    fail("ASSET_METADATA_INVALID", "An SPDX identifier or HTTPS licence evidence URL is required.");
  }
  return Object.freeze({
    requestId,
    purpose: CONTENT_ASSET_PURPOSE,
    flagCode: input.flagCode,
    title: trimmedText(input.title, "title", 3, 80),
    filename,
    mimeType,
    sourceUrl: httpsUrl(input.sourceUrl, "sourceUrl"),
    publisher: trimmedText(input.publisher, "publisher", 1, 160),
    retrievedAt: calendarDate(input.retrievedAt, "retrievedAt", now),
    licenseName: trimmedText(input.licenseName, "licenseName", 1, 160),
    licenseSpdxId,
    licenseUrl,
    licenseNotice: optionalText(input.licenseNotice, "licenseNotice", 1_000),
  });
}

export function validateContentAssetId(value: unknown) {
  if (typeof value !== "string" || !UUID.test(value)) {
    fail("ASSET_ID_INVALID", "The asset ID is invalid.");
  }
  return value;
}

export function validateContentAssetEvidence(value: unknown): ContentAssetBinaryEvidence {
  const evidence = plainRecord(value, "asset.evidence");
  exactKeys(evidence, [
    "purpose", "flagCode", "title", "filename", "mimeType", "byteSize", "width", "height",
    "sourceDigest", "previewDigest", "previewByteSize", "source",
  ], [], "asset.evidence");
  if (evidence.purpose !== CONTENT_ASSET_PURPOSE || typeof evidence.flagCode !== "string" || !FLAG_CODE.test(evidence.flagCode)) {
    fail("ASSET_EVIDENCE_INVALID", "The asset evidence identity is invalid.");
  }
  const filename = trimmedText(evidence.filename, "asset.evidence.filename", 1, 120);
  const title = trimmedText(evidence.title, "asset.evidence.title", 3, 80);
  if (!CONTENT_ASSET_MIME_TYPES.includes(evidence.mimeType as ContentAssetMimeType) || !FILENAME.test(filename)) {
    fail("ASSET_EVIDENCE_INVALID", "The asset evidence file is invalid.");
  }
  const expectedExtension = evidence.mimeType === "image/png" ? ".png" : ".svg";
  if (!filename.toLowerCase().endsWith(expectedExtension)) {
    fail("ASSET_EVIDENCE_INVALID", "The asset evidence extension is invalid.");
  }
  for (const [key, maximum] of [
    ["byteSize", CONTENT_ASSET_MAX_BYTES],
    ["width", CONTENT_ASSET_MAX_DIMENSION],
    ["height", CONTENT_ASSET_MAX_DIMENSION],
    ["previewByteSize", CONTENT_ASSET_MAX_BYTES],
  ] as const) {
    const number = evidence[key];
    const minimum = key === "width" || key === "height" ? 16 : 1;
    if (!Number.isSafeInteger(number) || Number(number) < minimum || Number(number) > maximum) {
      fail("ASSET_EVIDENCE_INVALID", `asset.evidence.${key} is invalid.`);
    }
  }
  if (Number(evidence.width) * Number(evidence.height) > CONTENT_ASSET_MAX_PIXELS) {
    fail("ASSET_EVIDENCE_INVALID", "The asset pixel count is too large.");
  }
  if (typeof evidence.sourceDigest !== "string" || !SHA256.test(evidence.sourceDigest) ||
      typeof evidence.previewDigest !== "string" || !SHA256.test(evidence.previewDigest)) {
    fail("ASSET_EVIDENCE_INVALID", "The asset evidence digest is invalid.");
  }
  const source = plainRecord(evidence.source, "asset.evidence.source");
  exactKeys(source, ["url", "publisher", "retrievedAt", "license"], [], "asset.evidence.source");
  const license = plainRecord(source.license, "asset.evidence.source.license");
  exactKeys(license, ["name", "spdxId", "url", "notice"], [], "asset.evidence.source.license");
  const spdxId = optionalText(license.spdxId, "asset.evidence.source.license.spdxId", 64);
  if (spdxId !== null && !SPDX_ID.test(spdxId)) fail("ASSET_EVIDENCE_INVALID", "The asset SPDX identifier is invalid.");
  const licenseUrl = optionalHttpsUrl(license.url, "asset.evidence.source.license.url");
  if (spdxId === null && licenseUrl === null) fail("ASSET_EVIDENCE_INVALID", "The asset licence evidence is incomplete.");
  return copyEvidence({
    purpose: CONTENT_ASSET_PURPOSE,
    flagCode: evidence.flagCode,
    title,
    filename,
    mimeType: evidence.mimeType as ContentAssetMimeType,
    byteSize: Number(evidence.byteSize),
    width: Number(evidence.width),
    height: Number(evidence.height),
    sourceDigest: evidence.sourceDigest,
    previewDigest: evidence.previewDigest,
    previewByteSize: Number(evidence.previewByteSize),
    source: {
      url: httpsUrl(source.url, "asset.evidence.source.url"),
      publisher: trimmedText(source.publisher, "asset.evidence.source.publisher", 1, 160),
      retrievedAt: calendarDate(source.retrievedAt, "asset.evidence.source.retrievedAt"),
      license: {
        name: trimmedText(license.name, "asset.evidence.source.license.name", 1, 160),
        spdxId,
        url: licenseUrl,
        notice: optionalText(license.notice, "asset.evidence.source.license.notice", 1_000),
      },
    },
  });
}

function validateEvent(value: unknown, index: number): ContentAssetEvent {
  const event = plainRecord(value, `asset.events[${index}]`);
  exactKeys(event, [
    "sequence", "requestId", "action", "actor", "at", "fromState", "toState", "note",
    "visualChecked", "licenseChecked",
  ], [], `asset.events[${index}]`);
  if (event.sequence !== index + 1 || typeof event.action !== "string" || !VALID_EVENT_ACTIONS.has(event.action as ContentAssetEventAction)) {
    fail("ASSET_RECORD_INVALID", "The asset event sequence is invalid.");
  }
  const requestId = validateContentWorkflowRequestId(event.requestId);
  const actor = validateContentOperatorActor(event.actor);
  if (!isCanonicalTime(event.at)) {
    fail("ASSET_RECORD_INVALID", "The asset event time is invalid.");
  }
  if (event.fromState !== null && (typeof event.fromState !== "string" || !VALID_STATES.has(event.fromState as ContentAssetState))) {
    fail("ASSET_RECORD_INVALID", "The asset event source state is invalid.");
  }
  if (typeof event.toState !== "string" || !VALID_STATES.has(event.toState as ContentAssetState)) {
    fail("ASSET_RECORD_INVALID", "The asset event target state is invalid.");
  }
  if (event.note !== null && typeof event.note !== "string") fail("ASSET_RECORD_INVALID", "The asset event note is invalid.");
  if (![null, true, false].includes(event.visualChecked as boolean | null) ||
      ![null, true, false].includes(event.licenseChecked as boolean | null)) {
    fail("ASSET_RECORD_INVALID", "The asset review checks are invalid.");
  }
  return Object.freeze({
    sequence: index + 1,
    requestId,
    action: event.action as ContentAssetEventAction,
    actor,
    at: event.at,
    fromState: event.fromState as ContentAssetState | null,
    toState: event.toState as ContentAssetState,
    note: event.note as string | null,
    visualChecked: event.visualChecked as boolean | null,
    licenseChecked: event.licenseChecked as boolean | null,
  });
}

export function validateContentAssetIntakeRecord(value: unknown): ContentAssetIntakeRecord {
  const record = plainRecord(value, "asset");
  exactKeys(record, [
    "schemaVersion", "id", "state", "revision", "uploader", "approvedBy", "createdAt",
    "submittedAt", "approvedAt", "rejectedAt", "updatedAt", "evidence", "events",
  ], [], "asset");
  if (record.schemaVersion !== CONTENT_ASSET_INTAKE_VERSION) fail("ASSET_RECORD_INVALID", "The asset schema is invalid.");
  const id = validateContentAssetId(record.id);
  if (typeof record.state !== "string" || !VALID_STATES.has(record.state as ContentAssetState)) {
    fail("ASSET_RECORD_INVALID", "The asset state is invalid.");
  }
  const state = record.state as ContentAssetState;
  const uploader = validateContentOperatorActor(record.uploader);
  const approvedBy = record.approvedBy === null ? null : validateContentOperatorActor(record.approvedBy);
  if (!Array.isArray(record.events) || record.events.length < 1 || !Number.isSafeInteger(record.revision) || record.revision !== record.events.length) {
    fail("ASSET_RECORD_INVALID", "The asset revision is invalid.");
  }
  const events = Object.freeze(record.events.map(validateEvent));
  const times = ["createdAt", "updatedAt"] as const;
  for (const key of times) {
    if (!isCanonicalTime(record[key])) {
      fail("ASSET_RECORD_INVALID", `The asset ${key} is invalid.`);
    }
  }
  for (const key of ["submittedAt", "approvedAt", "rejectedAt"] as const) {
    if (record[key] !== null && !isCanonicalTime(record[key])) {
      fail("ASSET_RECORD_INVALID", `The asset ${key} is invalid.`);
    }
  }
  const submittedEvent = events.find((event) => event.action === "submitted") ?? null;
  const approvedEvent = events.find((event) => event.action === "approved") ?? null;
  const rejectedEvent = events.find((event) => event.action === "rejected") ?? null;
  const eventSemanticsValid = events.every((event, index) => {
    if (index === 0) {
      return event.action === "uploaded" && event.fromState === null && event.toState === "draft" &&
        event.actor === uploader && event.note === null && event.visualChecked === null && event.licenseChecked === null;
    }
    if (event.fromState !== events[index - 1]?.toState || event.at <= events[index - 1]!.at) return false;
    if (event.action === "submitted") {
      return event.fromState === "draft" && event.toState === "review" && event.actor === uploader &&
        event.note === null && event.visualChecked === null && event.licenseChecked === null;
    }
    if (event.action === "approved") {
      return event.fromState === "review" && event.toState === "approved" && event.actor !== uploader &&
        event.note === null && event.visualChecked === true && event.licenseChecked === true;
    }
    if (event.action === "rejected") {
      return (event.fromState === "review" || event.fromState === "approved") && event.toState === "rejected" &&
        typeof event.note === "string" && event.note === event.note.trim().replace(/\s+/g, " ") &&
        event.note.length >= 10 && event.note.length <= 500 && event.visualChecked === null && event.licenseChecked === null;
    }
    return false;
  });
  const evidence = validateContentAssetEvidence(record.evidence);
  if (
    events[0]?.at !== record.createdAt ||
    events.at(-1)?.toState !== state || events.at(-1)?.at !== record.updatedAt ||
    !eventSemanticsValid ||
    events.filter((event) => event.action === "submitted").length > 1 ||
    events.filter((event) => event.action === "approved").length > 1 ||
    events.filter((event) => event.action === "rejected").length > 1 ||
    (record.submittedAt !== null ? record.submittedAt !== submittedEvent?.at : submittedEvent !== null) ||
    (record.approvedAt !== null ? record.approvedAt !== approvedEvent?.at : approvedEvent !== null) ||
    (record.rejectedAt !== null ? record.rejectedAt !== rejectedEvent?.at : rejectedEvent !== null) ||
    (approvedBy !== null ? approvedBy !== approvedEvent?.actor : approvedEvent !== null) ||
    (state === "draft" ? submittedEvent !== null : submittedEvent === null) ||
    (state === "review" && (approvedEvent !== null || rejectedEvent !== null)) ||
    (state === "approved" && (approvedEvent === null || rejectedEvent !== null)) ||
    (state === "rejected" && rejectedEvent === null) ||
    (approvedBy !== null && approvedBy === uploader) ||
    evidence.source.retrievedAt > (record.createdAt as string).slice(0, 10)
  ) {
    fail("ASSET_RECORD_INVALID", "The asset lifecycle evidence is inconsistent.");
  }
  return copyContentAssetIntake({
    schemaVersion: CONTENT_ASSET_INTAKE_VERSION,
    id,
    state,
    revision: record.revision as number,
    uploader,
    approvedBy,
    createdAt: record.createdAt as string,
    submittedAt: record.submittedAt as string | null,
    approvedAt: record.approvedAt as string | null,
    rejectedAt: record.rejectedAt as string | null,
    updatedAt: record.updatedAt as string,
    evidence,
    events,
  });
}

export function createContentAssetIntake(input: {
  id: string;
  evidence: ContentAssetBinaryEvidence;
  requestId: unknown;
  operator: ContentOperatorProjection;
  now: number;
}) {
  if (!hasRole(input.operator, "editor")) fail("OPERATOR_ROLE_REQUIRED", "Editor access is required.");
  const id = validateContentAssetId(input.id);
  const actor = validateContentOperatorActor(input.operator.actor);
  const requestId = validateContentWorkflowRequestId(input.requestId);
  const at = canonicalTime(input.now);
  const evidence = validateContentAssetEvidence(input.evidence);
  if (evidence.source.retrievedAt > at.slice(0, 10)) {
    fail("ASSET_METADATA_INVALID", "The retrieval date cannot be in the future.");
  }
  return copyContentAssetIntake({
    schemaVersion: CONTENT_ASSET_INTAKE_VERSION,
    id,
    state: "draft",
    revision: 1,
    uploader: actor,
    approvedBy: null,
    createdAt: at,
    submittedAt: null,
    approvedAt: null,
    rejectedAt: null,
    updatedAt: at,
    evidence,
    events: [{
      sequence: 1,
      requestId,
      action: "uploaded",
      actor,
      at,
      fromState: null,
      toState: "draft",
      note: null,
      visualChecked: null,
      licenseChecked: null,
    }],
  });
}

export function transitionContentAssetIntake(input: {
  asset: ContentAssetIntakeRecord;
  action: ContentAssetAction;
  requestId: unknown;
  expectedRevision: number;
  operator: ContentOperatorProjection;
  now: number;
  note?: unknown;
  visualChecked?: unknown;
  licenseChecked?: unknown;
}) {
  const current = validateContentAssetIntakeRecord(input.asset);
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision !== current.revision) {
    fail("ASSET_REVISION_CONFLICT", "The asset changed; refresh and try again.");
  }
  if (current.state === "rejected") fail("ASSET_TRANSITION_INVALID", "A rejected asset is immutable.");
  const requestId = validateContentWorkflowRequestId(input.requestId);
  const actor = validateContentOperatorActor(input.operator.actor);
  const at = canonicalTime(input.now);
  if (at <= current.updatedAt) fail("ASSET_TIME_INVALID", "The asset event time must increase.");

  let state: ContentAssetState;
  let eventAction: ContentAssetEventAction;
  let note: string | null = null;
  let visualChecked: boolean | null = null;
  let licenseChecked: boolean | null = null;
  let approvedBy = current.approvedBy;
  let submittedAt = current.submittedAt;
  let approvedAt = current.approvedAt;
  let rejectedAt = current.rejectedAt;

  if (input.action === "submit") {
    if (!hasRole(input.operator, "editor") || actor !== current.uploader || current.state !== "draft") {
      fail("ASSET_TRANSITION_INVALID", "Only the uploader can submit this asset for review.");
    }
    state = "review";
    eventAction = "submitted";
    submittedAt = at;
  } else if (input.action === "approve") {
    if (!hasRole(input.operator, "reviewer")) fail("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
    if (current.state !== "review" || actor === current.uploader) {
      fail("ASSET_TRANSITION_INVALID", "An independent reviewer is required.");
    }
    if (input.visualChecked !== true || input.licenseChecked !== true) {
      fail("ASSET_REVIEW_CHECKS_REQUIRED", "Visual and licence checks are both required.");
    }
    state = "approved";
    eventAction = "approved";
    approvedBy = actor;
    approvedAt = at;
    visualChecked = true;
    licenseChecked = true;
  } else if (input.action === "reject") {
    if (!hasRole(input.operator, "reviewer")) fail("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
    if (current.state !== "review" && current.state !== "approved") {
      fail("ASSET_TRANSITION_INVALID", "That asset cannot be rejected from its current state.");
    }
    state = "rejected";
    eventAction = "rejected";
    note = normalizeContentAssetRejectionReason(input.note);
    rejectedAt = at;
  } else {
    fail("ASSET_ACTION_INVALID", "The asset action is invalid.");
  }

  return copyContentAssetIntake({
    ...current,
    state,
    revision: current.revision + 1,
    approvedBy,
    submittedAt,
    approvedAt,
    rejectedAt,
    updatedAt: at,
    events: [...current.events, {
      sequence: current.revision + 1,
      requestId,
      action: eventAction,
      actor,
      at,
      fromState: current.state,
      toState: state,
      note,
      visualChecked,
      licenseChecked,
    }],
  });
}

export function contentAssetMeaningDigest(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value), "utf8").digest("hex")}`;
}

export function contentAssetSourceExtension(mimeType: ContentAssetMimeType) {
  return mimeType === "image/png" ? "png" : "svg";
}
