import { createHmac, timingSafeEqual } from "node:crypto";

import {
  DisplayNameValidationError,
  normalizePublicDisplayName,
  publicDisplayNameKey,
} from "@/lib/daily-ranking";
import { dailyFlagEntry } from "@/lib/flag-catalog";
import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { resolveFlagModel } from "@/lib/flag-model";
import { findPack } from "@/lib/packs";
import { buildRecallDeepAnalysis } from "@/lib/recall-deep-analysis";
import { currentRecallRankingStreak } from "@/lib/recall-ranking";
import { buildApiStats } from "@/lib/stats-dashboard";
import {
  MAP_SCORE_THRESHOLD,
  WORLD_MAP_ENTITY_COUNT,
  WORLD_MAP_PLAYABLE_COUNT,
  worldMapEntities,
} from "@/lib/world-map";
import { SITE_URL } from "@/lib/site";
import { getCollectibles, getWorldMap } from "@/server/collection-service";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type PublicProfileAction,
  type PublicProfileDrawRow,
} from "@/server/db";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import {
  createResolvedSocialReport,
  socialSafetySubjectKey,
} from "@/server/social-safety-service";
import type {
  PublicProfileMutationAction,
  PublicProfileMutationResponse,
  PublicProfileOwnerStateResponse,
  PublicProfileResponse,
  PublicProfileViewerResponse,
  SocialReportMutationResponse,
  SocialReportReason,
} from "@/types/api";

export const PUBLIC_PROFILE_RULES_VERSION = "public-profile-v1" as const;
export const PUBLIC_PROFILE_KEY_PATTERN = /^[A-Za-z0-9_-]{22}$/;

const DEVELOPMENT_SECRET = "vexle-local-public-profile-secret-change-before-production";

export class PublicProfileServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function publicProfileSecret() {
  const configured = process.env.VEXLE_PUBLIC_PROFILE_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new PublicProfileServiceError(
    503,
    "PUBLIC_PROFILE_NOT_CONFIGURED",
    "Public Profiles are not configured on this server.",
  );
}

function profileKeyFor(ownerSessionId: string, requestId: string, action: "publish" | "rotate") {
  return createHmac("sha256", publicProfileSecret())
    .update(`public-profile-key-v1:${ownerSessionId}:${action}:${requestId}`)
    .digest()
    .subarray(0, 16)
    .toString("base64url");
}

export function publicProfileUrl(profileKey: string) {
  return new URL(`/profile/${profileKey}/`, `${SITE_URL}/`).toString();
}

export async function getPublishedPublicProfileUrls(sessionIds: readonly string[]) {
  const rows = await getDatabase().listPublishedPublicProfiles(sessionIds);
  return new Map(rows.map((row) => [row.owner_session_id, publicProfileUrl(row.public_key)]));
}

function ownerState(
  accountRequired: boolean,
  displayName: string | null,
  record: Awaited<ReturnType<ReturnType<typeof getDatabase>["getPublicProfileByOwner"]>>,
  now: Date,
): PublicProfileOwnerStateResponse {
  return {
    serverNow: now.toISOString(),
    rulesVersion: PUBLIC_PROFILE_RULES_VERSION,
    accountRequired,
    displayName,
    enabled: record?.profile.enabled ?? false,
    profileKey: record?.profile.public_key ?? null,
    profileUrl: record ? publicProfileUrl(record.profile.public_key) : null,
    revision: record?.profile.revision ?? null,
    publishedAt:
      record?.profile.published_at === null || record?.profile.published_at === undefined
        ? null
        : new Date(record.profile.published_at).toISOString(),
    updatedAt: record ? new Date(record.profile.updated_at).toISOString() : null,
  };
}

export async function getPublicProfileOwnerState(
  rawSessionId: string | null,
  now = new Date(),
): Promise<PublicProfileOwnerStateResponse> {
  if (!rawSessionId) return ownerState(true, null, undefined, now);
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) {
    const ranking = await database.getRankingProfile(rawSessionId);
    return ownerState(true, ranking.display_name, undefined, now);
  }
  const [ranking, profile] = await Promise.all([
    database.getRankingProfile(context.account.owner_session_id),
    database.getPublicProfileByOwner(context.account.owner_session_id),
  ]);
  return ownerState(false, ranking.display_name, profile, now);
}

