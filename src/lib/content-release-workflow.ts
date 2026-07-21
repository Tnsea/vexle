import { createHash } from "node:crypto";

import { z } from "zod";

import type { ContentDomainSummary } from "@/lib/content-release";
import type { ContentReleaseDraftArtifact } from "@/lib/content-release-draft";
import {
  CONTENT_RELEASE_SCHEMA_VERSION,
  approveContentRelease,
  contentReleaseManifest,
  currentContentRelease,
  isContentReleaseActor,
  rejectContentRelease,
  submitContentReleaseForReview,
  validateContentReleaseRecord,
  type ContentReleaseRecord,
  type ContentReleaseState,
} from "@/lib/content-release-lock";
import { stableCanonicalJson } from "@/lib/flag-model";

export const CONTENT_OPERATOR_RULES_VERSION = "content-operator-v1" as const;
export const CONTENT_RELEASE_WORKFLOW_VERSION = "content-release-workflow-v1" as const;
export const CONTENT_OPERATOR_ROLES = Object.freeze([
  "editor",
  "reviewer",
  "publisher",
] as const);
export const CONTENT_OPERATOR_PROVIDERS = Object.freeze(["google", "apple"] as const);

export type ContentOperatorRole = typeof CONTENT_OPERATOR_ROLES[number];
export type ContentOperatorProvider = typeof CONTENT_OPERATOR_PROVIDERS[number];
export type ContentReleaseWorkflowAction = "submit" | "approve" | "reject";
export type ContentReleaseWorkflowEventAction =
  | "imported"
  | "submitted"
  | "approved"
  | "rejected";

export interface ContentOperatorProjection {
  readonly actor: string;
  readonly roles: readonly ContentOperatorRole[];
}

export interface ContentReleaseWorkflowEvent {
  readonly sequence: number;
  readonly requestId: string;
  readonly action: ContentReleaseWorkflowEventAction;
  readonly actor: string;
  readonly at: string;
  readonly fromState: ContentReleaseState | null;
  readonly toState: ContentReleaseState;
  readonly note: string | null;
}

export interface ContentReleaseWorkflowArtifact
  extends Omit<ContentReleaseDraftArtifact, "draft"> {
  readonly draft: ContentReleaseRecord;
}

export interface ContentReleaseWorkflowRecord {
  readonly schemaVersion: typeof CONTENT_RELEASE_WORKFLOW_VERSION;
  readonly artifact: ContentReleaseWorkflowArtifact;
  readonly artifactDigest: `sha256:${string}`;
  readonly sourceRevision: string;
  readonly revision: number;
  readonly importedAt: string;
  readonly updatedAt: string;
  readonly events: readonly ContentReleaseWorkflowEvent[];
}

export class ContentReleaseWorkflowError extends TypeError {
  constructor(
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentReleaseWorkflowError";
  }
}

const RELEASE_ID_PATTERN = /^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$/;
const ACTOR_PATTERN = /^[a-z][a-z0-9-]{2,39}$/;
const DIGEST_PATTERN = /^sha256:[0-9a-f]{64}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SOURCE_REVISION_PATTERN = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const SUMMARY_KEYS = ["daily", "events", "packs", "bounties", "flags", "grades"] as const;

function isCanonicalUtc(value: string) {
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) && new Date(parsed).toISOString() === value;
}

const canonicalUtcSchema = z.string().refine(isCanonicalUtc);
const digestSchema = z.string().regex(DIGEST_PATTERN);
const actorSchema = z.string().regex(ACTOR_PATTERN);
const releaseIdSchema = z.string().regex(RELEASE_ID_PATTERN);

const auditEntrySchema = z.object({
  sequence: z.literal(1),
  action: z.literal("draft-created"),
  actor: actorSchema,
  at: canonicalUtcSchema,
  fromState: z.null(),
  toState: z.literal("draft"),
  digest: digestSchema,
}).strict();

const draftRecordSchema = z.object({
  id: releaseIdSchema,
  schemaVersion: z.literal(CONTENT_RELEASE_SCHEMA_VERSION),
  snapshotSchemaVersion: z.enum(["content-snapshot-v1", "content-snapshot-v2"]),
  digest: digestSchema,
  state: z.literal("draft"),
  preparedBy: actorSchema,
  approvedBy: z.null(),
  publishedBy: z.null(),
  createdAt: canonicalUtcSchema,
  reviewedAt: z.null(),
  approvedAt: z.null(),
  publishedAt: z.null(),
  rejectedAt: z.null(),
  rollbackOf: z.null(),
  audit: z.array(auditEntrySchema).length(1),
}).strict();

const boundedSummaryText = (minimum: number, maximum: number) =>
  z.string().min(minimum).max(maximum).refine((value) => value.trim() === value);

const domainSummarySchema = z.object({
  key: z.enum(SUMMARY_KEYS),
  label: boundedSummaryText(1, 80),
  version: boundedSummaryText(1, 120),
  itemCount: z.number().int().min(0).max(10_000),
  detail: boundedSummaryText(1, 240),
}).strict();

