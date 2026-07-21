import { createHash, createHmac, randomUUID } from "node:crypto";

import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type FriendInviteRow,
} from "@/server/db";
import type {
  AcceptFriendInviteResponse,
  FriendConnectionView,
  FriendInviteMeResponse,
  FriendInviteMutationResponse,
  PublicFriendInviteResponse,
} from "@/types/api";
import {
  isSocialPairBlocked,
  socialSafetyProjection,
} from "@/server/social-safety-service";
import { getPublishedPublicProfileUrls } from "@/server/public-profile-service";

export const FRIEND_INVITE_RULES_VERSION = "friend-invite-v1" as const;
export const FRIEND_INVITE_TTL_MS = 30 * 24 * 60 * 60_000;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DEVELOPMENT_SECRET = "vexle-local-friend-invite-secret-change-before-production";

export class FriendInviteServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function friendInviteSecret() {
  const configured = process.env.VEXLE_FRIEND_INVITE_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new FriendInviteServiceError(
    503,
    "FRIEND_INVITES_NOT_CONFIGURED",
    "Friend Invites are not configured on this server.",
  );
}

function inviteToken(inviteId: string, requestId: string) {
  return createHmac("sha256", friendInviteSecret())
    .update(`friend-invite-token-v1:${inviteId}:${requestId}`)
    .digest("base64url");
}

export function friendInviteTokenHash(token: string) {
  if (!TOKEN_PATTERN.test(token)) {
    throw new FriendInviteServiceError(
      404,
      "FRIEND_INVITE_NOT_FOUND",
      "This Friend Invite is unavailable.",
    );
  }
  return `sha256:${createHash("sha256")
    .update(`friend-invite-token-hash-v1:${token}`)
    .digest("hex")}`;
}

function recordToken(invite: FriendInviteRow) {
  const token = inviteToken(invite.id, invite.request_id);
  if (friendInviteTokenHash(token) !== invite.token_hash) {
    throw new FriendInviteServiceError(
      503,
      "FRIEND_INVITE_SECRET_CHANGED",
      "This Friend Invite cannot be restored with the current server key.",
    );
  }
  return token;
}

function inviteUrl(origin: string, invite: FriendInviteRow) {
  return `${origin}/invite/${recordToken(invite)}`;
}

function publicDisplayName(profile: {
  display_name: string | null;
  ranking_visible: boolean;
  recall_ranking_visible: boolean;
}) {
  return profile.display_name && (profile.ranking_visible || profile.recall_ranking_visible)
    ? profile.display_name
    : null;
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof DatabaseValidationError) {
    throw new FriendInviteServiceError(
      400,
      "FRIEND_INVITE_REQUEST_INVALID",
      "The Friend Invite request is invalid.",
    );
  }
  if (!(error instanceof DatabaseConflictError)) throw error;
  const message = error.message;
  if (/FRIEND_ACCOUNT_REQUIRED/.test(message)) {
    throw new FriendInviteServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before creating a personal Friend Invite.",
    );
  }
  if (/FRIEND_INVITE_SELF/.test(message)) {
    throw new FriendInviteServiceError(
      409,
      "FRIEND_INVITE_SELF",
      "A recovery profile cannot accept its own Friend Invite.",
    );
  }
  if (/FRIEND_INVITE_BLOCKED/.test(message)) {
    throw new FriendInviteServiceError(
      409,
      "FRIEND_INVITE_UNAVAILABLE",
      "This Friend Invite cannot be accepted.",
    );
  }
  if (/FRIEND_INVITE_UNAVAILABLE/.test(message)) {
    throw new FriendInviteServiceError(
      410,
      "FRIEND_INVITE_UNAVAILABLE",
      "This Friend Invite is no longer active.",
    );
  }
  if (/FRIEND_INVITE_REQUEST_CONFLICT/.test(message)) {
    throw new FriendInviteServiceError(
      409,
      "FRIEND_INVITE_REQUEST_CONFLICT",
      "That request ID is already attached to another Friend Invite action.",
    );
  }
  throw new FriendInviteServiceError(
    409,
    "FRIEND_INVITE_CONFLICT",
    "The Friend Invite request conflicted with saved state.",
  );
}

async function connectionViews(sessionId: string) {
  const rows = await getDatabase().listFriendConnections(sessionId);
  const safety = await socialSafetyProjection(
    sessionId,
    rows.map((row) => row.other_session_id),
  );
  const visibleRows = rows.filter(
    (row) => !safety.get(row.other_session_id)?.blocked,
  );
  const profileUrls = await getPublishedPublicProfileUrls(
    visibleRows.map((row) => row.other_session_id),
  );
  const connections: FriendConnectionView[] = visibleRows.map((row) => ({
    role: row.role,
    displayName: row.public_display_name,
    profileUrl: profileUrls.get(row.other_session_id) ?? null,
    safetySubjectKey: safety.get(row.other_session_id)?.subjectKey ?? "",
    acceptedAt: new Date(row.connection.accepted_at).toISOString(),
    sharedChallenges: row.shared_challenges,
    sharedDays: row.shared_days,
    lastSharedAt:
      row.last_shared_at === null ? null : new Date(row.last_shared_at).toISOString(),
  }));
  return {
    rows: visibleRows,
    connections,
    summary: {
      acceptedConnections: connections.length,
      sharedChallenges: connections.reduce((sum, row) => sum + row.sharedChallenges, 0),
      sharedDays: new Set(rows.flatMap((row) => row.shared_date_keys)).size,
    },
  };
}