function normalizeName(value: string | undefined) {
  if (value === undefined) {
    throw new PublicProfileServiceError(
      400,
      "PUBLIC_PROFILE_NAME_REQUIRED",
      "Enter a Display Name before publishing this Profile.",
    );
  }
  try {
    return normalizePublicDisplayName(value);
  } catch (error) {
    if (error instanceof DisplayNameValidationError) {
      throw new PublicProfileServiceError(400, error.code, error.message);
    }
    throw error;
  }
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof DatabaseValidationError) {
    throw new PublicProfileServiceError(
      400,
      "PUBLIC_PROFILE_REQUEST_INVALID",
      "The Public Profile request is invalid.",
    );
  }
  if (!(error instanceof DatabaseConflictError)) throw error;
  if (/ACCOUNT_REQUIRED/.test(error.message)) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_ACCOUNT_REQUIRED",
      "Create or connect a recovery profile before publishing.",
    );
  }
  if (/NAME/.test(error.message)) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_NAME_TAKEN",
      "That Display Name is already in use.",
    );
  }
  if (/REQUEST_CONFLICT/.test(error.message)) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_REQUEST_CONFLICT",
      "That request ID is already attached to another Profile action.",
    );
  }
  if (/UNAVAILABLE/.test(error.message)) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_UNAVAILABLE",
      "Publish the Profile before using that action.",
    );
  }
  throw new PublicProfileServiceError(
    409,
    "PUBLIC_PROFILE_CONFLICT",
    "The Profile changed while this action was being saved. Refresh and try again.",
  );
}

export async function mutatePublicProfile(
  rawSessionId: string,
  input: {
    action: PublicProfileMutationAction;
    requestId: string;
    displayName?: string;
    consent?: true;
  },
  now = new Date(),
): Promise<PublicProfileMutationResponse> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(input.requestId)) {
    throw new PublicProfileServiceError(
      400,
      "PUBLIC_PROFILE_REQUEST_INVALID",
      "The Public Profile request identifier is invalid.",
    );
  }
  if (input.action === "publish" && input.consent !== true) {
    throw new PublicProfileServiceError(
      400,
      "PUBLIC_PROFILE_CONSENT_REQUIRED",
      "Confirm the public Profile disclosure before publishing.",
    );
  }
  if (input.action !== "publish" && input.consent !== undefined) {
    throw new PublicProfileServiceError(
      400,
      "PUBLIC_PROFILE_REQUEST_INVALID",
      "Profile consent is accepted only when publishing.",
    );
  }
  const database = getDatabase();
  const context = await database.getAccountBySession(rawSessionId);
  if (!context) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_ACCOUNT_REQUIRED",
      "Create or connect a recovery profile before publishing.",
    );
  }
  const ownerSessionId = context.account.owner_session_id;
  const displayName = input.action === "publish" || input.action === "update_name"
    ? normalizeName(input.displayName)
    : null;
  const publicKey = input.action === "publish" || input.action === "rotate"
    ? profileKeyFor(ownerSessionId, input.requestId, input.action)
    : null;
  let saved;
  try {
    saved = await database.mutatePublicProfile({
      sessionId: ownerSessionId,
      action: input.action as PublicProfileAction,
      requestId: input.requestId,
      publicKey,
      displayName,
      displayNameKey: displayName ? publicDisplayNameKey(displayName) : null,
      now: now.getTime(),
    });
  } catch (error) {
    mapDatabaseError(error);
  }
  return {
    ...ownerState(false, saved.display_name, saved, now),
    action: input.action,
    deduplicated: saved.deduplicated,
  };
}

function publicNotFound(): never {
  throw new PublicProfileServiceError(
    404,
    "PUBLIC_PROFILE_NOT_FOUND",
    "That public Profile is unavailable.",
  );
}

function calendarDate(value: string | null): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

