import { randomInt } from "node:crypto";

import { dailyFlagEntry, findFlag, flagCatalog, utcDateKey } from "@/lib/flag-catalog";
import { getDatabase } from "@/server/db";
import { SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import type { ApiStats, GameMode, PuzzleResponse, ResultResponse, StoredResult } from "@/types/api";

interface ResultRow {
  id: number;
  puzzle_id: string;
  mode: GameMode;
  flag_code: string;
  score: number;
  algorithm_version: string;
  drawing_png: Buffer;
  created_at: number;
}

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
    ...(includeDrawing ? { drawingDataUrl: `data:image/png;base64,${row.drawing_png.toString("base64")}` } : {}),
  };
}

export function getStats(sessionId: string, now = new Date()): ApiStats {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const rows = database
    .prepare("SELECT date_key, score, mode FROM results WHERE session_id = ? ORDER BY created_at DESC")
    .all(sessionId) as Array<{ date_key: string | null; score: number; mode: GameMode }>;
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

export function getDailyPuzzle(sessionId: string, now = new Date()): PuzzleResponse {
  const database = getDatabase();
  const dateKey = utcDateKey(now);
  const flag = dailyFlagEntry(dateKey);
  const puzzleId = `daily:${dateKey}:${flag.code}`;
  const row = database
    .prepare("SELECT * FROM results WHERE session_id = ? AND mode = 'daily' AND date_key = ?")
    .get(sessionId, dateKey) as ResultRow | undefined;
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
    stats: getStats(sessionId, now),
  };
}

export function getPracticePuzzle(sessionId: string, exclude?: string): PuzzleResponse {
  const candidates = flagCatalog.filter((flag) => flag.code !== exclude);
  const flag = candidates[randomInt(candidates.length)] ?? flagCatalog[0];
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
    stats: getStats(sessionId),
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

export function submitResult(
  sessionId: string,
  input: { puzzleId: string; mode: GameMode; drawingDataUrl: string },
  now = new Date(),
): ResultResponse {
  const database = getDatabase();
  const { flag, dateKey } = resolvePuzzle(input.puzzleId, input.mode, now);

  if (input.mode === "daily") {
    const existing = database
      .prepare("SELECT * FROM results WHERE session_id = ? AND mode = 'daily' AND date_key = ?")
      .get(sessionId, dateKey) as ResultRow | undefined;
    if (existing) {
      return { result: toStoredResult(existing, true), stats: getStats(sessionId, now), deduplicated: true };
    }
  }

  const recentCount = database
    .prepare("SELECT COUNT(*) AS count FROM results WHERE session_id = ? AND created_at >= ?")
    .get(sessionId, now.getTime() - 10 * 60_000) as { count: number };
  if (recentCount.count >= 60) {
    throw new GameServiceError(429, "RATE_LIMITED", "Too many submissions. Please try again later.");
  }

  const scored = scoreDrawing(flag.code, input.drawingDataUrl);
  const createdAt = now.getTime();
  let info;
  try {
    info = database.prepare(`
      INSERT INTO results (
        session_id, puzzle_id, date_key, mode, flag_code, score,
        algorithm_version, drawing_png, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      sessionId,
      input.puzzleId,
      dateKey,
      input.mode,
      flag.code,
      scored.score,
      SCORE_ALGORITHM_VERSION,
      scored.png,
      createdAt,
    );
  } catch (error) {
    if (input.mode === "daily") {
      const existing = database
        .prepare("SELECT * FROM results WHERE session_id = ? AND mode = 'daily' AND date_key = ?")
        .get(sessionId, dateKey) as ResultRow | undefined;
      if (existing) {
        return { result: toStoredResult(existing, true), stats: getStats(sessionId, now), deduplicated: true };
      }
    }
    throw error;
  }
  const row = database.prepare("SELECT * FROM results WHERE id = ?").get(info.lastInsertRowid) as ResultRow;
  return { result: toStoredResult(row, true), stats: getStats(sessionId, now), deduplicated: false };
}

export function deleteSessionData(sessionId: string) {
  const database = getDatabase();
  const result = database.prepare("DELETE FROM results WHERE session_id = ?").run(sessionId);
  database.prepare("DELETE FROM anonymous_sessions WHERE id = ?").run(sessionId);
  return result.changes;
}
