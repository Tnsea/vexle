import { gradeForScore } from "@/lib/grades";
import type {
  DailyRankingEntry,
  DailyRankingProfile,
  DailyRankingResponse,
} from "@/types/api";

const DAY_MS = 86_400_000;
const MAX_PUBLIC_ENTRIES = 100;

export type RankingWindowPeriod = "today" | "7-days";

export interface DailyRankingSourceRow {
  sessionId: string;
  dateKey: string;
  score: number;
  algorithmVersion: string;
  createdAt: number;
  displayName: string | null;
  rankingVisible: boolean;
  sticker?: { flagCode: string; country: string } | null;
  profileUrl?: string | null;
}

export interface DailyRankingBuildOptions {
  rows: readonly DailyRankingSourceRow[];
  streakDates: ReadonlyMap<string, readonly string[]>;
  viewerSessionId: string;
  viewerProfile: DailyRankingProfile;
  algorithmVersion: string;
  country: string;
  now?: Date;
}

interface RankedSession {
  sessionId: string;
  displayName: string | null;
  rankingVisible: boolean;
  sticker: { flagCode: string; country: string } | null;
  profileUrl: string | null;
  points: number;
  averageScore: number;
  completedDays: number;
  firstCreatedAt: number;
}

export class DisplayNameValidationError extends Error {
  constructor(
    public code: "DISPLAY_NAME_LENGTH" | "DISPLAY_NAME_CHARACTERS" | "DISPLAY_NAME_RESERVED",
    message: string,
  ) {
    super(message);
  }
}

const RESERVED_NAME_PARTS = new Set([
  "admin",
  "administrator",
  "anonymous",
  "deleted",
  "moderator",
  "official",
  "staff",
  "support",
  "system",
  "vexle",
  "you",
]);

const BLOCKED_NAME_PARTS = new Set([
  "asshole",
  "bitch",
  "cunt",
  "fuck",
  "nazi",
  "nigger",
  "porn",
  "shit",
]);

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function dayNumber(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / DAY_MS);
}

export function rankingWindow(period: RankingWindowPeriod, now = new Date()) {
  const endsOn = now.toISOString().slice(0, 10);
  const endDay = dayNumber(endsOn);
  return {
    startsOn: dateKeyFromDay(period === "today" ? endDay : endDay - 6),
    endsOn,
  };
}

export function isRankingWindowPeriod(value: string | null): value is RankingWindowPeriod {
  return value === "today" || value === "7-days";
}

export function nextDailyAt(dateKey: string) {
  return new Date((dayNumber(dateKey) + 1) * DAY_MS).toISOString();
}

export function dailyRankingRefreshDelay(generatedAt: string, resetAt: string) {
  const generatedTime = Date.parse(generatedAt);
  const resetTime = Date.parse(resetAt);
  if (!Number.isFinite(generatedTime) || !Number.isFinite(resetTime)) return null;
  return Math.max(0, resetTime - generatedTime);
}

export function normalizePublicDisplayName(input: string) {
  const normalized = input.normalize("NFKC").trim().replace(/\s+/gu, " ");
  const length = Array.from(normalized).length;
  if (length < 3 || length > 20) {
    throw new DisplayNameValidationError(
      "DISPLAY_NAME_LENGTH",
      "Public names must be between 3 and 20 characters.",
    );
  }
  if (!/^[\p{L}\p{N}](?:[\p{L}\p{N} ._-]*[\p{L}\p{N}])?$/u.test(normalized)) {
    throw new DisplayNameValidationError(
      "DISPLAY_NAME_CHARACTERS",
      "Use letters, numbers, spaces, periods, underscores, or hyphens only.",
    );
  }

  const lowered = normalized.toLocaleLowerCase("en-US");
  const words = lowered.split(/[\s._-]+/u).filter(Boolean);
  const compact = words.join("");
  const resemblesUrl = /(?:https?|www)|\.(?:com|net|org|io|gg)$/iu.test(lowered);
  if (
    resemblesUrl ||
    compact.includes("vexle") ||
    words.some((word) => RESERVED_NAME_PARTS.has(word) || BLOCKED_NAME_PARTS.has(word))
  ) {
    throw new DisplayNameValidationError(
      "DISPLAY_NAME_RESERVED",
      "That public name is reserved or unavailable.",
    );
  }
  return normalized;
}

export function publicDisplayNameKey(displayName: string) {
  return displayName.normalize("NFKC").toLocaleLowerCase("en-US");
}

function validStoredPublicDisplayName(displayName: string | null) {
  if (displayName === null) return null;
  try {
    return normalizePublicDisplayName(displayName) === displayName ? displayName : null;
  } catch {
    return null;
  }
}

export function validDailyRankingRows(
  rows: readonly DailyRankingSourceRow[],
  algorithmVersion: string,
  now = new Date(),
) {
  const window = rankingWindow("today", now);
  return rows.filter(
    (row) =>
      row.algorithmVersion === algorithmVersion &&
      row.dateKey >= window.startsOn &&
      row.dateKey <= window.endsOn &&
      row.createdAt >= Date.parse(`${row.dateKey}T00:00:00.000Z`) &&
      row.createdAt < Date.parse(`${row.dateKey}T00:00:00.000Z`) + DAY_MS &&
      row.createdAt <= now.getTime(),
  );
}