function verifiedPublicDraw(row: PublicProfileDrawRow) {
  if (
    !Number.isSafeInteger(row.score) ||
    row.score < 0 ||
    row.score > 100 ||
    !Number.isSafeInteger(row.created_at) ||
    row.created_at < 0 ||
    row.algorithm_version !== SCORE_ALGORITHM_VERSION ||
    !row.flag_model_version ||
    !row.canonical_asset_hash ||
    !flagCodeMayEnterPublicSurface(row.flag_code, "sharing") ||
    !resolveFlagModel(row.flag_code, row.flag_model_version, row.canonical_asset_hash)
  ) {
    return false;
  }
  if (row.mode === "practice") {
    return row.date_key === null && row.pack_key === null && row.pack_content_version === null;
  }
  if (row.mode === "pack") {
    const pack = row.pack_key ? findPack(row.pack_key) : null;
    return row.date_key === null &&
      Boolean(pack) &&
      row.pack_content_version === pack?.contentVersion &&
      pack!.flagCodes.includes(row.flag_code);
  }
  if ((row.mode !== "daily" && row.mode !== "archive") ||
      !calendarDate(row.date_key) ||
      row.pack_key !== null ||
      row.pack_content_version !== null) {
    return false;
  }
  if (dailyFlagEntry(row.date_key).code !== row.flag_code) return false;
  if (row.mode === "daily") {
    const startsAt = Date.parse(`${row.date_key}T00:00:00.000Z`);
    return row.created_at >= startsAt && row.created_at < startsAt + 86_400_000;
  }
  return true;
}

function verifiedMapCount(rows: readonly PublicProfileDrawRow[]) {
  const playable = new Set(
    worldMapEntities.filter((entity) => entity.playable).map((entity) => entity.code),
  );
  return new Set(rows.filter((row) =>
    row.score >= MAP_SCORE_THRESHOLD &&
    playable.has(row.flag_code) &&
    flagCodeMayEnterPublicSurface(row.flag_code, "map"),
  ).map((row) => row.flag_code)).size;
}

export async function getPublicProfile(
  rawProfileKey: string,
  now = new Date(),
): Promise<PublicProfileResponse> {
  if (!PUBLIC_PROFILE_KEY_PATTERN.test(rawProfileKey)) publicNotFound();
  const database = getDatabase();
  const record = await database.findPublishedPublicProfile(rawProfileKey);
  if (!record) publicNotFound();
  const ownerSessionId = record.profile.owner_session_id;
  const [drawRows, recallRows, collectibles] = await Promise.all([
    database.listPublicProfileDrawRows(ownerSessionId),
    database.getRecallAnalysisRows(ownerSessionId, now.getTime()),
    getCollectibles(ownerSessionId, now),
  ]);
  const verifiedDraws = drawRows.filter(verifiedPublicDraw);
  const draw = buildApiStats(verifiedDraws.map((row) => ({
    dateKey: row.date_key,
    score: row.score,
    mode: row.mode,
    flagCode: row.flag_code,
    createdAt: row.created_at,
  })), now);
  const recallAnalysis = buildRecallDeepAnalysis(recallRows.runs, recallRows.rounds, "all");
  const verifiedRecall = recallAnalysis.history.filter((run, index) => {
    const sourceRun = recallRows.runs.find(
      (candidate) => candidate.id === recallAnalysis.eligibleRunIds[index],
    );
    if (!sourceRun) return false;
    if (run.rounds.some((round) => !flagCodeMayEnterPublicSurface(round.flagCode, "sharing"))) {
      return false;
    }
    if (run.mode === "daily") {
      return run.dateKey !== null && run.completedAt.slice(0, 10) === run.dateKey;
    }
    if (run.mode === "practice") return run.dateKey === null && run.packKey === null;
    const pack = run.packKey ? findPack(run.packKey) : null;
    return run.dateKey === null &&
      Boolean(pack) &&
      sourceRun.pack_content_version === pack?.contentVersion;
  });
  const recallBest = verifiedRecall.length
    ? Math.max(...verifiedRecall.map((run) => run.totalPoints))
    : null;
  const publicStickers = collectibles.stickers.filter((sticker) =>
    flagCodeMayEnterPublicSurface(sticker.flagCode, "thumbnails") &&
    findPack(sticker.packKey)?.flagCodes.includes(sticker.flagCode),
  );
  const equippedSticker = publicStickers.find((sticker) => sticker.equipped) ?? null;
  const currentRecord = await database.findPublishedPublicProfile(rawProfileKey);
  if (
    !currentRecord ||
    currentRecord.profile.owner_session_id !== ownerSessionId ||
    currentRecord.profile.revision !== record.profile.revision ||
    currentRecord.display_name !== record.display_name
  ) {
    publicNotFound();
  }
  return {
    rulesVersion: PUBLIC_PROFILE_RULES_VERSION,
    generatedAt: now.toISOString(),
    displayName: record.display_name,
    equippedSticker: equippedSticker
      ? {
          flagCode: equippedSticker.flagCode,
          country: equippedSticker.country,
          packTitle: equippedSticker.packTitle,
        }
      : null,
    draw: {
      completedDaily: draw.playedDaily,
      bestScore: draw.best,
      currentStreak: draw.streak,
      scoreScale: 100,
    },
    recall: {
      completedRuns: verifiedRecall.length,
      bestPoints: recallBest,
      currentDailyStreak: currentRecallRankingStreak(
        verifiedRecall.flatMap((run) => run.mode === "daily" && run.dateKey ? [run.dateKey] : []),
        now.toISOString().slice(0, 10),
      ),
      scoreScale: 450,
    },
    collection: {
      stickers: publicStickers.length,
      trophies: collectibles.trophies.length,
    },
    map: {
      lit: verifiedMapCount(verifiedDraws),
      playable: WORLD_MAP_PLAYABLE_COUNT,
      editorialEntities: WORLD_MAP_ENTITY_COUNT,
    },
    trophies: collectibles.trophies,
  };
}

