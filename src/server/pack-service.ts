import {
  PACK_STICKER_SCORE,
  findPack,
  packCatalog,
  packCountries,
  packMatchesQuery,
  packTemplateFamilies,
  packTemplateIds,
  type PackDefinition,
} from "@/lib/packs";
import {
  EVENT_RUN_GRACE_MS,
  eventMatchesQuery,
  eventPhaseAt,
  findLiveEventForPack,
  findLiveEventForRun,
  liveEventsForPack,
  type LiveEventDefinition,
} from "@/lib/events";
import type { CanonicalAssetHash, FlagModelVersion } from "@/lib/flag-model";
import { getDatabase, type AccessGrantRow, type PackProgressRow } from "@/server/db";
import type {
  PackActivity,
  PackAccessStatus,
  PackDetail,
  PackDetailResponse,
  PackContentVersion,
  PackEventContext,
  PackListResponse,
  PackProgressFlag,
  PackProgressSummary,
  PackSummary,
} from "@/types/api";

export class PackServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface ResolvedPackAccess {
  pack: PackDefinition;
  accessStatus: PackAccessStatus;
  accessSource: PackDetail["accessSource"];
  accessEndsAt: string | null;
  event: LiveEventDefinition | null;
}

function activeGrantsForPack(
  grants: readonly AccessGrantRow[],
  pack: PackDefinition,
  now: Date,
) {
  return grants.filter(
    (grant) =>
      grant.entitlement_type === "growth_pack" &&
      grant.entitlement_key === pack.key &&
      grant.revoked_at === null &&
      (grant.ends_at === null || grant.ends_at > now.getTime()),
  );
}

function progressFlags(pack: PackDefinition, rows: readonly PackProgressRow[]): PackProgressFlag[] {
  const byFlag = new Map(rows.map((row) => [row.flag_code, row]));
  return packCountries(pack).map((flag, index) => {
    const row = byFlag.get(flag.code);
    return {
      position: index + 1,
      flagCode: flag.code,
      country: flag.country,
      bestScore: row?.best_score ?? null,
      stickerEarned: row?.sticker_earned_at !== null && row?.sticker_earned_at !== undefined,
      latestActivity: row?.latest_activity ?? null,
      updatedAt: row ? new Date(row.updated_at).toISOString() : null,
    };
  });
}

function summarizeProgress(
  pack: PackDefinition,
  flags: readonly PackProgressFlag[],
  trophyEarned: boolean,
  legacyTrophyEarned = false,
  latestStickerEarned = false,
  latestTrophyEarned = false,
): PackProgressSummary {
  const playedCount = flags.filter((flag) => flag.bestScore !== null).length;
  const stickerCount = flags.filter((flag) => flag.stickerEarned).length;
  const firstUnplayed = flags.find((flag) => flag.bestScore === null);
  const firstWithoutSticker = flags.find((flag) => !flag.stickerEarned);
  return {
    packKey: pack.key,
    flagCount: flags.length,
    playedCount,
    stickerCount,
    completionPercent: flags.length ? Math.round((stickerCount / flags.length) * 100) : 0,
    trophyEarned,
    legacyTrophyEarned,
    nextPosition: firstUnplayed?.position ?? firstWithoutSticker?.position ?? 1,
    latestStickerEarned,
    latestTrophyEarned,
  };
}

async function packViewData(sessionId: string, pack: PackDefinition) {
  const database = getDatabase();
  const [rows, trophyEarned, anyTrophyEarned] = await Promise.all([
    database.listPackProgress(sessionId, pack.key),
    database.hasPackTrophy(sessionId, pack.key, pack.contentVersion),
    database.hasPackTrophy(sessionId, pack.key),
  ]);
  const flags = progressFlags(pack, rows);
  return {
    flags,
    progress: summarizeProgress(pack, flags, trophyEarned, anyTrophyEarned && !trophyEarned),
  };
}

function eventContext(event: LiveEventDefinition | null, now: Date): PackEventContext | null {
  return event ? {
    key: event.key,
    slug: event.slug,
    title: event.title,
    teaser: event.teaser,
    phase: eventPhaseAt(event, now),
    startsAt: event.startsAt,
    endsAt: event.endsAt,
  } : null;
}