const draftArtifactSchema = z.object({
  schemaVersion: z.literal("content-release-draft-artifact-v1"),
  baseRelease: z.object({
    id: releaseIdSchema,
    digest: digestSchema,
  }).strict(),
  snapshotDigest: digestSchema,
  draft: draftRecordSchema,
  domainSummaries: z.array(domainSummarySchema).length(SUMMARY_KEYS.length),
}).strict();

function deepFreeze<T>(value: T): T {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    for (const nested of Object.values(value as Record<string, unknown>)) deepFreeze(nested);
    Object.freeze(value);
  }
  return value;
}

function canonicalAt(now: number) {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new ContentReleaseWorkflowError("WORKFLOW_TIME_INVALID", "The workflow time is invalid.");
  }
  return new Date(now).toISOString();
}

export function isContentOperatorRole(value: unknown): value is ContentOperatorRole {
  return typeof value === "string" && CONTENT_OPERATOR_ROLES.includes(value as ContentOperatorRole);
}

export function normalizeContentOperatorRoles(values: readonly unknown[]) {
  const roles = [...new Set(values.map((value) => {
    if (!isContentOperatorRole(value)) {
      throw new ContentReleaseWorkflowError("OPERATOR_ROLE_INVALID", "An operator role is invalid.");
    }
    return value;
  }))].sort((left, right) => CONTENT_OPERATOR_ROLES.indexOf(left) - CONTENT_OPERATOR_ROLES.indexOf(right));
  if (roles.length === 0) {
    throw new ContentReleaseWorkflowError("OPERATOR_ROLE_INVALID", "At least one operator role is required.");
  }
  return Object.freeze(roles);
}

export function validateContentOperatorActor(value: unknown) {
  if (!isContentReleaseActor(value)) {
    throw new ContentReleaseWorkflowError("OPERATOR_ACTOR_INVALID", "The operator label is invalid.");
  }
  return value;
}

export function validateContentWorkflowRequestId(value: unknown) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw new ContentReleaseWorkflowError("WORKFLOW_REQUEST_INVALID", "A valid request ID is required.");
  }
  return value.toLowerCase();
}

export function validateContentSourceRevision(value: unknown) {
  if (typeof value !== "string" || !SOURCE_REVISION_PATTERN.test(value)) {
    throw new ContentReleaseWorkflowError("SOURCE_REVISION_INVALID", "The source revision is invalid.");
  }
  return value;
}

export function parseContentReleaseDraftArtifact(value: unknown): ContentReleaseDraftArtifact {
  const result = draftArtifactSchema.safeParse(value);
  if (!result.success) {
    throw new ContentReleaseWorkflowError("DRAFT_ARTIFACT_INVALID", "The Draft artifact is invalid.");
  }
  const artifact = result.data as unknown as ContentReleaseDraftArtifact;
  try {
    validateContentReleaseRecord(artifact.draft);
  } catch {
    throw new ContentReleaseWorkflowError("DRAFT_ARTIFACT_INVALID", "The Draft lifecycle is invalid.");
  }
  if (
    artifact.baseRelease.id !== currentContentRelease.id ||
    artifact.baseRelease.digest !== currentContentRelease.digest
  ) {
    throw new ContentReleaseWorkflowError("DRAFT_BASE_STALE", "The Draft is based on a stale Published release.");
  }
  if (
    artifact.snapshotDigest !== artifact.draft.digest ||
    artifact.draft.audit[0]?.digest !== artifact.snapshotDigest ||
    artifact.draft.audit[0]?.actor !== artifact.draft.preparedBy ||
    artifact.draft.audit[0]?.at !== artifact.draft.createdAt
  ) {
    throw new ContentReleaseWorkflowError("DRAFT_ARTIFACT_INVALID", "The Draft artifact is internally inconsistent.");
  }
  if (contentReleaseManifest.some((release) => release.id === artifact.draft.id)) {
    throw new ContentReleaseWorkflowError("DRAFT_RELEASE_EXISTS", "That release ID already exists in repository history.");
  }
  if (artifact.snapshotDigest === currentContentRelease.digest) {
    throw new ContentReleaseWorkflowError("DRAFT_HAS_NO_DRIFT", "The Draft does not contain a content change.");
  }
  if (artifact.domainSummaries.some((summary, index) => summary.key !== SUMMARY_KEYS[index])) {
    throw new ContentReleaseWorkflowError("DRAFT_ARTIFACT_INVALID", "The Draft domain summaries are not canonical.");
  }
  return deepFreeze(artifact);
}

