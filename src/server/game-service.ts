import { randomInt } from "node:crypto";

import { dailyFlagEntry, findFlag, flagCatalog, utcDateKey } from "@/lib/flag-catalog";
import { getDatabase, type ResultRow } from "@/server/db";
import { SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import type { ApiStats, GameMode, PuzzleResponse, ResultResponse, StoredResult } from "@/types/api";

export class GameServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function dayBounds(dateKey: string) {
  const startsAt = `${dateKey}T00:00:00.000Z`;
  const endsAt = new Date(Date.parse(startsAt) + 86_400_000).toISOString();
  return { startsAt, endsAt };
}

function toStoredResult(row: ResultRow, includeDrawing = false): StoredResult {
  const flag = findFlag(row.flag_code);
  return {
    id: row.id,
    puzzleId: row.puzzle_id,
    mode: row.mode,
    flagCode: row.flag_code,
    country: flag?.country ?? row.flag_code.toUpperCase(),
    score: row.score,
    algorithmVersion: row.algorithm_version,
    createdAt: new Date(row.created_at).toISOString(),
    ...(includeDrawing ? { drawingDataUrl: `data:image/png;base64,${row.drawing_png_base64}` } : {}),
  };
}

export async function getStats(sessionId: string, now = new Date()): Promise<ApiStats> {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const rows = await database.listResultsForSession(sessionId);
  const daily = rows.filter((row) => row.mode === "daily" && row.date_key);
  const dailyByDate = new Map(daily.map((row) => [row.date_key as string, row.score]));
  let streak = 0;
  const cursor = new Date(`${dateKey}T00:00:00.000Z`);
  while (dailyByDate.has(utcDateKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return {
    today: dailyByDate.get(dateKey) ?? null,
    best: daily.length ? Math.max(...daily.map((row) => row.score)) : 0,
    streak,
    playedDaily: daily.length,
    practiceCount: rows.length - daily.length,
  };
}

export async function getDailyPuzzle(sessionId: string, now = new Date()): Promise<PuzzleResponse> {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const flag = dailyFlagEntry(dateKey);
  const puzzleId = `daily:${dateKey}:${flag.code}`;
  const row = await database.findDailyResult(sessionId, dateKey);
  return {
    puzzle: {
      id: puzzleId,
      mode: "daily",
      flagCode: flag.code,
      country: flag.country,
      dateKey,
      ...dayBounds(dateKey),
      algorithmVersion: SCORE_ALGORITHM_VERSION,
    },
    completed: Boolean(row),
    result: row ? toStoredResult(row, true) : null,
    stats: await getStats(sessionId, now),
  };
}

export async function getPracticePuzzle(
  sessionId: string,
  exclude?: string,
  requestedCode?: string,
): Promise<PuzzleResponse> {
  const requestedFlag = requestedCode ? findFlag(requestedCode) : undefined;
  const candidates = flagCatalog.filter((flag) => flag.code !== exclude);
  const flag = requestedFlag ?? candidates[randomInt(candidates.length)] ?? flagCatalog[0];
  return {
    puzzle: {
      id: `practice:${flag.code}`,
      mode: "practice",
      flagCode: flag.code,
      country: flag.country,
      algorithmVersion: SCORE_ALGORITHM_VERSION,
    },
    completed: false,
    result: null,
    stats: await getStats(sessionId),
  };
}

function resolvePuzzle(puzzleId: string, mode: GameMode, now = new Date()) {
  if (mode === "daily") {
    const dateKey = utcDateKey(now);
    const flag = dailyFlagEntry(dateKey);
    if (puzzleId !== `daily:${dateKey}:${flag.code}`) {
      throw new GameServiceError(409, "PUZZLE_EXPIRED", "This daily puzzle is no longer active.");
    }
    return { flag, dateKey };
  }
  const match = /^practice:([a-z]{2})$/.exec(puzzleId);
  const flag = match ? findFlag(match[1]) : undefined;
  if (!flag) throw new GameServiceError(400, "INVALID_PUZZLE", "The practice puzzle is invalid.");
  return { flag, dateKey: null };
}

export async function submitResult(
  sessionId: string,
  input: { puzzleId: string; mode: GameMode; drawingDataUrl: string },
  now = new Date(),
): Promise<ResultResponse> {
  const database = getDatabase();
  const { flag, dateKey } = resolvePuzzle(input.puzzleId, input.mode, now);

  if (input.mode === "daily") {
    const existing = await database.findDailyResult(sessionId, dateKey as string);
    if (existing) {
      return {
        result: toStoredResult(existing, true),
        stats: await getStats(sessionId, now),
        deduplicated: true,
      };
    }
  }

  const recentCount = await database.countRecentResults(sessionId, now.getTime() - 10 * 60_000);
  if (recentCount >= 60) {
    throw new GameServiceError(429, "RATE_LIMITED", "Too many submissions. Please try again later.");
  }

  const scored = scoreDrawing(flag.code, input.drawingDataUrl);
  const createdAt = now.getTime();
  let row: ResultRow;
  try {
    row = await database.insertResult({
      session_id: sessionId,
      puzzle_id: input.puzzleId,
      date_key: dateKey,
      mode: input.mode,
      flag_code: flag.code,
      score: scored.score,
      algorithm_version: SCORE_ALGORITHM_VERSION,
      drawing_png_base64: scored.png.toString("base64"),
      created_at: createdAt,
    });
  } catch (error) {
    if (input.mode === "daily") {
      const existing = await database.findDailyResult(sessionId, dateKey as string);
      if (existing) {
        return {
          result: toStoredResult(existing, true),
          stats: await getStats(sessionId, now),
          deduplicated: true,
        };
      }
    }
    throw error;
  }
  return {
    result: toStoredResult(row, true),
    stats: await getStats(sessionId, now),
    deduplicated: false,
  };
}

export async function deleteSessionData(sessionId: string) {
  return getDatabase().deleteSessionData(sessionId);
}
