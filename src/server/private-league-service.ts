import { createHash, createHmac, randomUUID } from "node:crypto";

import { buildPrivateLeagueRanking, normalizePrivateLeagueName, PrivateLeagueNameError } from "@/lib/private-leagues";
import { getCollectibles, getWorldMap } from "@/server/collection-service";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type PrivateLeagueMemberRow,
  type PrivateLeagueMutationRecord,
  type PrivateLeagueRow,
  type PrivateLeagueSummaryRecord,
} from "@/server/db";
import { getStats } from "@/server/game-service";
import { getPublishedPublicProfileUrls } from "@/server/public-profile-service";
import { belongsToPublishedFlagModel } from "@/server/ranking-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import {
  isSocialPairBlocked,
  socialSafetyProjection,
} from "@/server/social-safety-service";
import type {
  CreatePrivateLeagueResponse,
  JoinPrivateLeagueResponse,
  PrivateLeagueCenterResponse,
  PrivateLeagueDetailResponse,
  PrivateLeagueInviteCapability,
  PrivateLeagueJoinPolicy,
  PrivateLeagueMemberView,
  PrivateLeagueMutationResponse,
  PrivateLeaguePublicProfileResponse,
  PrivateLeagueRankingPeriod,
  PrivateLeagueSummary,
  PublicPrivateLeagueInviteResponse,
} from "@/types/api";

export const PRIVATE_LEAGUE_RULES_VERSION = "private-league-v1" as const;

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DEVELOPMENT_SECRET = "vexle-local-private-league-secret-change-before-production";

export class PrivateLeagueServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function privateLeagueSecret() {
  const configured = process.env.VEXLE_LEAGUE_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new PrivateLeagueServiceError(
    503,
    "PRIVATE_LEAGUES_NOT_CONFIGURED",
    "Private Leagues are not configured on this server.",
  );
}

function privateLeagueToken(leagueId: string, requestId: string) {
  return createHmac("sha256", privateLeagueSecret())
    .update(`private-league-token-v1:${leagueId}:${requestId}`)
    .digest("base64url");
}

export function privateLeagueTokenHash(token: string) {
  if (!TOKEN_PATTERN.test(token)) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_INVITE_NOT_FOUND",
      "This Private League invite is unavailable.",
    );
  }
  return `sha256:${createHash("sha256")
    .update(`private-league-token-hash-v1:${token}`)
    .digest("hex")}`;
}

function recordToken(league: PrivateLeagueRow) {
  const token = privateLeagueToken(league.id, league.invite_request_id);
  if (privateLeagueTokenHash(token) !== league.invite_token_hash) {
    throw new PrivateLeagueServiceError(
      503,
      "PRIVATE_LEAGUE_SECRET_CHANGED",
      "This Private League invite cannot be restored with the current server key.",
    );
  }
  return token;
}