export function contentReleaseDraftArtifactDigest(artifact: ContentReleaseDraftArtifact) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(artifact), "utf8").digest("hex")}` as const;
}

function frozenWorkflow(record: ContentReleaseWorkflowRecord): ContentReleaseWorkflowRecord {
  return deepFreeze({
    ...record,
    events: record.events.map((event) => ({ ...event })),
  });
}

export function createContentReleaseWorkflow(input: {
  artifact: unknown;
  sourceRevision: unknown;
  requestId: unknown;
  operator: ContentOperatorProjection;
  now: number;
}) {
  const artifact = parseContentReleaseDraftArtifact(input.artifact);
  const actor = validateContentOperatorActor(input.operator.actor);
  const roles = normalizeContentOperatorRoles(input.operator.roles);
  if (!roles.includes("editor")) {
    throw new ContentReleaseWorkflowError("OPERATOR_ROLE_REQUIRED", "Editor access is required.");
  }
  if (artifact.draft.preparedBy !== actor) {
    throw new ContentReleaseWorkflowError("DRAFT_PREPARER_MISMATCH", "The Draft preparer does not match the operator.");
  }
  const sourceRevision = validateContentSourceRevision(input.sourceRevision);
  const requestId = validateContentWorkflowRequestId(input.requestId);
  const importedAt = canonicalAt(input.now);
  if (Date.parse(artifact.draft.createdAt) > input.now + 30_000) {
    throw new ContentReleaseWorkflowError("DRAFT_TIME_INVALID", "The Draft creation time is in the future.");
  }
  return frozenWorkflow({
    schemaVersion: CONTENT_RELEASE_WORKFLOW_VERSION,
    artifact,
    artifactDigest: contentReleaseDraftArtifactDigest(artifact),
    sourceRevision,
    revision: 1,
    importedAt,
    updatedAt: importedAt,
    events: [{
      sequence: 1,
      requestId,
      action: "imported",
      actor,
      at: importedAt,
      fromState: null,
      toState: "draft",
      note: null,
    }],
  });
}

function rejectNote(value: unknown) {
  if (typeof value !== "string") {
    throw new ContentReleaseWorkflowError("REVIEW_NOTE_REQUIRED", "A rejection reason is required.");
  }
  const normalized = value.trim().replace(/\s+/g, " ");
  if (normalized.length < 10 || normalized.length > 500) {
    throw new ContentReleaseWorkflowError("REVIEW_NOTE_REQUIRED", "A rejection reason must be 10–500 characters.");
  }
  return normalized;
}

export function transitionContentReleaseWorkflow(input: {
  workflow: ContentReleaseWorkflowRecord;
  action: ContentReleaseWorkflowAction;
  requestId: unknown;
  expectedRevision: number;
  note?: unknown;
  operator: ContentOperatorProjection;
  now: number;
}) {
  const actor = validateContentOperatorActor(input.operator.actor);
  const roles = normalizeContentOperatorRoles(input.operator.roles);
  const requestId = validateContentWorkflowRequestId(input.requestId);
  if (!Number.isSafeInteger(input.expectedRevision) || input.expectedRevision !== input.workflow.revision) {
    throw new ContentReleaseWorkflowError("WORKFLOW_REVISION_CONFLICT", "The release changed; refresh and try again.");
  }
  const at = canonicalAt(input.now);
  let draft: ContentReleaseRecord;
  let eventAction: ContentReleaseWorkflowEventAction;
  let note: string | null = null;
  try {
    if (input.action === "submit") {
      if (!roles.includes("editor")) {
        throw new ContentReleaseWorkflowError("OPERATOR_ROLE_REQUIRED", "Editor access is required.");
      }
      draft = submitContentReleaseForReview(input.workflow.artifact.draft, actor, at);
      eventAction = "submitted";
    } else if (input.action === "approve") {
      if (!roles.includes("reviewer")) {
        throw new ContentReleaseWorkflowError("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
      }
      draft = approveContentRelease(input.workflow.artifact.draft, actor, at);
      eventAction = "approved";
    } else if (input.action === "reject") {
      if (!roles.includes("reviewer")) {
        throw new ContentReleaseWorkflowError("OPERATOR_ROLE_REQUIRED", "Reviewer access is required.");
      }
      note = rejectNote(input.note);
      draft = rejectContentRelease(input.workflow.artifact.draft, actor, at);
      eventAction = "rejected";
    } else {
      throw new ContentReleaseWorkflowError("WORKFLOW_ACTION_INVALID", "The workflow action is invalid.");
    }
  } catch (error) {
    if (error instanceof ContentReleaseWorkflowError) throw error;
    throw new ContentReleaseWorkflowError("WORKFLOW_TRANSITION_INVALID", "That workflow transition is not allowed.");
  }
  const previousState = input.workflow.artifact.draft.state;
  const artifact = deepFreeze({ ...input.workflow.artifact, draft });
  return frozenWorkflow({
    ...input.workflow,
    artifact,
    revision: input.workflow.revision + 1,
    updatedAt: at,
    events: [...input.workflow.events, {
      sequence: input.workflow.events.length + 1,
      requestId,
      action: eventAction,
      actor,
      at,
      fromState: previousState,
      toState: draft.state,
      note,
    }],
  });
}

export function summarizeWorkflowDomains(workflow: ContentReleaseWorkflowRecord) {
  return workflow.artifact.domainSummaries as readonly ContentDomainSummary[];
}
