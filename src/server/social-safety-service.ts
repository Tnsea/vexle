import { createHmac, randomUUID } from "node:crypto";

import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type SocialBlockRow,
  type SocialReportReason,
  type SocialSafetySource,
  type SocialSafetySubjectRow,
} from "@/server/db";
import type {
  SocialBlockMutationResponse,
  SocialReportMutationResponse,
  SocialSafetyStateResponse,
} from "@/types/api";

export const SOCIAL_SAFETY_RULES_VERSION = "social-safety-v1" as const;
export const SOCIAL_BLOCK_LIMIT = 100;
export const SOCIAL_REPORT_DAILY_LIMIT = 20;

const SUBJECT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DEVELOPMENT_SECRET = "vexle-local-social-safety-secret-change-before-production";
const REPORT_REASONS = new Set<SocialReportReason>([
  "abusive-name",
  "impersonation",
  "harassment",
  "spam",
  "other",
]);
const CONTROL_PATTERN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u;
const CONTACT_PATTERN = /(?:https?:\/\/|www\.|\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b)/iu;

export class SocialSafetyServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function socialSafetySecret() {
  const configured = process.env.VEXLE_SOCIAL_SAFETY_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new SocialSafetyServiceError(
    503,
    "SOCIAL_SAFETY_NOT_CONFIGURED",
    "Social Safety is not configured on this server.",
  );
}

export function socialSafetySubjectKey(viewerSessionId: string, subjectSessionId: string) {
  return createHmac("sha256", socialSafetySecret())
    .update(`social-safety-subject-v1:${viewerSessionId}:${subjectSessionId}`)
    .digest("base64url");
}

function activePairBlock(
  blocks: SocialBlockRow[],
  viewerSessionId: string,
  subjectSessionId: string,
) {
  return blocks.some((block) =>
    block.status === "active" &&
    ((block.blocker_session_id === viewerSessionId && block.subject_session_id === subjectSessionId) ||
      (block.blocker_session_id === subjectSessionId && block.subject_session_id === viewerSessionId)),
  );
}

export async function socialSafetyProjection(
  viewerSessionId: string,
  subjectSessionIds: string[],
) {
  const blocks = await getDatabase().listSocialBlocks(viewerSessionId);
  return new Map(subjectSessionIds.map((subjectSessionId) => {
    const blocked = activePairBlock(blocks, viewerSessionId, subjectSessionId);
    return [subjectSessionId, {
      blocked,
      subjectKey: blocked ? null : socialSafetySubjectKey(viewerSessionId, subjectSessionId),
    }];
  }));
}

export async function isSocialPairBlocked(
  viewerSessionId: string,
  subjectSessionId: string,
) {
  return activePairBlock(
    await getDatabase().listSocialBlocks(viewerSessionId),
    viewerSessionId,
    subjectSessionId,
  );
}

async function connectedOwner(rawSessionId: string) {
  const context = await getDatabase().getAccountBySession(rawSessionId);
  if (!context) {
    throw new SocialSafetyServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before using Social Safety controls.",
    );
  }
  return context.account.owner_session_id;
}

function mergeSubjects(rows: SocialSafetySubjectRow[]) {
  const merged = new Map<string, SocialSafetySubjectRow>();
  for (const row of rows) {
    const current = merged.get(row.subject_session_id);
    if (!current) {
      merged.set(row.subject_session_id, {
        ...row,
        sources: [...new Set(row.sources)],
      });
      continue;
    }
    current.sources = [...new Set([...current.sources, ...row.sources])];
    if (current.display_name_snapshot === "Vexle player" && row.display_name_snapshot) {
      current.display_name_snapshot = row.display_name_snapshot;
    }
  }
  return [...merged.values()];
}

async function resolveSubject(
  ownerSessionId: string,
  rawSubjectKey: string,
  requiredSource?: SocialSafetySource,
) {
  if (!SUBJECT_KEY_PATTERN.test(rawSubjectKey)) {
    throw new SocialSafetyServiceError(
      404,
      "SOCIAL_SAFETY_SUBJECT_NOT_FOUND",
      "That safety action is no longer available.",
    );
  }
  const rows = mergeSubjects(await getDatabase().listSocialSafetySubjects(ownerSessionId));
  const subject = rows.find((row) =>
    socialSafetySubjectKey(ownerSessionId, row.subject_session_id) === rawSubjectKey,
  );
  if (!subject || subject.subject_session_id === ownerSessionId) {
    throw new SocialSafetyServiceError(
      404,
      "SOCIAL_SAFETY_SUBJECT_NOT_FOUND",
      "That safety action is no longer available.",
    );
  }
  if (requiredSource && !subject.sources.includes(requiredSource)) {
    throw new SocialSafetyServiceError(
      404,
      "SOCIAL_SAFETY_SUBJECT_NOT_FOUND",
      "That safety action is no longer available.",
    );
  }
  return subject;
}

