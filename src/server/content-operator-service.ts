import {
  CONTENT_OPERATOR_RULES_VERSION,
  type ContentOperatorProvider,
  type ContentOperatorRole,
  type ContentReleaseWorkflowAction,
  type ContentReleaseWorkflowRecord,
} from "@/lib/content-release-workflow";
import { currentContentRelease } from "@/lib/content-release-lock";
import {
  CONTENT_OPERATOR_SESSION_TTL_MS,
  ContentOperatorAuthError,
  contentOperatorOAuthAvailability,
  contentOperatorSessionDigest,
  contentOperatorSubjectHash,
  createContentOperatorSessionSecret,
} from "@/server/content-operator-auth";
import {
  ContentOperatorStoreError,
  getContentOperatorStore,
  type ContentOperatorRecord,
} from "@/server/content-operator-store";
import { ContentReleaseWorkflowError } from "@/lib/content-release-workflow";

export const CONTENT_OPERATOR_WORKBENCH_VERSION = "content-operator-workbench-v1" as const;

export class ContentOperatorServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ContentOperatorServiceError";
  }
}

function projectOperator(operator: ContentOperatorRecord) {
  return Object.freeze({ actor: operator.actor, roles: Object.freeze([...operator.roles]) });
}

export function projectContentReleaseWorkflow(workflow: ContentReleaseWorkflowRecord) {
  const release = workflow.artifact.draft;
  return Object.freeze({
    id: release.id,
    state: release.state,
    revision: workflow.revision,
    preparedBy: release.preparedBy,
    approvedBy: release.approvedBy,
    createdAt: release.createdAt,
    reviewedAt: release.reviewedAt,
    approvedAt: release.approvedAt,
    rejectedAt: release.rejectedAt,
    importedAt: workflow.importedAt,
    updatedAt: workflow.updatedAt,
    sourceRevision: workflow.sourceRevision,
    artifactDigest: workflow.artifactDigest,
    snapshotDigest: workflow.artifact.snapshotDigest,
    domainSummaries: Object.freeze(workflow.artifact.domainSummaries.map((summary) => Object.freeze({ ...summary }))),
    events: Object.freeze(workflow.events.map((event) => Object.freeze({ ...event }))),
  });
}

