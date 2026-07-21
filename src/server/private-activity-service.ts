import { createHash, createHmac } from "node:crypto";

import { findFlag } from "@/lib/flag-catalog";
import { drawChallengePathForActivity } from "@/server/challenge-service";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type PrivateActivitySourceKind,
  type PrivateActivitySourceRow,
} from "@/server/db";
import type {
  PrivateActivityCategory,
  PrivateActivityEventView,
  PrivateActivityInboxResponse,
  PrivateActivityMutationResponse,
} from "@/types/api";

export const PRIVATE_ACTIVITY_RULES_VERSION = "private-activity-v1" as const;
export const PRIVATE_ACTIVITY_RETENTION_DAYS = 30 as const;
export const PRIVATE_ACTIVITY_MAX_EVENTS = 100 as const;

const RETENTION_MS = PRIVATE_ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1_000;
const EVENT_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DEVELOPMENT_SECRET = "vexle-local-private-activity-secret-change-before-production";

export class PrivateActivityServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function activitySecret() {
  const configured = process.env.VEXLE_ACTIVITY_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new PrivateActivityServiceError(
    503,
    "PRIVATE_ACTIVITY_NOT_CONFIGURED",
    "Private activity is not configured on this server.",
  );
}

function sourceIdentity(row: PrivateActivitySourceRow) {
  return `${PRIVATE_ACTIVITY_RULES_VERSION}:${row.kind}:${row.source_key}:${row.occurred_at}`;
}

function eventFingerprint(row: PrivateActivitySourceRow) {
  return `sha256:${createHash("sha256")
    .update(`private-activity-fingerprint-v1:${sourceIdentity(row)}`)
    .digest("hex")}`;
}

function eventKey(row: PrivateActivitySourceRow) {
  return createHmac("sha256", activitySecret())
    .update(`private-activity-key-v1:${sourceIdentity(row)}`)
    .digest("base64url");
}

function category(kind: PrivateActivitySourceKind): PrivateActivityCategory {
  if (kind === "friend-accepted") return "friend";
  if (kind.startsWith("league-")) return "league";
  return "challenge";
}

function challengeAction(row: PrivateActivitySourceRow) {
  if (!row.challenge_id || !row.challenge_request_id || !row.challenge_token_hash) {
    throw new DatabaseValidationError("The private Challenge activity source is incomplete.");
  }
  return drawChallengePathForActivity({
    id: row.challenge_id,
    request_id: row.challenge_request_id,
    token_hash: row.challenge_token_hash,
  });
}

function copyFor(row: PrivateActivitySourceRow): {
  title: string;
  body: string;
  actionUrl: string;
} {
  const actor = row.actor_display_name || "A Vexle player";
  const league = row.context_label || "your Private League";
  const country = row.context_label
    ? findFlag(row.context_label)?.country ?? "the same flag"
    : "the same flag";
  switch (row.kind) {
    case "friend-accepted":
      return {
        title: "Friend invite accepted",
        body: `${actor} is now in your private Friend list.`,
        actionUrl: "/account/#friends",
      };
    case "challenge-accepted":
      return {
        title: "Challenge accepted",
        body: `The other player started your ${country} Challenge.`,
        actionUrl: challengeAction(row),
      };
    case "challenge-completed":
      return {
        title: "Challenge ready to compare",
        body: `Both ${country} drawings are complete.`,
        actionUrl: challengeAction(row),
      };
    case "rematch-ready":
      return {
        title: "A fresh Rematch is ready",
        body: `The other player invited you to draw ${country} again.`,
        actionUrl: challengeAction(row),
      };
    case "league-join-requested":
      return {
        title: "League approval requested",
        body: `${actor} asked to join ${league}.`,
        actionUrl: "/account/#leagues",
      };
    case "league-member-joined":
      return {
        title: "League member joined",
        body: `${actor} joined ${league}.`,
        actionUrl: "/account/#leagues",
      };
    case "league-request-approved":
      return {
        title: "League request approved",
        body: `You can now take part in ${league}.`,
        actionUrl: "/account/#leagues",
      };
    case "league-request-rejected":
      return {
        title: "League request not approved",
        body: `Your request to join ${league} was closed.`,
        actionUrl: "/account/#leagues",
      };
    case "league-member-removed":
      return {
        title: "League membership ended",
        body: `You were removed from ${league}.`,
        actionUrl: "/account/#leagues",
      };
    case "league-member-left":
      return {
        title: "League member left",
        body: `${actor} left ${league}.`,
        actionUrl: "/account/#leagues",
      };
    case "league-closed":
      return {
        title: "Private League closed",
        body: `${league} was closed by its Owner.`,
        actionUrl: "/account/#leagues",
      };
  }
}

