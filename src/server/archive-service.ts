import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import {
  ARCHIVE_DEFAULT_PAGE_SIZE,
  ARCHIVE_DISCOVERY_RULES_VERSION,
  ARCHIVE_EARLIEST_DATE,
  ARCHIVE_FEATURED_DATES,
  ARCHIVE_MAX_PAGE_SIZE,
  archiveHistoricalDateRange,
  archiveMonthOptions,
  isArchiveStatusFilter,
  normalizeArchiveSearch,
} from "@/lib/archive-discovery";
import { dailyFlagEntry, flagModelDetail, utcDateKey } from "@/lib/flag-catalog";
import { currentFlagModelProvenance, resolveFlagModel } from "@/lib/flag-model";
import {
  getDatabase,
  DatabaseConflictError,
  type ArchiveBuildSummaryRow,
  type ArchiveRecallSummaryRow,
  type ArchiveResultSummaryRow,
  type ArchiveUnlockRow,
} from "@/server/db";
import { getStats, toStoredResult } from "@/server/game-service";
import { getGrowthState } from "@/server/growth-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import type {
  ArchiveHistoryDay,
  ArchiveListResponse,
  ArchiveStatusFilter,
  ArchiveUnlockResponse,
  PuzzleResponse,
} from "@/types/api";

const DAY_MS = 86_400_000;
const CURSOR_VERSION = 1;
const CURSOR_TTL_MS = 30 * 60 * 1_000;

export interface ArchiveBrowseQuery {
  query?: string;
  month?: string;
  status?: ArchiveStatusFilter;
  cursor?: string;
  limit?: number;
}

interface ArchiveCursorPayload {
  v: 1;
  latestDate: string;
  sourceRevision: string;
  lastDate: string;
  queryHash: string;
  issuedAt: number;
}