function normalizeReportNote(value: string | null | undefined) {
  if (value === undefined || value === null) return null;
  const normalized = value.normalize("NFKC").replace(/\r\n?/gu, "\n").trim();
  if (!normalized) return null;
  if (
    [...normalized].length > 500 ||
    CONTROL_PATTERN.test(normalized) ||
    CONTACT_PATTERN.test(normalized) ||
    /[<>]/u.test(normalized)
  ) {
    throw new SocialSafetyServiceError(
      400,
      "SOCIAL_REPORT_NOTE_INVALID",
      "The optional report note must be plain text without links and at most 500 characters.",
    );
  }
  return normalized;
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof DatabaseValidationError) {
    throw new SocialSafetyServiceError(
      400,
      "SOCIAL_SAFETY_REQUEST_INVALID",
      "The Social Safety request is invalid.",
    );
  }
  if (!(error instanceof DatabaseConflictError)) throw error;
  if (/SOCIAL_BLOCK_LIMIT/.test(error.message)) {
    throw new SocialSafetyServiceError(
      409,
      "SOCIAL_BLOCK_LIMIT",
      "This profile already has 100 active blocks. Unblock someone before adding another.",
    );
  }
  if (/SOCIAL_REPORT_LIMIT/.test(error.message)) {
    throw new SocialSafetyServiceError(
      429,
      "SOCIAL_REPORT_LIMIT",
      "The daily report limit has been reached. Try again after the next UTC day.",
    );
  }
  if (/SOCIAL_SAFETY_REQUEST_CONFLICT/.test(error.message)) {
    throw new SocialSafetyServiceError(
      409,
      "SOCIAL_SAFETY_REQUEST_CONFLICT",
      "That request ID is already attached to another safety action.",
    );
  }
  throw new SocialSafetyServiceError(
    409,
    "SOCIAL_SAFETY_CONFLICT",
    "The Social Safety request conflicted with saved state.",
  );
}

export async function getSocialSafetyState(
  rawSessionId: string | null,
  now = new Date(),
): Promise<SocialSafetyStateResponse> {
  const context = rawSessionId
    ? await getDatabase().getAccountBySession(rawSessionId)
    : undefined;
  if (!context) {
    return {
      serverNow: now.toISOString(),
      rulesVersion: SOCIAL_SAFETY_RULES_VERSION,
      accountRequired: true,
      blocks: [],
    };
  }
  const ownerSessionId = context.account.owner_session_id;
  const blocks = (await getDatabase().listSocialBlocks(ownerSessionId))
    .filter((row) => row.blocker_session_id === ownerSessionId && row.status === "active")
    .sort((left, right) => right.created_at - left.created_at);
  return {
    serverNow: now.toISOString(),
    rulesVersion: SOCIAL_SAFETY_RULES_VERSION,
    accountRequired: false,
    blocks: blocks.map((row) => ({
      subjectKey: socialSafetySubjectKey(ownerSessionId, row.subject_session_id),
      displayName: row.display_name_snapshot,
      blockedAt: new Date(row.created_at).toISOString(),
    })),
  };
}

export async function mutateSocialBlock(
  rawSessionId: string,
  input: { action: "block" | "unblock"; subjectKey: string; requestId: string },
  now = new Date(),
): Promise<SocialBlockMutationResponse> {
  const ownerSessionId = await connectedOwner(rawSessionId);
  const subject = await resolveSubject(ownerSessionId, input.subjectKey);
  let saved: Awaited<ReturnType<ReturnType<typeof getDatabase>["mutateSocialBlock"]>>;
  try {
    saved = await getDatabase().mutateSocialBlock({
      id: randomUUID(),
      sessionId: ownerSessionId,
      subjectSessionId: subject.subject_session_id,
      displayName: subject.display_name_snapshot,
      action: input.action,
      requestId: input.requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    ...(await getSocialSafetyState(rawSessionId, now)),
    action: input.action,
    deduplicated: saved.deduplicated,
  };
}

export async function createSocialReport(
  rawSessionId: string,
  input: {
    subjectKey: string;
    source: SocialSafetySource;
    reason: SocialReportReason;
    note?: string | null;
    requestId: string;
  },
  now = new Date(),
): Promise<SocialReportMutationResponse> {
  if (!REPORT_REASONS.has(input.reason)) {
    throw new SocialSafetyServiceError(
      400,
      "SOCIAL_REPORT_REASON_INVALID",
      "Choose a valid report reason.",
    );
  }
  const ownerSessionId = await connectedOwner(rawSessionId);
  const subject = await resolveSubject(ownerSessionId, input.subjectKey, input.source);
  return createResolvedSocialReport(
    rawSessionId,
    {
      subjectSessionId: subject.subject_session_id,
      displayName: subject.display_name_snapshot,
    },
    input,
    now,
  );
}

export async function createResolvedSocialReport(
  rawSessionId: string,
  subject: { subjectSessionId: string; displayName: string },
  input: {
    source: SocialSafetySource;
    reason: SocialReportReason;
    note?: string | null;
    requestId: string;
  },
  now = new Date(),
): Promise<SocialReportMutationResponse> {
  if (!REPORT_REASONS.has(input.reason)) {
    throw new SocialSafetyServiceError(
      400,
      "SOCIAL_REPORT_REASON_INVALID",
      "Choose a valid report reason.",
    );
  }
  const ownerSessionId = await connectedOwner(rawSessionId);
  if (ownerSessionId === subject.subjectSessionId) {
    throw new SocialSafetyServiceError(
      404,
      "SOCIAL_SAFETY_SUBJECT_NOT_FOUND",
      "That safety action is no longer available.",
    );
  }
  let saved: Awaited<ReturnType<ReturnType<typeof getDatabase>["createSocialReport"]>>;
  try {
    saved = await getDatabase().createSocialReport({
      id: randomUUID(),
      sessionId: ownerSessionId,
      subjectSessionId: subject.subjectSessionId,
      displayName: subject.displayName,
      source: input.source,
      reason: input.reason,
      note: normalizeReportNote(input.note),
      requestId: input.requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    serverNow: now.toISOString(),
    rulesVersion: SOCIAL_SAFETY_RULES_VERSION,
    received: true,
    source: saved.record.source,
    reason: saved.record.reason,
    reportedAt: new Date(saved.record.created_at).toISOString(),
    deduplicated: saved.deduplicated,
  };
}