export async function getPublicProfileViewerState(
  rawSessionId: string | null,
  rawProfileKey: string,
  now = new Date(),
): Promise<PublicProfileViewerResponse> {
  if (!PUBLIC_PROFILE_KEY_PATTERN.test(rawProfileKey)) publicNotFound();
  const database = getDatabase();
  const profile = await database.findPublishedPublicProfile(rawProfileKey);
  if (!profile) publicNotFound();
  const context = rawSessionId ? await database.getAccountBySession(rawSessionId) : undefined;
  if (!context) {
    return {
      serverNow: now.toISOString(),
      rulesVersion: PUBLIC_PROFILE_RULES_VERSION,
      accountRequired: true,
      isOwner: false,
      reportAvailable: false,
      safetySubjectKey: null,
    };
  }
  const viewerSessionId = context.account.owner_session_id;
  const isOwner = viewerSessionId === profile.profile.owner_session_id;
  return {
    serverNow: now.toISOString(),
    rulesVersion: PUBLIC_PROFILE_RULES_VERSION,
    accountRequired: false,
    isOwner,
    reportAvailable: !isOwner,
    safetySubjectKey: isOwner
      ? null
      : socialSafetySubjectKey(viewerSessionId, profile.profile.owner_session_id),
  };
}

export async function createPublicProfileReport(
  rawSessionId: string,
  rawProfileKey: string,
  input: {
    safetySubjectKey: string;
    reason: SocialReportReason;
    note?: string | null;
    requestId: string;
  },
  now = new Date(),
): Promise<SocialReportMutationResponse> {
  if (!PUBLIC_PROFILE_KEY_PATTERN.test(rawProfileKey)) publicNotFound();
  const database = getDatabase();
  const [profile, context] = await Promise.all([
    database.findPublishedPublicProfile(rawProfileKey),
    database.getAccountBySession(rawSessionId),
  ]);
  if (!profile) publicNotFound();
  if (!context) {
    throw new PublicProfileServiceError(
      409,
      "PUBLIC_PROFILE_REPORT_ACCOUNT_REQUIRED",
      "Connect a recovery profile before reporting a public Profile.",
    );
  }
  const viewerSessionId = context.account.owner_session_id;
  if (viewerSessionId === profile.profile.owner_session_id) publicNotFound();
  const expected = Buffer.from(
    socialSafetySubjectKey(viewerSessionId, profile.profile.owner_session_id),
  );
  const received = Buffer.from(input.safetySubjectKey);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    publicNotFound();
  }
  return createResolvedSocialReport(
    rawSessionId,
    {
      subjectSessionId: profile.profile.owner_session_id,
      displayName: profile.display_name,
    },
    {
      source: "profile",
      reason: input.reason,
      note: input.note,
      requestId: input.requestId,
    },
    now,
  );
}