function resolvePackAccessFromGrants(
  pack: PackDefinition,
  grants: readonly AccessGrantRow[],
  now: Date,
): ResolvedPackAccess {
  const event = findLiveEventForPack(pack.key, now);
  if (pack.accessType === "open") {
    return { pack, accessStatus: "open", accessSource: "open", accessEndsAt: null, event };
  }
  const activeGrants = activeGrantsForPack(grants, pack, now);
  const permanentGrant = activeGrants.find(
    (grant) => grant.source_type !== "bounty" && grant.ends_at === null,
  );
  if (permanentGrant) {
    return {
      pack,
      accessStatus: "unlocked",
      accessSource: permanentGrant.source_type,
      accessEndsAt: null,
      event,
    };
  }
  if (event && eventPhaseAt(event, now) === "live") {
    return { pack, accessStatus: "event", accessSource: "event", accessEndsAt: null, event };
  }
  const bountyGrant = activeGrants.find(
    (grant) => grant.source_type === "bounty" && grant.ends_at !== null,
  );
  if (bountyGrant) {
    return {
      pack,
      accessStatus: "bounty",
      accessSource: "bounty",
      accessEndsAt: new Date(bountyGrant.ends_at as number).toISOString(),
      event,
    };
  }
  return { pack, accessStatus: "locked", accessSource: null, accessEndsAt: null, event };
}

function packSummary(
  resolution: ResolvedPackAccess,
  progress: PackProgressSummary,
  now: Date,
): PackSummary {
  const { pack } = resolution;
  return {
    key: pack.key,
    slug: pack.slug,
    title: pack.title,
    shortDescription: pack.shortDescription,
    story: pack.story,
    accent: pack.accent,
    accessType: pack.accessType,
    accessStatus: resolution.accessStatus,
    flagCount: pack.flagCodes.length,
    structureCount: packTemplateIds(pack).length,
    structureFamilies: packTemplateFamilies(pack),
    countries: packCountries(pack).map((flag) => flag.country),
    contentVersion: pack.contentVersion,
    accessEndsAt: resolution.accessEndsAt,
    event: eventContext(resolution.event, now),
    progress,
  };
}

export async function getPackList(
  sessionId: string,
  query = "",
  now = new Date(),
): Promise<PackListResponse> {
  const grants = await getDatabase().listAccessGrants(sessionId);
  const candidates = packCatalog.filter(
    (pack) =>
      packMatchesQuery(pack, query) ||
      liveEventsForPack(pack.key).some((event) => eventMatchesQuery(event, query)),
  );
  const packs = await Promise.all(
    candidates.map(async (pack) => {
      const { progress } = await packViewData(sessionId, pack);
      return packSummary(resolvePackAccessFromGrants(pack, grants, now), progress, now);
    }),
  );
  return {
    serverNow: now.toISOString(),
    packs,
    sections: [
      {
        key: "event",
        title: "Live Events",
        packs: packs.filter((pack) => pack.event?.phase === "live"),
      },
      {
        key: "open",
        title: "Open Packs",
        packs: packs.filter((pack) => pack.accessType === "open"),
      },
      {
        key: "upcoming",
        title: "Coming Soon",
        packs: packs.filter((pack) => pack.event?.phase === "upcoming"),
      },
      {
        key: "growth",
        title: "Growth Collection",
        packs: packs.filter(
          (pack) =>
            pack.accessType === "growth" &&
            pack.event?.phase !== "live" &&
            pack.event?.phase !== "upcoming",
        ),
      },
    ].filter((section) => section.packs.length > 0) as PackListResponse["sections"],
  };
}

export async function getPackDetail(
  sessionId: string,
  slug: string,
  now = new Date(),
): Promise<PackDetailResponse> {
  const pack = findPack(slug);
  if (!pack) throw new PackServiceError(404, "PACK_NOT_FOUND", "This Pack does not exist.");
  const [grants, data] = await Promise.all([
    getDatabase().listAccessGrants(sessionId),
    packViewData(sessionId, pack),
  ]);
  const resolution = resolvePackAccessFromGrants(pack, grants, now);
  const detail: PackDetail = {
    ...packSummary(resolution, data.progress, now),
    flags: data.flags,
    accessSource: resolution.accessSource,
  };
  return { serverNow: now.toISOString(), pack: detail };
}

export async function requirePackAccess(
  sessionId: string,
  slugOrKey: string,
  now = new Date(),
) {
  const resolution = await resolvePackAccess(sessionId, slugOrKey, now);
  if (resolution.accessStatus !== "locked") return resolution.pack;
  const phase = resolution.event ? eventPhaseAt(resolution.event, now) : null;
  if (phase === "upcoming") {
    throw new PackServiceError(
      403,
      "EVENT_NOT_STARTED",
      "This Event has not started. Server time controls when temporary Pack access opens.",
    );
  }
  if (phase === "ended") {
    throw new PackServiceError(
      403,
      "EVENT_ENDED",
      "This Event has ended. Keep playing to unlock the Pack permanently.",
    );
  }
  throw new PackServiceError(
    403,
    "PACK_LOCKED",
    "Keep playing to unlock this Growth Pack. Only server-verified play affects access.",
  );
}