function inviteCapability(origin: string, league: PrivateLeagueRow): PrivateLeagueInviteCapability {
  const code = recordToken(league);
  return { code, url: `${origin}/league/${code}` };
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

function summaryView(record: PrivateLeagueSummaryRecord): PrivateLeagueSummary {
  return {
    id: record.league.id,
    name: record.league.name,
    status: record.league.status,
    joinPolicy: record.league.join_policy,
    maxMembers: 25,
    memberCount: record.active_count,
    pendingCount: record.pending_count,
    viewer: {
      memberId: record.viewer.id,
      role: record.viewer.role,
      status: record.viewer.status,
    },
    createdAt: new Date(record.league.created_at).toISOString(),
    closedAt:
      record.league.closed_at === null
        ? null
        : new Date(record.league.closed_at).toISOString(),
  };
}

function memberView(
  member: PrivateLeagueMemberRow,
  viewer: PrivateLeagueMemberRow,
  league: PrivateLeagueRow,
  safety: { blocked: boolean; subjectKey: string | null } | undefined,
  profileUrl: string | null,
): PrivateLeagueMemberView {
  const blocked = member.id !== viewer.id && safety?.blocked === true;
  return {
    id: member.id,
    displayName: blocked ? "Blocked member" : member.display_name_snapshot,
    role: member.role,
    status: member.status,
    joinedAt: member.joined_at === null ? null : new Date(member.joined_at).toISOString(),
    requestedAt: new Date(member.requested_at).toISOString(),
    exitedAt: member.exited_at === null ? null : new Date(member.exited_at).toISOString(),
    profileAvailable:
      league.status === "active" &&
      viewer.status === "active" &&
      member.status === "active" &&
      member.session_id !== null &&
      !blocked,
    isViewer: member.id === viewer.id,
    blocked,
    profileUrl:
      member.id === viewer.id ||
      league.status !== "active" ||
      viewer.status !== "active" ||
      member.status !== "active" ||
      blocked
        ? null
        : profileUrl,
    safetySubjectKey:
      member.id === viewer.id || member.session_id === null || blocked
        ? null
        : safety?.subjectKey ?? null,
  };
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof DatabaseValidationError) {
    throw new PrivateLeagueServiceError(
      400,
      "PRIVATE_LEAGUE_REQUEST_INVALID",
      "The Private League request is invalid.",
    );
  }
  if (!(error instanceof DatabaseConflictError)) throw error;
  const message = error.message;
  if (/LEAGUE_ACCOUNT_REQUIRED/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before creating or joining a Private League.",
    );
  }
  if (/LEAGUE_PUBLIC_NAME_REQUIRED/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "PUBLIC_NAME_REQUIRED",
      "Set a public Ranking name before creating or joining a Private League.",
    );
  }
  if (/LEAGUE_INVITE_UNAVAILABLE|LEAGUE_CLOSED/.test(message)) {
    throw new PrivateLeagueServiceError(
      410,
      "PRIVATE_LEAGUE_INVITE_UNAVAILABLE",
      "This Private League invite is no longer active.",
    );
  }
  if (/LEAGUE_PENDING_FULL/.test(message)) {
    throw new PrivateLeagueServiceError(
      429,
      "PRIVATE_LEAGUE_PENDING_FULL",
      "This League already has 25 join requests waiting for review.",
    );
  }
  if (/LEAGUE_FULL/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "PRIVATE_LEAGUE_FULL",
      "This Private League already has 25 active members.",
    );
  }
  if (/LEAGUE_OWNER_REQUIRED|LEAGUE_OWNER_PROTECTED|LEAGUE_FORBIDDEN/.test(message)) {
    throw new PrivateLeagueServiceError(
      403,
      "PRIVATE_LEAGUE_FORBIDDEN",
      "You do not have permission to perform that League action.",
    );
  }
  if (/LEAGUE_NOT_FOUND|LEAGUE_MEMBER_NOT_FOUND/.test(message)) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_NOT_FOUND",
      "That Private League or member was not found.",
    );
  }
  if (/LEAGUE_OWNER_MUST_CLOSE/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "PRIVATE_LEAGUE_OWNER_MUST_CLOSE",
      "The Owner must close the League instead of leaving it.",
    );
  }
  if (/LEAGUE_MEMBER_NOT_ACTIVE|LEAGUE_MEMBER_NOT_PENDING/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "PRIVATE_LEAGUE_MEMBER_STATE_CHANGED",
      "That League member state has already changed. Refresh and try again.",
    );
  }
  if (/LEAGUE_REQUEST_CONFLICT/.test(message)) {
    throw new PrivateLeagueServiceError(
      409,
      "PRIVATE_LEAGUE_REQUEST_CONFLICT",
      "That request ID is already attached to another League action.",
    );
  }
  throw new PrivateLeagueServiceError(
    409,
    "PRIVATE_LEAGUE_CONFLICT",
    "The Private League request conflicted with saved state.",
  );
}

async function connectedIdentity(rawSessionId: string) {
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) {
    throw new PrivateLeagueServiceError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Connect a recovery profile before creating or joining a Private League.",
    );
  }
  return { ownerSessionId: context.account.owner_session_id };
}

async function eligibleIdentity(rawSessionId: string) {
  const identity = await connectedIdentity(rawSessionId);
  const profile = await getDatabase().getRankingProfile(identity.ownerSessionId);
  const displayName = publicDisplayName(profile);
  if (!displayName) {
    throw new PrivateLeagueServiceError(
      409,
      "PUBLIC_NAME_REQUIRED",
      "Set a public Ranking name before creating or joining a Private League.",
    );
  }
  return { ...identity, displayName };
}

