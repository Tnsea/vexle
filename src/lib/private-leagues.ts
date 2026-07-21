import { rankingWindow } from "@/lib/daily-ranking";
import type {
  PrivateLeagueMemberStatus,
  PrivateLeagueRankingEntry,
  PrivateLeagueRankingPeriod,
  PrivateLeagueRole,
} from "@/types/api";

const DAY_MS = 86_400_000;

const RESERVED_PARTS = new Set([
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
]);

const BLOCKED_PARTS = new Set([
  "asshole",
  "bitch",
  "cunt",
  "fuck",
  "nazi",
  "nigger",
  "porn",
  "shit",
]);

export class PrivateLeagueNameError extends Error {
  constructor(
    public code:
      | "LEAGUE_NAME_LENGTH"
      | "LEAGUE_NAME_CHARACTERS"
      | "LEAGUE_NAME_RESERVED",
    message: string,
  ) {
    super(message);
  }
}

export function normalizePrivateLeagueName(input: string) {
  const normalized = input.normalize("NFKC").trim().replace(/\s+/gu, " ");
  const length = Array.from(normalized).length;
  if (length < 3 || length > 40) {
    throw new PrivateLeagueNameError(
      "LEAGUE_NAME_LENGTH",
      "League names must be between 3 and 40 characters.",
    );
  }
  if (
    !/^[\p{L}\p{N}](?:[\p{L}\p{N} &'()._-]*[\p{L}\p{N})])?$/u.test(normalized) ||
    /[\p{Cc}\p{Cf}]/u.test(normalized)
  ) {
    throw new PrivateLeagueNameError(
      "LEAGUE_NAME_CHARACTERS",
      "Use letters, numbers, spaces, apostrophes, periods, underscores, ampersands, or hyphens only.",
    );
  }
  const lowered = normalized.toLocaleLowerCase("en-US");
  const words = lowered.split(/[\s&'()._-]+/u).filter(Boolean);
  const resemblesContact = /(?:https?|www|@)|\.(?:com|net|org|io|gg)$/iu.test(lowered);
  if (
    resemblesContact ||
    lowered.includes("vexle") ||
    words.some((word) => RESERVED_PARTS.has(word) || BLOCKED_PARTS.has(word))
  ) {
    throw new PrivateLeagueNameError(
      "LEAGUE_NAME_RESERVED",
      "That League name is reserved or unavailable.",
    );
  }
  return normalized;
}

export interface PrivateLeagueRankingMemberSource {
  memberId: string;
  sessionId: string | null;
  displayName: string;
  role: PrivateLeagueRole;
  status: PrivateLeagueMemberStatus;
  exitedAt: number | null;
  isViewer: boolean;
}

export interface PrivateLeagueRankingResultSource {
  memberId: string;
  dateKey: string;
  score: number;
  algorithmVersion: string;
  createdAt: number;
  source: "live" | "snapshot";
}

export interface BuildPrivateLeagueRankingOptions {
  members: readonly PrivateLeagueRankingMemberSource[];
  rows: readonly PrivateLeagueRankingResultSource[];
  period: PrivateLeagueRankingPeriod;
  algorithmVersion: string;
  leagueClosed: boolean;
  now?: Date;
}

function validDateKey(dateKey: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return false;
  const time = Date.parse(`${dateKey}T00:00:00.000Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === dateKey;
}

export function validPrivateLeagueDailyRows(
  rows: readonly PrivateLeagueRankingResultSource[],
  period: PrivateLeagueRankingPeriod,
  algorithmVersion: string,
  now = new Date(),
) {
  const window = rankingWindow(period, now);
  return rows.filter((row) => {
    if (
      row.algorithmVersion !== algorithmVersion ||
      !validDateKey(row.dateKey) ||
      row.dateKey < window.startsOn ||
      row.dateKey > window.endsOn ||
      !Number.isSafeInteger(row.score) ||
      row.score < 0 ||
      row.score > 100
    ) {
      return false;
    }
    const startsAt = Date.parse(`${row.dateKey}T00:00:00.000Z`);
    return row.createdAt >= startsAt && row.createdAt < startsAt + DAY_MS;
  });
}

function isFormer(status: PrivateLeagueMemberStatus) {
  return status === "left" || status === "removed";
}

function aggregateRows(rows: readonly PrivateLeagueRankingResultSource[]) {
  const byDate = new Map<string, PrivateLeagueRankingResultSource>();
  for (const row of [...rows].sort((left, right) => left.createdAt - right.createdAt)) {
    if (!byDate.has(row.dateKey)) byDate.set(row.dateKey, row);
  }
  const values = [...byDate.values()];
  const points = values.reduce((sum, row) => sum + row.score, 0);
  return {
    values,
    points,
    averageScore: values.length === 0 ? null : Math.round(points / values.length),
    completedDays: values.length,
    firstCreatedAt: values[0]?.createdAt ?? Number.MAX_SAFE_INTEGER,
    lastCreatedAt: values.at(-1)?.createdAt ?? Number.MAX_SAFE_INTEGER,
  };
}

export function buildPrivateLeagueRanking(
  options: BuildPrivateLeagueRankingOptions,
): {
  window: { startsOn: string; endsOn: string };
  entries: PrivateLeagueRankingEntry[];
} {
  const now = options.now ?? new Date();
  const window = rankingWindow(options.period, now);
  const rows = validPrivateLeagueDailyRows(
    options.rows,
    options.period,
    options.algorithmVersion,
    now,
  );
  const candidates = options.members.flatMap((member) => {
    if (member.status === "pending" || member.status === "rejected") return [];
    const former = isFormer(member.status) || options.leagueClosed;
    const memberRows = rows.filter(
      (row) =>
        row.memberId === member.memberId &&
        (former ? row.source === "snapshot" : row.source === "live"),
    );
    const aggregate = aggregateRows(memberRows);
    const exitDate = member.exitedAt === null
      ? null
      : new Date(member.exitedAt).toISOString().slice(0, 10);
    if (
      former &&
      aggregate.completedDays === 0 &&
      (!exitDate || exitDate < window.startsOn || exitDate > window.endsOn)
    ) {
      return [];
    }
    return [{
      member,
      former,
      ...aggregate,
      completedToday: aggregate.values.some((row) => row.dateKey === window.endsOn),
    }];
  });

  candidates.sort((left, right) => {
    const leftComplete = left.completedDays > 0;
    const rightComplete = right.completedDays > 0;
    if (leftComplete !== rightComplete) return rightComplete ? 1 : -1;
    if (right.points !== left.points) return right.points - left.points;
    if (
      options.period === "7-days" &&
      right.completedDays !== left.completedDays
    ) {
      return right.completedDays - left.completedDays;
    }
    if ((right.averageScore ?? -1) !== (left.averageScore ?? -1)) {
      return (right.averageScore ?? -1) - (left.averageScore ?? -1);
    }
    const timeDifference = options.period === "today"
      ? left.firstCreatedAt - right.firstCreatedAt
      : left.lastCreatedAt - right.lastCreatedAt;
    if (timeDifference !== 0) return timeDifference;
    return left.member.memberId.localeCompare(right.member.memberId);
  });

  let ranked = 0;
  return {
    window,
    entries: candidates.map((candidate) => {
      const hasScore = candidate.completedDays > 0;
      if (hasScore) ranked += 1;
      return {
        rank: hasScore ? ranked : null,
        memberId: candidate.member.memberId,
        displayName: candidate.member.displayName,
        role: candidate.member.role,
        memberStatus: candidate.member.status,
        former: candidate.former,
        completedToday: candidate.completedToday,
        points: candidate.points,
        averageScore: candidate.averageScore,
        completedDays: candidate.completedDays,
        isViewer: candidate.member.isViewer,
        blocked: false,
      };
    }),
  };
}
