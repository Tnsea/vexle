import { recallRank } from "@/lib/recall-mode";
import type {
  RecallRankingEntry,
  RecallRankingPeriod,
  RecallRankingProfile,
  RecallRankingResponse,
} from "@/types/api";

const DAY_MS = 86_400_000;
const MAX_PUBLIC_ENTRIES = 50;

export interface RecallRankingSourceRow {
  sessionId: string;
  dateKey: string;
  points: number;
  completedAt: number;
  totalResponseMs: number;
  displayName: string | null;
  recallRankingVisible: boolean;
  sticker?: { flagCode: string; country: string } | null;
  profileUrl?: string | null;
}

export interface RecallRankingBuildOptions {
  rows: readonly RecallRankingSourceRow[];
  streakDates: ReadonlyMap<string, readonly string[]>;
  viewerSessionId: string;
  viewerProfile: RecallRankingProfile;
  period: RecallRankingPeriod;
  now?: Date;
}

interface RankedRecallSession {
  sessionId: string;
  displayName: string | null;
  rankingVisible: boolean;
  sticker: { flagCode: string; country: string } | null;
  profileUrl: string | null;
  points: number;
  averagePoints: number;
  completedDays: number;
  totalResponseMs: number;
  firstCompletedAt: number;
  lastCompletedAt: number;
}

function dateKeyFromDay(day: number) {
  return new Date(day * DAY_MS).toISOString().slice(0, 10);
}

function dayNumber(dateKey: string) {
  return Math.floor(Date.parse(`${dateKey}T00:00:00.000Z`) / DAY_MS);
}

function isDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function recallRankingWindow(period: RecallRankingPeriod, now = new Date()) {
  const endsOn = now.toISOString().slice(0, 10);
  const endDay = dayNumber(endsOn);
  return {
    startsOn: dateKeyFromDay(period === "today" ? endDay : endDay - 6),
    endsOn,
  };
}

export function isRecallRankingPeriod(value: string | null): value is RecallRankingPeriod {
  return value === "today" || value === "7-days";
}

export function validRecallRankingRows(
  rows: readonly RecallRankingSourceRow[],
  period: RecallRankingPeriod,
  now = new Date(),
) {
  const window = recallRankingWindow(period, now);
  return rows.filter((row) => {
    if (
      !isDateKey(row.dateKey) ||
      row.dateKey < window.startsOn ||
      row.dateKey > window.endsOn ||
      !Number.isSafeInteger(row.points) ||
      row.points < 0 ||
      row.points > 450 ||
      !Number.isSafeInteger(row.completedAt) ||
      !Number.isSafeInteger(row.totalResponseMs) ||
      row.totalResponseMs < 0
    ) {
      return false;
    }
    const dayStartsAt = Date.parse(`${row.dateKey}T00:00:00.000Z`);
    return row.completedAt >= dayStartsAt && row.completedAt < dayStartsAt + DAY_MS;
  });
}

export function currentRecallRankingStreak(dateKeys: readonly string[], today: string) {
  const days = new Set(dateKeys.filter(isDateKey).map(dayNumber));
  let cursor = dayNumber(today);
  if (!days.has(cursor)) cursor -= 1;
  let streak = 0;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= 1;
  }
  return streak;
}

function aggregateRecallSessions(
  rows: readonly RecallRankingSourceRow[],
): RankedRecallSession[] {
  const bySession = new Map<string, RecallRankingSourceRow[]>();
  for (const row of rows) {
    const sessionRows = bySession.get(row.sessionId) ?? [];
    sessionRows.push(row);
    bySession.set(row.sessionId, sessionRows);
  }

  return [...bySession.entries()].map(([sessionId, sessionRows]) => {
    const ordered = [...sessionRows].sort(
      (left, right) => left.completedAt - right.completedAt || left.dateKey.localeCompare(right.dateKey),
    );
    const latest = ordered.at(-1)!;
    const points = ordered.reduce((sum, row) => sum + row.points, 0);
    const completedDays = new Set(ordered.map((row) => row.dateKey)).size;
    return {
      sessionId,
      displayName: latest.displayName,
      rankingVisible: Boolean(latest.recallRankingVisible && latest.displayName),
      sticker: latest.sticker ?? null,
      profileUrl: latest.profileUrl ?? null,
      points,
      averagePoints: Math.round(points / ordered.length),
      completedDays,
      totalResponseMs: ordered.reduce((sum, row) => sum + row.totalResponseMs, 0),
      firstCompletedAt: ordered[0]!.completedAt,
      lastCompletedAt: latest.completedAt,
    };
  });
}

