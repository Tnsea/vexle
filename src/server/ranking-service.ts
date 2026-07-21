import {
  buildDailyRanking,
  dailyRankingCandidateSessionIds,
  normalizePublicDisplayName,
  publicDisplayNameKey,
  rankingWindow,
  type DailyRankingSourceRow,
  DisplayNameValidationError,
} from "@/lib/daily-ranking";
import { dailyFlagEntry, findFlag, utcDateKey } from "@/lib/flag-catalog";
import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";
import {
  currentFlagModelProvenance,
  FLAG_MODEL_PROVENANCE_REQUIRED_FROM,
} from "@/lib/flag-model";
import {
  DatabaseConflictError,
  getDatabase,
  type DailyRankingRow,
} from "@/server/db";
import { getPublishedPublicProfileUrls } from "@/server/public-profile-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import type {
  DailyRankingProfileResponse,
  DailyRankingResponse,
} from "@/types/api";

const DAY_MS = 86_400_000;

export class RankingServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function toSource(row: DailyRankingRow, profileUrl: string | null = null): DailyRankingSourceRow {
  return {
    sessionId: row.session_id,
    dateKey: row.date_key,
    score: row.score,
    algorithmVersion: row.algorithm_version,
    createdAt: row.created_at,
    displayName: row.public_display_name,
    rankingVisible: row.ranking_visible,
    profileUrl,
    sticker:
      row.equipped_sticker_flag_code &&
      flagCodeMayEnterPublicSurface(row.equipped_sticker_flag_code, "thumbnails")
      ? {
          flagCode: row.equipped_sticker_flag_code,
          country:
            findFlag(row.equipped_sticker_flag_code)?.country ??
            row.equipped_sticker_flag_code.toUpperCase(),
        }
      : null,
  };
}

export function belongsToPublishedFlagModel(row: Pick<
  DailyRankingRow,
  "date_key" | "flag_model_version" | "canonical_asset_hash"
>) {
  const parsedDate = Date.parse(`${row.date_key}T00:00:00.000Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(row.date_key) ||
    !Number.isFinite(parsedDate) ||
    new Date(parsedDate).toISOString().slice(0, 10) !== row.date_key
  ) {
    return false;
  }
  const version = row.flag_model_version;
  const hash = row.canonical_asset_hash;
  if (version === null && hash === null) {
    return row.date_key < FLAG_MODEL_PROVENANCE_REQUIRED_FROM;
  }
  if (version === null || hash === null) return false;
  const provenance = currentFlagModelProvenance(dailyFlagEntry(row.date_key).code);
  return version === provenance.flagModelVersion && hash === provenance.canonicalAssetHash;
}

export function belongsToPublishedDailyRanking(row: Pick<
  DailyRankingRow,
  "date_key" | "flag_code" | "flag_model_version" | "canonical_asset_hash"
>) {
  if (!belongsToPublishedFlagModel(row)) return false;
  const dailyFlag = dailyFlagEntry(row.date_key);
  return (
    row.flag_code === dailyFlag.code &&
    flagCodeMayEnterPublicSurface(row.flag_code, "daily")
  );
}

export async function getDailyRanking(
  sessionId: string,
  now = new Date(),
): Promise<DailyRankingResponse> {
  const database = getDatabase();
  const window = rankingWindow("today", now);
  const rankingRows = (await database.listDailyRankingRows(window.startsOn, window.endsOn))
    .filter(belongsToPublishedDailyRanking);
  const baseRows = rankingRows.map((row) => toSource(row));
  const candidateIds = dailyRankingCandidateSessionIds(
    baseRows,
    sessionId,
    SCORE_ALGORITHM_VERSION,
    now,
  );
  const [dateRows, profileUrls] = await Promise.all([
    database.listDailyDatesForSessions(candidateIds),
    ADVANCED_SURFACES_ENABLED
      ? getPublishedPublicProfileUrls(candidateIds)
      : Promise.resolve(new Map<string, string>()),
  ]);
  const rows = rankingRows.map((row) =>
    toSource(row, profileUrls.get(row.session_id) ?? null),
  );
  const streakDates = new Map<string, string[]>();
  for (const row of dateRows) {
    if (
      row.algorithm_version !== SCORE_ALGORITHM_VERSION ||
      !belongsToPublishedDailyRanking(row)
    ) {
      continue;
    }
    const dates = streakDates.get(row.session_id) ?? [];
    dates.push(row.date_key);
    streakDates.set(row.session_id, dates);
  }
  const profile = await database.getRankingProfile(sessionId);
  return buildDailyRanking({
    rows,
    streakDates,
    viewerSessionId: sessionId,
    viewerProfile: {
      displayName: profile.display_name,
      visible: profile.ranking_visible,
    },
    algorithmVersion: SCORE_ALGORITHM_VERSION,
    country: dailyFlagEntry(utcDateKey(now)).country,
    now,
  });
}

export async function updateDailyRankingProfile(
  sessionId: string,
  input: { displayName: string; visible: boolean },
  now = new Date(),
): Promise<DailyRankingProfileResponse> {
  const database = getDatabase();
  const existing = await database.getRankingProfile(sessionId);
  if (!input.visible) {
    try {
      const profile = await database.updateRankingProfile(sessionId, {
        display_name: existing.display_name,
        display_name_key: existing.display_name
          ? publicDisplayNameKey(existing.display_name)
          : null,
        ranking_visible: false,
      });
      return {
        profile: {
          displayName: profile.display_name,
          visible: profile.ranking_visible,
        },
      };
    } catch (error) {
      if (error instanceof DatabaseConflictError) {
        throw new RankingServiceError(409, "DISPLAY_NAME_TAKEN", error.message);
      }
      throw error;
    }
  }
  const today = utcDateKey(now);
  const todayStartsAt = Date.parse(`${today}T00:00:00.000Z`);
  const todayResult = await database.findDailyResult(sessionId, today);
  if (
    !todayResult ||
    todayResult.date_key !== today ||
    todayResult.created_at < todayStartsAt ||
    todayResult.created_at >= todayStartsAt + DAY_MS ||
    todayResult.created_at > now.getTime() ||
    todayResult.algorithm_version !== SCORE_ALGORITHM_VERSION ||
    !belongsToPublishedDailyRanking({
      date_key: todayResult.date_key,
      flag_code: todayResult.flag_code,
      flag_model_version: todayResult.flag_model_version ?? null,
      canonical_asset_hash: todayResult.canonical_asset_hash ?? null,
    })
  ) {
    throw new RankingServiceError(
      409,
      "DAILY_REQUIRED",
      "Complete today's Daily before joining the public ranking.",
    );
  }

  let displayName: string;
  try {
    displayName = normalizePublicDisplayName(input.displayName);
  } catch (error) {
    if (error instanceof DisplayNameValidationError) {
      throw new RankingServiceError(400, error.code, error.message);
    }
    throw error;
  }

  try {
    const profile = await database.updateRankingProfile(sessionId, {
      display_name: displayName,
      display_name_key: publicDisplayNameKey(displayName),
      ranking_visible: input.visible,
    });
    return {
      profile: {
        displayName: profile.display_name,
        visible: profile.ranking_visible,
      },
    };
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      throw new RankingServiceError(409, "DISPLAY_NAME_TAKEN", error.message);
    }
    throw error;
  }
}