export async function resolvePackAccess(
  sessionId: string,
  slugOrKey: string,
  now = new Date(),
): Promise<ResolvedPackAccess> {
  const pack = findPack(slugOrKey);
  if (!pack) throw new PackServiceError(404, "PACK_NOT_FOUND", "This Pack does not exist.");
  const grants = await getDatabase().listAccessGrants(sessionId);
  return resolvePackAccessFromGrants(pack, grants, now);
}

/**
 * Server-persisted Recall/Build runs may finish during the 30-minute Event
 * grace window. The caller must pass the trusted run created_at value, never a
 * client timestamp.
 */
export async function requirePackRunAccess(
  sessionId: string,
  packKey: string,
  runCreatedAtMs: number,
  now = new Date(),
  trustedMutationAtMs?: number,
  trustedPackContentVersion?: PackContentVersion | null,
): Promise<PackDefinition> {
  const resolution = await resolvePackAccess(sessionId, packKey, now);
  if (
    resolution.accessStatus === "open" ||
    resolution.accessStatus === "unlocked" ||
    resolution.accessStatus === "bounty"
  ) {
    return resolution.pack;
  }

  const nowMs = now.getTime();
  const mutationAtMs = trustedMutationAtMs ?? nowMs;
  const packEvents = liveEventsForPack(resolution.pack.key);
  const runEvent = findLiveEventForRun(resolution.pack.key, runCreatedAtMs);
  if (
    runEvent &&
    trustedPackContentVersion === runEvent.packContentVersion &&
    Number.isSafeInteger(mutationAtMs) &&
    mutationAtMs >= runCreatedAtMs &&
    mutationAtMs <= nowMs &&
    mutationAtMs < Date.parse(runEvent.endsAt) + EVENT_RUN_GRACE_MS
  ) {
    return resolution.pack;
  }
  // An invalid or expired run for an Event-associated Pack must retain the
  // established Event failure contract. Active Bounty access returns above;
  // it never turns an Event boundary failure into a Daily-reset failure.
  if (runEvent || packEvents.length > 0) {
    throw new PackServiceError(
      409,
      "EVENT_RUN_EXPIRED",
      "This Event run can no longer change. Unlock the Pack permanently to continue.",
    );
  }
  throw new PackServiceError(
    409,
    "PACK_RUN_ACCESS_EXPIRED",
    "Temporary Pack access ended at the Daily reset. Unlock the Pack permanently to continue.",
  );
}

export async function getPackProgressSummary(
  sessionId: string,
  slugOrKey: string,
  latest?: { stickerEarned: boolean; trophyEarned: boolean },
) {
  const pack = findPack(slugOrKey);
  if (!pack) throw new PackServiceError(404, "PACK_NOT_FOUND", "This Pack does not exist.");
  const data = await packViewData(sessionId, pack);
  return summarizeProgress(
    pack,
    data.flags,
    data.progress.trophyEarned,
    data.progress.legacyTrophyEarned,
    latest?.stickerEarned ?? false,
    latest?.trophyEarned ?? false,
  );
}

export async function recordPackScore(
  sessionId: string,
  input: {
    packKey: string;
    flagCode: string;
    score: number;
    activity: PackActivity;
    sourceKey: string;
    flagModelVersion?: FlagModelVersion | null;
    canonicalAssetHash?: CanonicalAssetHash | null;
  } & (
    | {
        trustedRunCreatedAtMs?: undefined;
        trustedMutationAtMs?: never;
        trustedPackContentVersion?: never;
      }
    | {
        trustedRunCreatedAtMs: number;
        trustedMutationAtMs?: number;
        trustedPackContentVersion: PackContentVersion;
      }
  ),
  now = new Date(),
) {
  const pack = input.trustedRunCreatedAtMs === undefined
    ? await requirePackAccess(sessionId, input.packKey, now)
    : await requirePackRunAccess(
        sessionId,
        input.packKey,
        input.trustedRunCreatedAtMs,
        now,
        input.trustedMutationAtMs,
        input.trustedPackContentVersion,
      );
  if (!pack.flagCodes.includes(input.flagCode)) {
    throw new PackServiceError(400, "FLAG_NOT_IN_PACK", "This flag is not part of the Pack.");
  }
  const recorded = await getDatabase().recordPackScore({
    sessionId,
    packKey: pack.key,
    flagCode: input.flagCode,
    score: Math.max(0, Math.min(100, Math.round(input.score))),
    activity: input.activity,
    sourceKey: input.sourceKey,
    stickerThreshold: PACK_STICKER_SCORE,
    packFlagCount: pack.flagCodes.length,
    contentVersion: pack.contentVersion,
    flagModelVersion: input.flagModelVersion ?? null,
    canonicalAssetHash: input.canonicalAssetHash ?? null,
    now: now.getTime(),
  });
  return getPackProgressSummary(sessionId, pack.key, {
    stickerEarned: recorded.stickerEarned,
    trophyEarned: recorded.trophyEarned,
  });
}