export async function getPrivateLeagueCenter(
  rawSessionId: string | null,
  now = new Date(),
): Promise<PrivateLeagueCenterResponse> {
  const database = getDatabase();
  const context = rawSessionId ? await database.getAccountBySession(rawSessionId) : undefined;
  if (!context) {
    return {
      serverNow: now.toISOString(),
      rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
      prerequisites: { accountConnected: false, publicDisplayName: null },
      leagues: [],
    };
  }
  const ownerSessionId = context.account.owner_session_id;
  const [profile, rows] = await Promise.all([
    database.getRankingProfile(ownerSessionId),
    database.listPrivateLeagues(ownerSessionId),
  ]);
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    prerequisites: {
      accountConnected: true,
      publicDisplayName: publicDisplayName(profile),
    },
    leagues: rows.map(summaryView),
  };
}

export async function createPrivateLeague(
  rawSessionId: string,
  input: { name: string; joinPolicy: PrivateLeagueJoinPolicy; requestId: string },
  origin: string,
  now = new Date(),
): Promise<CreatePrivateLeagueResponse> {
  const identity = await eligibleIdentity(rawSessionId);
  let name: string;
  try {
    name = normalizePrivateLeagueName(input.name);
  } catch (error) {
    if (error instanceof PrivateLeagueNameError) {
      throw new PrivateLeagueServiceError(400, error.code, error.message);
    }
    throw error;
  }
  const leagueId = randomUUID();
  const token = privateLeagueToken(leagueId, input.requestId);
  let saved: PrivateLeagueMutationRecord;
  try {
    saved = await getDatabase().createPrivateLeague({
      id: leagueId,
      ownerMemberId: randomUUID(),
      sessionId: identity.ownerSessionId,
      displayName: identity.displayName,
      name,
      joinPolicy: input.joinPolicy,
      requestId: input.requestId,
      inviteTokenHash: privateLeagueTokenHash(token),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  const rows = await getDatabase().listPrivateLeagues(identity.ownerSessionId);
  const summary = rows.find((row) => row.league.id === saved.league.id);
  if (!summary) throw new Error("The created Private League projection is missing.");
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    league: summaryView(summary),
    invite: inviteCapability(origin, saved.league),
    deduplicated: saved.deduplicated,
  };
}

export async function getPublicPrivateLeagueInvite(
  token: string,
  now = new Date(),
): Promise<PublicPrivateLeagueInviteResponse> {
  const record = await getDatabase().findPrivateLeagueByTokenHash(
    privateLeagueTokenHash(token),
  );
  if (!record) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_INVITE_NOT_FOUND",
      "This Private League invite is unavailable.",
    );
  }
  const status = record.league.status === "closed"
    ? "closed"
    : record.active_count >= record.league.max_members
      ? "full"
      : "active";
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    invite: {
      status,
      name: record.league.name,
      ownerDisplayName: record.owner.display_name_snapshot,
      joinPolicy: record.league.join_policy,
      memberCount: record.active_count,
      maxMembers: 25,
    },
  };
}

