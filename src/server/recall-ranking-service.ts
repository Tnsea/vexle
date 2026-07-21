import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { findFlag, utcDateKey } from "@/lib/flag-catalog";
import {
  buildRecallRanking,
  recallRankingCandidateSessionIds,
  recallRankingWindow,
  type RecallRankingSourceRow,
} from "@/lib/recall-ranking";
import {
  DisplayNameValidationError,
  normalizePublicDisplayName,
  publicDisplayNameKey,
} from "@/lib/daily-ranking";
import {
  DatabaseConflictError,
  getDatabase,
  type RecallRankingRow,
  type RecallRoundRow,
  type RecallRunRow,
} from "@/server/db";
import { validateDailyRecallRankingRun } from "@/server/recall-integrity";
import { getPublishedPublicProfileUrls } from "@/server/public-profile-service";
import type {
  RecallRankingPeriod,
  RecallRankingProfileResponse,
  RecallRankingResponse,
} from "@/types/api";

export class RecallRankingServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function roundsByRun(rows: readonly RecallRoundRow[]) {
  const grouped = new Map<string, RecallRoundRow[]>();
  for (const row of rows) {
    const runRows = grouped.get(row.run_id) ?? [];
    runRows.push(row);
    grouped.set(row.run_id, runRows);
  }
  return grouped;
}

function stickerFor(row: RecallRankingRow) {
  const flagCode = row.equipped_sticker_flag_code;
  if (!flagCode || !flagCodeMayEnterPublicSurface(flagCode, "thumbnails")) return null;
  const flag = findFlag(flagCode);
  return flag ? { flagCode: flag.code, country: flag.country } : null;
}

function toSource(
  row: RecallRankingRow,
  totalResponseMs: number,
): RecallRankingSourceRow {
  return {
    sessionId: row.session_id,
    dateKey: row.date_key!,
    points: row.total_points,
    completedAt: row.completed_at!,
    totalResponseMs,
    displayName: row.public_display_name,
    recallRankingVisible: row.recall_ranking_visible,
    sticker: stickerFor(row),
  };
}

async function validatedSources(rows: readonly RecallRankingRow[]) {
  const database = getDatabase();
  const groupedRounds = roundsByRun(
    await database.listRecallRoundsForRuns(rows.map((row) => row.id)),
  );
  return rows.flatMap((row) => {
    const validated = validateDailyRecallRankingRun(row, groupedRounds.get(row.id) ?? []);
    return validated ? [toSource(row, validated.totalResponseMs)] : [];
  });
}

async function validatedStreakDates(sessionIds: readonly string[]) {
  const database = getDatabase();
  const runs = await database.listDailyRecallRunsForSessions(sessionIds);
  const groupedRounds = roundsByRun(
    await database.listRecallRoundsForRuns(runs.map((run) => run.id)),
  );
  const dates = new Map<string, string[]>();
  for (const run of runs) {
    const validated = validateDailyRecallRankingRun(run, groupedRounds.get(run.id) ?? []);
    if (!validated || !run.date_key) continue;
    const sessionDates = dates.get(run.session_id) ?? [];
    sessionDates.push(run.date_key);
    dates.set(run.session_id, sessionDates);
  }
  return dates;
}

export async function getRecallRanking(
  sessionId: string,
  period: RecallRankingPeriod = "today",
  now = new Date(),
): Promise<RecallRankingResponse> {
  const database = getDatabase();
  const window = recallRankingWindow(period, now);
  const rows = await database.listRecallRankingRows(window.startsOn, window.endsOn);
  const sources = await validatedSources(rows);
  const candidateIds = recallRankingCandidateSessionIds(
    sources,
    sessionId,
    period,
    now,
  );
  const [streakDates, profile, profileUrls] = await Promise.all([
    validatedStreakDates(candidateIds),
    database.getRankingProfile(sessionId),
    getPublishedPublicProfileUrls(candidateIds),
  ]);
  return buildRecallRanking({
    rows: sources.map((row) => ({
      ...row,
      profileUrl: profileUrls.get(row.sessionId) ?? null,
    })),
    streakDates,
    viewerSessionId: sessionId,
    viewerProfile: {
      displayName: profile.display_name,
      visible: profile.recall_ranking_visible,
    },
    period,
    now,
  });
}

async function requireValidDailyRecall(
  sessionId: string,
  now: Date,
): Promise<RecallRunRow> {
  const database = getDatabase();
  const run = await database.findDailyRecallRun(sessionId, utcDateKey(now));
  if (!run) {
    throw new RecallRankingServiceError(
      409,
      "DAILY_RECALL_REQUIRED",
      "Complete today's Daily Recall before joining its public ranking.",
    );
  }
  const validated = validateDailyRecallRankingRun(
    run,
    await database.listRecallRounds(run.id),
  );
  if (!validated) {
    throw new RecallRankingServiceError(
      409,
      "DAILY_RECALL_REQUIRED",
      "Complete today's valid Daily Recall before joining its public ranking.",
    );
  }
  return run;
}

export async function updateRecallRankingProfile(
  sessionId: string,
  input: { displayName?: string; visible: boolean },
  now = new Date(),
): Promise<RecallRankingProfileResponse> {
  const database = getDatabase();
  const existing = await database.getRankingProfile(sessionId);

  let displayName = existing.display_name;
  if (input.visible) {
    await requireValidDailyRecall(sessionId, now);
    try {
      displayName = normalizePublicDisplayName(input.displayName ?? "");
    } catch (error) {
      if (error instanceof DisplayNameValidationError) {
        throw new RecallRankingServiceError(400, error.code, error.message);
      }
      throw error;
    }
  }

  try {
    const profile = await database.updateRecallRankingProfile(sessionId, {
      display_name: displayName,
      display_name_key: displayName ? publicDisplayNameKey(displayName) : null,
      recall_ranking_visible: input.visible,
    });
    return {
      profile: {
        displayName: profile.display_name,
        visible: profile.recall_ranking_visible,
      },
    };
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      throw new RecallRankingServiceError(409, "DISPLAY_NAME_TAKEN", error.message);
    }
    throw error;
  }
}