interface ActivityProjection {
  response: PrivateActivityInboxResponse;
  sources: Array<{
    source: PrivateActivitySourceRow;
    eventKey: string;
    fingerprint: string;
  }>;
}

async function projectPrivateActivity(
  rawSessionId: string | null,
  now: Date,
): Promise<ActivityProjection> {
  const database = getDatabase();
  const empty: PrivateActivityInboxResponse = {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_ACTIVITY_RULES_VERSION,
    accountRequired: true,
    retentionDays: PRIVATE_ACTIVITY_RETENTION_DAYS,
    maxEvents: PRIVATE_ACTIVITY_MAX_EVENTS,
    unreadCount: 0,
    events: [],
  };
  if (!rawSessionId) return { response: empty, sources: [] };
  const account = await database.getAccountBySession(rawSessionId);
  if (!account) return { response: empty, sources: [] };
  const ownerSessionId = account.account.owner_session_id;
  const [sourceRows, readRows] = await Promise.all([
    database.listPrivateActivitySources(
      ownerSessionId,
      Math.max(0, now.getTime() - RETENTION_MS),
      PRIVATE_ACTIVITY_MAX_EVENTS,
    ),
    database.listPrivateActivityReads(ownerSessionId),
  ]);
  const readByFingerprint = new Map(
    readRows.map((row) => [row.event_fingerprint, row.read_at]),
  );
  const sources = sourceRows.map((source) => ({
    source,
    eventKey: eventKey(source),
    fingerprint: eventFingerprint(source),
  }));
  const events: PrivateActivityEventView[] = sources.map(({ source, eventKey, fingerprint }) => {
    const content = copyFor(source);
    const readAt = readByFingerprint.get(fingerprint) ?? null;
    return {
      eventKey,
      category: category(source.kind),
      kind: source.kind,
      ...content,
      occurredAt: new Date(source.occurred_at).toISOString(),
      readAt: readAt === null ? null : new Date(readAt).toISOString(),
    };
  });
  return {
    response: {
      ...empty,
      accountRequired: false,
      unreadCount: events.filter((event) => event.readAt === null).length,
      events,
    },
    sources,
  };
}

export async function getPrivateActivityInbox(
  rawSessionId: string | null,
  now = new Date(),
) {
  return (await projectPrivateActivity(rawSessionId, now)).response;
}

export async function markPrivateActivityRead(
  rawSessionId: string,
  input:
    | { action: "mark-one"; eventKey: string; requestId: string }
    | { action: "mark-all"; requestId: string },
  now = new Date(),
): Promise<PrivateActivityMutationResponse> {
  const database = getDatabase();
  const account = await database.getAccountBySession(rawSessionId);
  if (!account) {
    throw new PrivateActivityServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before marking private activity.",
    );
  }
  const projection = await projectPrivateActivity(rawSessionId, now);
  let selected = projection.sources;
  if (input.action === "mark-one") {
    if (!EVENT_KEY_PATTERN.test(input.eventKey)) {
      throw new PrivateActivityServiceError(
        404,
        "PRIVATE_ACTIVITY_NOT_FOUND",
        "That private activity item is unavailable.",
      );
    }
    const match = projection.sources.find((item) => item.eventKey === input.eventKey);
    if (!match) {
      throw new PrivateActivityServiceError(
        404,
        "PRIVATE_ACTIVITY_NOT_FOUND",
        "That private activity item is unavailable.",
      );
    }
    selected = [match];
  }
  const fingerprints = selected.map((item) => item.fingerprint);
  const requestDigest = `sha256:${createHash("sha256")
    .update(
      `private-activity-read-v1:${input.action}:${fingerprints.slice().sort().join(",")}`,
    )
    .digest("hex")}`;
  let mutation;
  try {
    mutation = await database.markPrivateActivityRead({
      sessionId: account.account.owner_session_id,
      requestId: input.requestId,
      requestDigest,
      eventFingerprints: fingerprints,
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseValidationError) {
      throw new PrivateActivityServiceError(
        400,
        "PRIVATE_ACTIVITY_REQUEST_INVALID",
        "The private activity request is invalid.",
      );
    }
    if (error instanceof DatabaseConflictError) {
      throw new PrivateActivityServiceError(
        409,
        "PRIVATE_ACTIVITY_REQUEST_CONFLICT",
        "That request ID is already attached to another activity action.",
      );
    }
    throw error;
  }
  const next = await getPrivateActivityInbox(rawSessionId, now);
  return {
    ...next,
    deduplicated: mutation.deduplicated,
    markedRead: mutation.marked_read,
  };
}