export async function getFriendInviteCenter(
  rawSessionId: string | null,
  origin: string,
  now = new Date(),
): Promise<FriendInviteMeResponse> {
  const database = getDatabase();
  const context = rawSessionId ? await database.getAccountBySession(rawSessionId) : undefined;
  if (!context) {
    return {
      serverNow: now.toISOString(),
      rulesVersion: FRIEND_INVITE_RULES_VERSION,
      accountRequired: true,
      invite: null,
      summary: { acceptedConnections: 0, sharedChallenges: 0, sharedDays: 0 },
      connections: [],
    };
  }
  const ownerSessionId = context.account.owner_session_id;
  const [invite, connectionState] = await Promise.all([
    database.getActiveFriendInvite(ownerSessionId, now.getTime()),
    connectionViews(ownerSessionId),
  ]);
  return {
    serverNow: now.toISOString(),
    rulesVersion: FRIEND_INVITE_RULES_VERSION,
    accountRequired: false,
    invite: invite
      ? {
          url: inviteUrl(origin, invite),
          createdAt: new Date(invite.created_at).toISOString(),
          expiresAt: new Date(invite.expires_at).toISOString(),
        }
      : null,
    summary: connectionState.summary,
    connections: connectionState.connections,
  };
}

export async function createOrRotateFriendInvite(
  rawSessionId: string,
  requestId: string,
  action: "create" | "rotate",
  origin: string,
  now = new Date(),
): Promise<FriendInviteMutationResponse> {
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) {
    throw new FriendInviteServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before creating a personal Friend Invite.",
    );
  }
  const inviteId = randomUUID();
  const token = inviteToken(inviteId, requestId);
  let saved: Awaited<ReturnType<typeof database.createFriendInvite>>;
  try {
    saved = await database.createFriendInvite({
      id: inviteId,
      sessionId: context.account.owner_session_id,
      requestId,
      tokenHash: friendInviteTokenHash(token),
      expiresAt: now.getTime() + FRIEND_INVITE_TTL_MS,
      rotate: action === "rotate",
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  const state = await getFriendInviteCenter(rawSessionId, origin, now);
  return { ...state, deduplicated: saved.deduplicated };
}

export async function getPublicFriendInvite(
  token: string,
  now = new Date(),
): Promise<PublicFriendInviteResponse> {
  const database = getDatabase();
  const invite = await database.findFriendInviteByTokenHash(friendInviteTokenHash(token));
  if (!invite) {
    throw new FriendInviteServiceError(
      404,
      "FRIEND_INVITE_NOT_FOUND",
      "This Friend Invite is unavailable.",
    );
  }
  const status = invite.status === "revoked"
    ? "revoked"
    : invite.expires_at <= now.getTime()
      ? "expired"
      : "active";
  const profile = status === "active"
    ? await database.getRankingProfile(invite.owner_session_id)
    : null;
  return {
    serverNow: now.toISOString(),
    rulesVersion: FRIEND_INVITE_RULES_VERSION,
    invite: {
      status,
      displayName: profile ? publicDisplayName(profile) : null,
      expiresAt: status === "active" ? new Date(invite.expires_at).toISOString() : null,
    },
  };
}

export async function acceptFriendInvite(
  token: string,
  rawSessionId: string,
  requestId: string,
  now = new Date(),
): Promise<AcceptFriendInviteResponse> {
  const database = getDatabase();
  const tokenHash = friendInviteTokenHash(token);
  const invite = await database.findFriendInviteByTokenHash(tokenHash);
  if (invite) {
    const inviteeSessionId = await database.resolveSessionId(rawSessionId);
    const inviterSessionId = await database.resolveSessionId(invite.owner_session_id);
    if (
      inviteeSessionId !== inviterSessionId &&
      await isSocialPairBlocked(inviteeSessionId, inviterSessionId)
    ) {
      throw new FriendInviteServiceError(
        409,
        "FRIEND_INVITE_UNAVAILABLE",
        "This Friend Invite cannot be accepted.",
      );
    }
  }
  let saved: Awaited<ReturnType<typeof database.acceptFriendInvite>>;
  try {
    saved = await database.acceptFriendInvite({
      tokenHash,
      sessionId: rawSessionId,
      connectionId: randomUUID(),
      requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  const profile = await database.getRankingProfile(saved.invite.owner_session_id);
  return {
    serverNow: now.toISOString(),
    rulesVersion: FRIEND_INVITE_RULES_VERSION,
    accepted: true,
    deduplicated: saved.deduplicated,
    displayName: publicDisplayName(profile),
    acceptedAt: new Date(saved.connection.accepted_at).toISOString(),
    next: { playPath: "/", accountPath: "/account/" },
  };
}