export async function joinPrivateLeague(
  rawSessionId: string,
  token: string,
  requestId: string,
  now = new Date(),
): Promise<JoinPrivateLeagueResponse> {
  const identity = await eligibleIdentity(rawSessionId);
  let saved: PrivateLeagueMutationRecord;
  try {
    saved = await getDatabase().joinPrivateLeague({
      tokenHash: privateLeagueTokenHash(token),
      sessionId: identity.ownerSessionId,
      memberId: randomUUID(),
      displayName: identity.displayName,
      requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  if (!saved.member) throw new Error("The joined Private League member is missing.");
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    league: { id: saved.league.id, name: saved.league.name },
    outcome: saved.deduplicated && saved.member.status === "active"
      ? "already-member"
      : saved.member.status === "pending"
        ? "pending"
        : "joined",
    deduplicated: saved.deduplicated,
    next: { accountPath: "/account/" },
  };
}

export async function getPrivateLeagueDetail(
  rawSessionId: string,
  leagueId: string,
  period: PrivateLeagueRankingPeriod,
  origin: string,
  now = new Date(),
): Promise<PrivateLeagueDetailResponse> {
  const database = getDatabase();
  const identity = await connectedIdentity(rawSessionId);
  const window = period === "today"
    ? { startsOn: now.toISOString().slice(0, 10), endsOn: now.toISOString().slice(0, 10) }
    : {
        startsOn: new Date(Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`) - 6 * 86_400_000)
          .toISOString()
          .slice(0, 10),
        endsOn: now.toISOString().slice(0, 10),
      };
  const record = await database.getPrivateLeagueDetail(
    identity.ownerSessionId,
    leagueId,
    window.startsOn,
    window.endsOn,
  );
  if (!record) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_NOT_FOUND",
      "That Private League was not found for this recovery profile.",
    );
  }
  const viewerIsOwner = record.viewer.role === "owner";
  const viewerCanSeeRoster = record.viewer.status === "active" || record.league.status === "closed";
  const visibleMembers = record.members.filter((member) => {
    if (member.id === record.viewer.id) return true;
    if (!viewerCanSeeRoster) return false;
    if (member.status === "pending") return viewerIsOwner;
    return member.status === "active" || member.status === "left" || member.status === "removed";
  });
  const safety = await socialSafetyProjection(
    identity.ownerSessionId,
    visibleMembers.flatMap((member) => member.session_id ? [member.session_id] : []),
  );
  const safetyByMemberId = new Map(visibleMembers.map((member) => [
    member.id,
    member.session_id ? safety.get(member.session_id) : undefined,
  ]));
  const profileUrls = await getPublishedPublicProfileUrls(
    visibleMembers.flatMap((member) => {
      const memberSafety = safetyByMemberId.get(member.id);
      return member.id !== record.viewer.id &&
        member.status === "active" &&
        member.session_id !== null &&
        memberSafety?.blocked !== true
        ? [member.session_id]
        : [];
    }),
  );
  const publishedLive = record.daily_results.filter((row) =>
    belongsToPublishedFlagModel(row),
  );
  const publishedSnapshots = record.daily_snapshots.filter((row) =>
    belongsToPublishedFlagModel(row),
  );
  const ranking = viewerCanSeeRoster
    ? buildPrivateLeagueRanking({
        members: visibleMembers.map((member) => ({
          memberId: member.id,
          sessionId: member.session_id,
          displayName: member.display_name_snapshot,
          role: member.role,
          status: member.status,
          exitedAt: member.exited_at,
          isViewer: member.id === record.viewer.id,
        })),
        rows: [
          ...publishedLive.map((row) => ({
            memberId: row.member_id,
            dateKey: row.date_key,
            score: row.score,
            algorithmVersion: row.algorithm_version,
            createdAt: row.created_at,
            source: "live" as const,
          })),
          ...publishedSnapshots.map((row) => ({
            memberId: row.member_id,
            dateKey: row.date_key,
            score: row.score,
            algorithmVersion: row.algorithm_version,
            createdAt: row.created_at,
            source: "snapshot" as const,
          })),
        ],
        period,
        algorithmVersion: SCORE_ALGORITHM_VERSION,
        leagueClosed: record.league.status === "closed",
        now,
      })
    : { window, entries: [] };
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    period,
    window: ranking.window,
    league: summaryView(record),
    invite:
      viewerIsOwner && record.viewer.status === "active" && record.league.status === "active"
        ? inviteCapability(origin, record.league)
        : null,
    stats: {
      members: record.active_count,
      pending: viewerIsOwner ? record.pending_count : 0,
      completedToday: ranking.entries.filter(
        (entry) => !entry.former && entry.completedToday,
      ).length,
    },
    members: visibleMembers.map((member) =>
      memberView(
        member,
        record.viewer,
        record.league,
        safetyByMemberId.get(member.id),
        member.session_id ? profileUrls.get(member.session_id) ?? null : null,
      ),
    ),
    ranking: ranking.entries.map((entry) => {
      const memberSafety = safetyByMemberId.get(entry.memberId);
      const blocked = memberSafety?.blocked === true;
      return {
        ...entry,
        displayName: blocked ? "Blocked member" : entry.displayName,
        blocked,
      };
    }),
  };
}

export async function mutatePrivateLeague(
  rawSessionId: string,
  leagueId: string,
  input: {
    action: "set-policy" | "close" | "leave";
    joinPolicy?: PrivateLeagueJoinPolicy;
    requestId: string;
  },
  now = new Date(),
): Promise<PrivateLeagueMutationResponse> {
  const identity = await connectedIdentity(rawSessionId);
  let saved: PrivateLeagueMutationRecord;
  try {
    saved = await getDatabase().mutatePrivateLeague({
      sessionId: identity.ownerSessionId,
      leagueId,
      action: input.action,
      joinPolicy: input.joinPolicy,
      requestId: input.requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    leagueId: saved.league.id,
    action: input.action,
    deduplicated: saved.deduplicated,
    invite: null,
  };
}

export async function mutatePrivateLeagueMember(
  rawSessionId: string,
  leagueId: string,
  memberId: string,
  input: { action: "approve" | "reject" | "remove"; requestId: string },
  now = new Date(),
): Promise<PrivateLeagueMutationResponse> {
  const identity = await connectedIdentity(rawSessionId);
  let saved: PrivateLeagueMutationRecord;
  try {
    saved = await getDatabase().mutatePrivateLeagueMember({
      sessionId: identity.ownerSessionId,
      leagueId,
      memberId,
      action: input.action,
      requestId: input.requestId,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    leagueId: saved.league.id,
    action: input.action,
    deduplicated: saved.deduplicated,
    invite: null,
  };
}

export async function rotatePrivateLeagueInvite(
  rawSessionId: string,
  leagueId: string,
  requestId: string,
  origin: string,
  now = new Date(),
): Promise<PrivateLeagueMutationResponse> {
  const identity = await connectedIdentity(rawSessionId);
  const token = privateLeagueToken(leagueId, requestId);
  let saved: PrivateLeagueMutationRecord;
  try {
    saved = await getDatabase().rotatePrivateLeagueInvite({
      sessionId: identity.ownerSessionId,
      leagueId,
      requestId,
      inviteTokenHash: privateLeagueTokenHash(token),
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    leagueId: saved.league.id,
    action: "rotate-code",
    deduplicated: saved.deduplicated,
    invite: inviteCapability(origin, saved.league),
  };
}

export async function getPrivateLeaguePublicProfile(
  rawSessionId: string,
  leagueId: string,
  memberId: string,
  now = new Date(),
): Promise<PrivateLeaguePublicProfileResponse> {
  const identity = await connectedIdentity(rawSessionId);
  const dateKey = now.toISOString().slice(0, 10);
  const record = await getDatabase().getPrivateLeagueDetail(
    identity.ownerSessionId,
    leagueId,
    dateKey,
    dateKey,
  );
  const member = record?.members.find((candidate) => candidate.id === memberId);
  if (
    !record ||
    record.league.status !== "active" ||
    record.viewer.status !== "active" ||
    !member ||
    member.status !== "active" ||
    !member.session_id
  ) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_PROFILE_NOT_FOUND",
      "That member's public League profile is unavailable.",
    );
  }
  if (await isSocialPairBlocked(identity.ownerSessionId, member.session_id)) {
    throw new PrivateLeagueServiceError(
      404,
      "PRIVATE_LEAGUE_PROFILE_NOT_FOUND",
      "That member's public League profile is unavailable.",
    );
  }
  const [worldMap, collectibles, stats] = await Promise.all([
    getWorldMap(member.session_id, now),
    getCollectibles(member.session_id, now),
    getStats(member.session_id, now),
  ]);
  return {
    serverNow: now.toISOString(),
    rulesVersion: PRIVATE_LEAGUE_RULES_VERSION,
    member: {
      id: member.id,
      displayName: member.display_name_snapshot,
      equippedSticker: collectibles.equipped,
    },
    worldMap: {
      geographyVersion: worldMap.geographyVersion,
      threshold: worldMap.threshold,
      total: worldMap.total,
      playable: worldMap.playable,
      unlocked: worldMap.unlocked,
      progressPercent: worldMap.progressPercent,
    },
    stickers: collectibles.stickers,
    trophies: collectibles.trophies,
    stats,
  };
}