function mapServiceError(error: unknown): never {
  if (error instanceof ContentOperatorServiceError) throw error;
  if (error instanceof ContentOperatorStoreError || error instanceof ContentOperatorAuthError) {
    throw new ContentOperatorServiceError(error.status, error.code, error.message);
  }
  if (error instanceof ContentReleaseWorkflowError) {
    const status = error.code === "OPERATOR_ROLE_REQUIRED" ? 403
      : error.code.includes("NOT_FOUND") ? 404
        : error.code.includes("CONFLICT") || error.code.includes("EXISTS") || error.code === "DRAFT_BASE_STALE" ? 409
          : 400;
    throw new ContentOperatorServiceError(status, error.code, error.message);
  }
  throw new ContentOperatorServiceError(
    500,
    "CONTENT_OPERATOR_INTERNAL_ERROR",
    "The content operator operation could not be completed.",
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

function baseWorkbenchProjection() {
  return Object.freeze({
    schemaVersion: CONTENT_OPERATOR_WORKBENCH_VERSION,
    rulesVersion: CONTENT_OPERATOR_RULES_VERSION,
    providers: contentOperatorOAuthAvailability(),
    baseRelease: Object.freeze({ id: currentContentRelease.id, digest: currentContentRelease.digest }),
  });
}

export async function loadContentOperatorWorkbench(
  sessionToken: string | null,
  now = Date.now(),
) {
  const base = baseWorkbenchProjection();
  const digest = sessionDigest(sessionToken);
  if (!digest) return Object.freeze({ ...base, authenticated: false as const });
  try {
    const workbench = await getContentOperatorStore().loadWorkbench({ sessionDigest: digest, now });
    if (!workbench) return Object.freeze({ ...base, authenticated: false as const });
    return Object.freeze({
      ...base,
      authenticated: true as const,
      operator: projectOperator(workbench.operator),
      sessionExpiresAt: workbench.sessionExpiresAt,
      workflows: Object.freeze(workbench.workflows.map(projectContentReleaseWorkflow)),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function createContentOperatorBrowserSession(
  identity: { provider: ContentOperatorProvider; subjectHash: string },
  now = Date.now(),
) {
  try {
    const secret = createContentOperatorSessionSecret();
    const expiresAt = now + CONTENT_OPERATOR_SESSION_TTL_MS;
    const operator = await getContentOperatorStore().createSessionForIdentity({
      ...identity,
      sessionDigest: secret.digest,
      now,
      expiresAt,
    });
    if (!operator) return null;
    return Object.freeze({
      token: secret.token,
      expiresAt,
      operator: projectOperator(operator),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function revokeContentOperatorBrowserSession(
  sessionToken: string | null,
  now = Date.now(),
) {
  const digest = sessionDigest(sessionToken);
  if (!digest) return Object.freeze({ signedOut: true as const, revoked: false });
  try {
    const revoked = await getContentOperatorStore().revokeSession({ sessionDigest: digest, now });
    return Object.freeze({ signedOut: true as const, revoked });
  } catch (error) {
    mapServiceError(error);
  }
}

function requiredSessionDigest(sessionToken: string | null) {
  const digest = sessionDigest(sessionToken);
  if (!digest) {
    throw new ContentOperatorServiceError(401, "CONTENT_OPERATOR_AUTH_REQUIRED", "Operator authentication is required.");
  }
  return digest;
}

export async function importContentOperatorRelease(input: {
  sessionToken: string | null;
  artifact: unknown;
  sourceRevision: unknown;
  requestId: unknown;
  now?: number;
}) {
  try {
    const workflow = await getContentOperatorStore().importRelease({
      sessionDigest: requiredSessionDigest(input.sessionToken),
      artifact: input.artifact,
      sourceRevision: input.sourceRevision,
      requestId: input.requestId,
      now: input.now ?? Date.now(),
    });
    return Object.freeze({
      schemaVersion: CONTENT_OPERATOR_WORKBENCH_VERSION,
      workflow: projectContentReleaseWorkflow(workflow),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function transitionContentOperatorRelease(input: {
  sessionToken: string | null;
  releaseId: string;
  action: ContentReleaseWorkflowAction;
  requestId: unknown;
  expectedRevision: number;
  note?: unknown;
  now?: number;
}) {
  try {
    const workflow = await getContentOperatorStore().transitionRelease({
      sessionDigest: requiredSessionDigest(input.sessionToken),
      releaseId: input.releaseId,
      action: input.action,
      requestId: input.requestId,
      expectedRevision: input.expectedRevision,
      note: input.note,
      now: input.now ?? Date.now(),
    });
    return Object.freeze({
      schemaVersion: CONTENT_OPERATOR_WORKBENCH_VERSION,
      workflow: projectContentReleaseWorkflow(workflow),
    });
  } catch (error) {
    mapServiceError(error);
  }
}

export async function provisionContentOperator(input: {
  provider: ContentOperatorProvider;
  rawSubject: string;
  actor: string;
  roles: readonly ContentOperatorRole[];
  active?: boolean;
  now?: number;
}) {
  try {
    const operator = await getContentOperatorStore().provisionOperator({
      provider: input.provider,
      subjectHash: contentOperatorSubjectHash(input.provider, input.rawSubject),
      actor: input.actor,
      roles: input.roles,
      active: input.active ?? true,
      now: input.now ?? Date.now(),
    });
    return Object.freeze({
      id: operator.id,
      actor: operator.actor,
      roles: Object.freeze([...operator.roles]),
      active: operator.active,
      createdAt: operator.createdAt,
      updatedAt: operator.updatedAt,
    });
  } catch (error) {
    mapServiceError(error);
  }
}