function currentStreak(dateKeys: readonly string[], today: string) {
  const days = new Set(dateKeys.map(dayNumber));
  let cursor = dayNumber(today);
  if (!days.has(cursor)) cursor -= 1;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

function aggregateSessions(rows: readonly DailyRankingSourceRow[]): RankedSession[] {
  const bySession = new Map<string, DailyRankingSourceRow[]>();
  for (const row of rows) {
    const existing = bySession.get(row.sessionId) ?? [];
    existing.push(row);
    bySession.set(row.sessionId, existing);
  }
  return [...bySession.entries()].map(([sessionId, sessionRows]) => {
    const ordered = [...sessionRows].sort((left, right) => left.createdAt - right.createdAt);
    const points = ordered.reduce((sum, row) => sum + row.score, 0);
    const displayName = validStoredPublicDisplayName(ordered[0]?.displayName ?? null);
    return {
      sessionId,
      displayName,
      rankingVisible: ordered[0]?.rankingVisible === true,
      sticker: ordered[0]?.sticker ?? null,
      profileUrl: ordered[0]?.profileUrl ?? null,
      points,
      averageScore: Math.round(points / ordered.length),
      completedDays: new Set(ordered.map((row) => row.dateKey)).size,
      firstCreatedAt: ordered[0]?.createdAt ?? 0,
    };
  });
}

function compareRankedSessions(
  left: RankedSession,
  right: RankedSession,
) {
  if (right.points !== left.points) return right.points - left.points;
  const timeDifference = left.firstCreatedAt - right.firstCreatedAt;
  if (timeDifference !== 0) return timeDifference;
  return left.sessionId.localeCompare(right.sessionId);
}

export function dailyRankingCandidateSessionIds(
  rows: readonly DailyRankingSourceRow[],
  viewerSessionId: string,
  algorithmVersion: string,
  now = new Date(),
) {
  const publicSessions = aggregateSessions(validDailyRankingRows(rows, algorithmVersion, now))
    .filter((session) => session.rankingVisible)
    .sort(compareRankedSessions)
    .slice(0, MAX_PUBLIC_ENTRIES)
    .map((session) => session.sessionId);
  return [...new Set([...publicSessions, viewerSessionId])];
}

export function buildDailyRanking(options: DailyRankingBuildOptions): DailyRankingResponse {
  const now = options.now ?? new Date();
  const window = rankingWindow("today", now);
  const today = window.endsOn;
  const validRows = validDailyRankingRows(
    options.rows,
    options.algorithmVersion,
    now,
  );
  const ranked = aggregateSessions(validRows).sort(compareRankedSessions);
  const viewerCompletedToday = validRows.some(
    (row) => row.sessionId === options.viewerSessionId,
  );
  const viewerToday = validRows.find(
    (row) => row.sessionId === options.viewerSessionId && row.dateKey === today,
  );
  const viewerAggregate = ranked.find((entry) => entry.sessionId === options.viewerSessionId);
  const allPublicRanked = ranked.filter((entry) => entry.rankingVisible);
  const publicRanked = allPublicRanked.slice(0, MAX_PUBLIC_ENTRIES);

  const entries: DailyRankingEntry[] = publicRanked.map((entry, index) => ({
    rank: index + 1,
    displayName: entry.displayName ?? `Player ${String(index + 1).padStart(3, "0")}`,
    points: entry.points,
    averageScore: entry.averageScore,
    completedDays: entry.completedDays,
    grade: gradeForScore(entry.averageScore),
    streak: currentStreak(options.streakDates.get(entry.sessionId) ?? [], today),
    isViewer: entry.sessionId === options.viewerSessionId,
    sticker: entry.sticker,
    profileUrl: entry.profileUrl,
  }));

  return {
    generatedAt: now.toISOString(),
    nextDailyAt: nextDailyAt(today),
    period: "today",
    window,
    locked: false,
    puzzle: viewerCompletedToday ? { dateKey: today, country: options.country } : null,
    participantCount: ranked.length,
    publicEntryCount: allPublicRanked.length,
    entries,
    viewer: {
      ...options.viewerProfile,
      completedToday: viewerCompletedToday,
      privatePosition:
        !viewerCompletedToday || !viewerAggregate
          ? null
          : ranked.findIndex((entry) => entry.sessionId === options.viewerSessionId) + 1,
      score: viewerCompletedToday ? viewerToday?.score ?? null : null,
      grade: viewerCompletedToday && viewerToday ? gradeForScore(viewerToday.score) : null,
      streak: viewerCompletedToday
        ? currentStreak(options.streakDates.get(options.viewerSessionId) ?? [], today)
        : 0,
      completedDays: viewerCompletedToday ? viewerAggregate?.completedDays ?? 0 : 0,
      publicRank: viewerCompletedToday
        ? (entries.find((entry) => entry.isViewer)?.rank ?? null)
        : null,
    },
  };
}