function compareRecallSessions(
  left: RankedRecallSession,
  right: RankedRecallSession,
  period: RecallRankingPeriod,
) {
  if (right.points !== left.points) return right.points - left.points;
  if (period === "today") {
    if (left.totalResponseMs !== right.totalResponseMs) {
      return left.totalResponseMs - right.totalResponseMs;
    }
    if (left.firstCompletedAt !== right.firstCompletedAt) {
      return left.firstCompletedAt - right.firstCompletedAt;
    }
  } else {
    if (right.completedDays !== left.completedDays) {
      return right.completedDays - left.completedDays;
    }
    if (right.averagePoints !== left.averagePoints) {
      return right.averagePoints - left.averagePoints;
    }
    if (left.lastCompletedAt !== right.lastCompletedAt) {
      return left.lastCompletedAt - right.lastCompletedAt;
    }
  }
  return left.sessionId.localeCompare(right.sessionId);
}

export function recallRankingCandidateSessionIds(
  rows: readonly RecallRankingSourceRow[],
  viewerSessionId: string,
  period: RecallRankingPeriod,
  now = new Date(),
) {
  const publicSessionIds = aggregateRecallSessions(validRecallRankingRows(rows, period, now))
    .filter((session) => session.rankingVisible)
    .sort((left, right) => compareRecallSessions(left, right, period))
    .slice(0, MAX_PUBLIC_ENTRIES)
    .map((session) => session.sessionId);
  return [...new Set([...publicSessionIds, viewerSessionId])];
}

export function buildRecallRanking(options: RecallRankingBuildOptions): RecallRankingResponse {
  const now = options.now ?? new Date();
  const window = recallRankingWindow(options.period, now);
  const today = window.endsOn;
  const validRows = validRecallRankingRows(options.rows, options.period, now);
  const ranked = aggregateRecallSessions(validRows).sort((left, right) =>
    compareRecallSessions(left, right, options.period),
  );
  const viewerToday = validRows.find(
    (row) => row.sessionId === options.viewerSessionId && row.dateKey === today,
  );
  const viewerCompletedToday = Boolean(viewerToday);
  const locked = !viewerCompletedToday;
  const viewerAggregate = ranked.find((entry) => entry.sessionId === options.viewerSessionId);
  const allPublicRanked = ranked.filter((entry) => entry.rankingVisible);
  const publicRanked = allPublicRanked.slice(0, MAX_PUBLIC_ENTRIES);

  const entries: RecallRankingEntry[] = locked
    ? []
    : publicRanked.map((entry, index) => ({
        rank: index + 1,
        displayName: entry.displayName!,
        points: entry.points,
        averagePoints: entry.averagePoints,
        completedDays: entry.completedDays,
        recallRank: recallRank(entry.averagePoints),
        streak: currentRecallRankingStreak(
          options.streakDates.get(entry.sessionId) ?? [],
          today,
        ),
        isViewer: entry.sessionId === options.viewerSessionId,
        sticker: entry.sticker,
        profileUrl: entry.profileUrl,
      }));

  return {
    generatedAt: now.toISOString(),
    period: options.period,
    window,
    locked,
    participantCount: ranked.length,
    publicEntryCount: locked ? 0 : allPublicRanked.length,
    entries,
    viewer: {
      ...options.viewerProfile,
      completedToday: viewerCompletedToday,
      privatePosition:
        locked || !viewerAggregate
          ? null
          : ranked.findIndex((entry) => entry.sessionId === options.viewerSessionId) + 1,
      points: locked ? null : viewerAggregate?.points ?? null,
      recallRank:
        locked || !viewerAggregate ? null : recallRank(viewerAggregate.averagePoints),
      streak: locked
        ? 0
        : currentRecallRankingStreak(
            options.streakDates.get(options.viewerSessionId) ?? [],
            today,
          ),
      completedDays: locked ? 0 : viewerAggregate?.completedDays ?? 0,
      publicRank: locked
        ? null
        : (entries.find((entry) => entry.isViewer)?.rank ?? null),
    },
  };
}