export class ArchiveServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function parseArchiveDate(dateKey: string, now: Date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_DATE", "Choose a valid historical Daily date.");
  }
  const timestamp = Date.parse(`${dateKey}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp) || new Date(timestamp).toISOString().slice(0, 10) !== dateKey) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_DATE", "Choose a valid historical Daily date.");
  }
  if (dateKey < ARCHIVE_EARLIEST_DATE || dateKey >= utcDateKey(now)) {
    throw new ArchiveServiceError(
      409,
      "ARCHIVE_DATE_NOT_HISTORICAL",
      "Archive Keys can only open completed Daily dates.",
    );
  }
  return timestamp;
}

function archivePuzzleId(dateKey: string, flagCode: string) {
  return `archive:${dateKey}:${flagCode}`;
}

async function archiveDayView(
  unlock: ArchiveUnlockRow,
  summary?: ArchiveResultSummaryRow,
  recall?: ArchiveRecallSummaryRow,
  build?: ArchiveBuildSummaryRow,
): Promise<ArchiveHistoryDay> {
  const resultId = unlock.result_id ?? summary?.id ?? null;
  const result = resultId === null
    ? await getDatabase().findArchiveResult(unlock.session_id, unlock.date_key)
    : await getDatabase().findResultById(resultId);
  return {
    dateKey: unlock.date_key,
    status: result ? "completed" : "unlocked",
    recallStatus: recall?.status ?? "available",
    buildStatus: build ? (build.status === "active" ? "active" : "completed") : "available",
    country: dailyFlagEntry(unlock.date_key).country,
    flagCode: unlock.flag_code,
    unlockedAt: new Date(unlock.unlocked_at).toISOString(),
    completedAt:
      unlock.completed_at === null && !summary
        ? null
        : new Date(unlock.completed_at ?? summary!.created_at).toISOString(),
    result: result ? toStoredResult(result) : null,
  };
}

function lockedArchiveDay(dateKey: string): ArchiveHistoryDay {
  return {
    dateKey,
    status: "locked",
    recallStatus: "locked",
    buildStatus: "locked",
    country: null,
    flagCode: null,
    unlockedAt: null,
    completedAt: null,
    result: null,
  };
}

function cursorSignature(sessionId: string, payload: string) {
  return createHmac("sha256", sessionId)
    .update(`archive-discovery-cursor-v1:${payload}`)
    .digest("base64url");
}

function encodeArchiveCursor(sessionId: string, cursor: ArchiveCursorPayload) {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return `${payload}.${cursorSignature(sessionId, payload)}`;
}

function invalidArchiveCursor(): never {
  throw new ArchiveServiceError(
    400,
    "INVALID_ARCHIVE_CURSOR",
    "This Archive page is invalid or belongs to a different view. Reload the Archive.",
  );
}

function decodeArchiveCursor(
  sessionId: string,
  value: string,
  expectedQueryHash: string,
  now: Date,
) {
  try {
    if (value.length > 2_048) invalidArchiveCursor();
    const [payload, providedSignature, extra] = value.split(".");
    if (!payload || !providedSignature || extra) invalidArchiveCursor();
    const expected = Buffer.from(cursorSignature(sessionId, payload));
    const received = Buffer.from(providedSignature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      invalidArchiveCursor();
    }
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<ArchiveCursorPayload>;
    if (
      parsed.v !== CURSOR_VERSION ||
      !/^\d{4}-\d{2}-\d{2}$/.test(parsed.latestDate ?? "") ||
      !/^\d{4}-\d{2}-\d{2}$/.test(parsed.lastDate ?? "") ||
      typeof parsed.sourceRevision !== "string" || parsed.sourceRevision.length !== 22 ||
      parsed.queryHash !== expectedQueryHash ||
      !Number.isSafeInteger(parsed.issuedAt) ||
      Number(parsed.issuedAt) > now.getTime() + 5_000 ||
      Number(parsed.issuedAt) < now.getTime() - CURSOR_TTL_MS
    ) {
      invalidArchiveCursor();
    }
    return parsed as ArchiveCursorPayload;
  } catch (error) {
    if (error instanceof ArchiveServiceError) throw error;
    invalidArchiveCursor();
  }
}

function normalizedBrowseQuery(query: ArchiveBrowseQuery) {
  const normalizedQuery = normalizeArchiveSearch(query.query);
  if (normalizedQuery.length > 64) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_FILTERS", "Archive search is too long.");
  }
  const month = query.month?.trim() || undefined;
  if (month && !/^\d{4}-\d{2}$/.test(month)) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_FILTERS", "Choose a valid Archive month.");
  }
  const status = query.status ?? "all";
  if (!isArchiveStatusFilter(status)) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_FILTERS", "Choose a valid Archive status.");
  }
  const pageSize = query.limit ?? ARCHIVE_DEFAULT_PAGE_SIZE;
  if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > ARCHIVE_MAX_PAGE_SIZE) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_FILTERS", "Archive page size is invalid.");
  }
  return { normalizedQuery, month, status, pageSize };
}

function archiveQueryHash(filters: ReturnType<typeof normalizedBrowseQuery>) {
  return createHash("sha256")
    .update(JSON.stringify({
      query: filters.normalizedQuery,
      month: filters.month ?? null,
      status: filters.status,
      pageSize: filters.pageSize,
    }))
    .digest("base64url")
    .slice(0, 22);
}

function archiveSourceRevision(
  unlocks: readonly ArchiveUnlockRow[],
  results: readonly ArchiveResultSummaryRow[],
  recalls: readonly ArchiveRecallSummaryRow[],
  builds: readonly ArchiveBuildSummaryRow[],
) {
  return createHash("sha256")
    .update(JSON.stringify({
      unlocks: unlocks.map((unlock) => [
        unlock.date_key,
        unlock.flag_code,
        unlock.unlocked_at,
        unlock.completed_at,
        unlock.result_id,
      ]),
      results: results.map((result) => [result.date_key, result.id, result.created_at]),
      recalls: recalls.map((recall) => [recall.date_key, recall.status, recall.updated_at]),
      builds: builds.map((build) => [build.date_key, build.status, build.updated_at]),
    }))
    .digest("base64url")
    .slice(0, 22);
}

function statusMatches(status: ArchiveStatusFilter, dayStatus: ArchiveHistoryDay["status"]) {
  if (status === "all") return true;
  if (status === "open") return dayStatus === "unlocked" || dayStatus === "completed";
  return status === dayStatus;
}

export async function getArchiveList(
  sessionId: string,
  query: ArchiveBrowseQuery = {},
  now = new Date(),
): Promise<ArchiveListResponse> {
  if (Number.isNaN(now.getTime())) {
    throw new ArchiveServiceError(500, "ARCHIVE_CLOCK_INVALID", "Archive time is unavailable.");
  }
  const filters = normalizedBrowseQuery(query);
  const queryHash = archiveQueryHash(filters);
  const cursor = query.cursor
    ? decodeArchiveCursor(sessionId, query.cursor, queryHash, now)
    : null;
  const database = getDatabase();
  const [growth, unlocks, results, recalls, builds] = await Promise.all([
    getGrowthState(sessionId, now),
    database.listArchiveUnlocks(sessionId),
    database.listArchiveResultSummaries(sessionId),
    database.listArchiveRecallRunSummaries(sessionId),
    database.listArchiveBuildRunSummaries(sessionId),
  ]);
  const unlockByDate = new Map(unlocks.map((unlock) => [unlock.date_key, unlock]));
  const resultByDate = new Map(results.flatMap((result) =>
    result.date_key ? [[result.date_key, result] as const] : [],
  ));
  const recallByDate = new Map(recalls.map((recall) => [recall.date_key, recall]));
  const buildByDate = new Map(builds.map((build) => [build.date_key, build]));
  const sourceRevision = archiveSourceRevision(unlocks, results, recalls, builds);
  if (cursor && cursor.sourceRevision !== sourceRevision) {
    throw new ArchiveServiceError(
      409,
      "ARCHIVE_CURSOR_STALE",
      "Archive access changed while this page was open. Reloading keeps the list consistent.",
    );
  }
  const today = Date.parse(`${utcDateKey(now)}T00:00:00.000Z`);
  const latestDate = cursor?.latestDate
    ?? new Date(today - DAY_MS).toISOString().slice(0, 10);
  const months = archiveMonthOptions(latestDate);
  if (filters.month && !months.some((month) => month.key === filters.month)) {
    throw new ArchiveServiceError(400, "INVALID_ARCHIVE_FILTERS", "Choose a valid Archive month.");
  }
  const statusForDate = (dateKey: string): ArchiveHistoryDay["status"] => {
    if (resultByDate.has(dateKey)) return "completed";
    return unlockByDate.has(dateKey) ? "unlocked" : "locked";
  };
  const countryForRevealedDate = (dateKey: string) =>
    unlockByDate.has(dateKey) ? dailyFlagEntry(dateKey).country : null;
  const dates = archiveHistoricalDateRange(latestDate).filter((dateKey) => {
    if (filters.month && !dateKey.startsWith(`${filters.month}-`)) return false;
    if (!statusMatches(filters.status, statusForDate(dateKey))) return false;
    if (!filters.normalizedQuery) return true;
    if (dateKey.includes(filters.normalizedQuery)) return true;
    const country = countryForRevealedDate(dateKey);
    return country?.toLocaleLowerCase("en-US").includes(filters.normalizedQuery) ?? false;
  });
  let startIndex = 0;
  if (cursor) {
    const cursorIndex = dates.indexOf(cursor.lastDate);
    if (cursorIndex < 0) {
      throw new ArchiveServiceError(
        409,
        "ARCHIVE_CURSOR_STALE",
        "Archive filters changed while this page was open. Reload the Archive.",
      );
    }
    startIndex = cursorIndex + 1;
  }
  const pageDates = dates.slice(startIndex, startIndex + filters.pageSize);
  const viewCache = new Map<string, Promise<ArchiveHistoryDay>>();
  const dayView = (dateKey: string) => {
    const existing = viewCache.get(dateKey);
    if (existing) return existing;
    const unlock = unlockByDate.get(dateKey);
    const value = unlock
      ? archiveDayView(
          unlock,
          resultByDate.get(dateKey),
          recallByDate.get(dateKey),
          buildByDate.get(dateKey),
        )
      : Promise.resolve(lockedArchiveDay(dateKey));
    viewCache.set(dateKey, value);
    return value;
  };
  const history = await Promise.all(pageDates.map(dayView));
  const hasMore = startIndex + pageDates.length < dates.length;
  const nextCursor = hasMore && pageDates.length
    ? encodeArchiveCursor(sessionId, {
        v: CURSOR_VERSION,
        latestDate,
        sourceRevision,
        lastDate: pageDates.at(-1)!,
        queryHash,
        issuedAt: cursor?.issuedAt ?? now.getTime(),
      })
    : null;
  const featured = await Promise.all(
    ARCHIVE_FEATURED_DATES
      .filter((item) => item.dateKey >= ARCHIVE_EARLIEST_DATE && item.dateKey <= latestDate)
      .map(async (item) => ({ ...await dayView(item.dateKey), ...item })),
  );
  return {
    rulesVersion: ARCHIVE_DISCOVERY_RULES_VERSION,
    serverNow: now.toISOString(),
    archiveKeys: growth.progress.archiveKeys,
    archivePlayRemainder: growth.progress.archivePlayRemainder,
    playsPerKey: 5,
    featured,
    months,
    filters: {
      query: filters.normalizedQuery,
      month: filters.month ?? null,
      status: filters.status,
      total: dates.length,
      earliestDate: ARCHIVE_EARLIEST_DATE,
      latestDate,
    },
    history,
    pagination: {
      pageSize: filters.pageSize,
      nextCursor,
    },
  };
}

export async function unlockArchiveDay(
  sessionId: string,
  dateKey: string,
  requestId: string,
  now = new Date(),
): Promise<ArchiveUnlockResponse> {
  parseArchiveDate(dateKey, now);
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag.code);
  let record;
  try {
    record = await getDatabase().unlockArchiveDaily({
      sessionId,
      dateKey,
      flagCode: flag.code,
      requestId,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      if (/ARCHIVE_KEYS_EMPTY/.test(error.message)) {
        throw new ArchiveServiceError(409, "ARCHIVE_KEYS_EMPTY", "Play five valid rounds to earn another Archive Key.");
      }
      if (/ARCHIVE_REQUEST_CONFLICT/.test(error.message)) {
        throw new ArchiveServiceError(409, "ARCHIVE_REQUEST_CONFLICT", "This unlock request was already used for another date.");
      }
    }
    throw error;
  }
  return {
    unlock: await archiveDayView(record.unlock),
    archiveKeys: record.archiveKeys,
    deduplicated: record.deduplicated,
  };
}

export async function getArchivePuzzle(
  sessionId: string,
  dateKey: string,
  now = new Date(),
): Promise<PuzzleResponse> {
  const { unlock, flag } = await requireArchiveDayAccess(sessionId, dateKey, now);
  const database = getDatabase();
  const result = await database.findArchiveResult(sessionId, dateKey);
  const resolvedModel = resolveFlagModel(
    flag.code,
    unlock.flag_model_version,
    unlock.canonical_asset_hash,
  );
  const provenance = resolvedModel?.provenance ?? currentFlagModelProvenance(flag.code);
  const modelFlag = resolvedModel?.flag ?? flag;
  if (result && unlock.result_id === null) {
    await database.completeArchiveUnlock({
      sessionId,
      dateKey,
      resultId: result.id,
      now: now.getTime(),
    });
  }
  return {
    puzzle: {
      id: archivePuzzleId(dateKey, flag.code),
      mode: "archive",
      flagCode: modelFlag.code,
      country: modelFlag.country,
      modelDetail: flagModelDetail(modelFlag),
      dateKey,
      startsAt: `${dateKey}T00:00:00.000Z`,
      endsAt: new Date(Date.parse(`${dateKey}T00:00:00.000Z`) + DAY_MS).toISOString(),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
      flagModelVersion: provenance.flagModelVersion,
      canonicalAssetHash: provenance.canonicalAssetHash,
    },
    completed: Boolean(result),
    result: result ? toStoredResult(result, true) : null,
    stats: await getStats(sessionId, now),
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
  };
}

export async function requireArchiveDayAccess(
  sessionId: string,
  dateKey: string,
  now = new Date(),
) {
  parseArchiveDate(dateKey, now);
  const unlock = await getDatabase().findArchiveUnlock(sessionId, dateKey);
  if (!unlock) {
    throw new ArchiveServiceError(
      403,
      "ARCHIVE_NOT_UNLOCKED",
      "Use an Archive Key before opening this Daily.",
    );
  }
  const flag = dailyFlagEntry(dateKey);
  if (unlock.flag_code !== flag.code) {
    throw new ArchiveServiceError(
      409,
      "ARCHIVE_CONTENT_MISMATCH",
      "This Archive entry no longer matches the saved Daily.",
    );
  }
  return { unlock, flag };
}
