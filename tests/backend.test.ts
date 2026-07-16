import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { after } from "node:test";

import { ensureSession, getDatabase } from "@/server/db";
import {
  GameServiceError,
  deleteSessionData,
  getDailyPuzzle,
  getStats,
  submitResult,
} from "@/server/game-service";
import { InvalidDrawingError, scoreDrawing } from "@/server/scoring";
import { irelandPngDataUrl, solidPngDataUrl } from "./helpers";

const temporaryDirectory = mkdtempSync(join(tmpdir(), "vexle-unit-"));
process.env.VEXLE_DB_PATH = join(temporaryDirectory, "test.sqlite");

after(() => {
  getDatabase().close();
  globalThis.vexleDatabase = undefined;
  globalThis.vexleDatabasePath = undefined;
  rmSync(temporaryDirectory, { recursive: true, force: true });
});

test("server scoring accepts an exact Ireland canvas and rejects malformed drawings", () => {
  assert.equal(scoreDrawing("ie", irelandPngDataUrl()).score, 100);
  assert.equal(scoreDrawing("ie", solidPngDataUrl()).score, 37);
  assert.throws(() => scoreDrawing("ie", "data:image/png;base64,not-a-png"), InvalidDrawingError);
  assert.throws(
    () => scoreDrawing("ie", solidPngDataUrl(899, 540)),
    (error) => error instanceof InvalidDrawingError && /900 by 540/.test(error.message),
  );
});

test("daily submissions are server-scored, idempotent, restorable, and included in stats", () => {
  const sessionId = "unit-test-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  ensureSession(sessionId);
  const puzzle = getDailyPuzzle(sessionId, now);
  assert.equal(puzzle.puzzle.id, "daily:2026-07-16:ie");
  assert.equal(puzzle.completed, false);

  const input = {
    puzzleId: puzzle.puzzle.id,
    mode: "daily" as const,
    drawingDataUrl: solidPngDataUrl(),
  };
  const first = submitResult(sessionId, input, now);
  const duplicate = submitResult(sessionId, input, now);
  assert.equal(first.result.score, 37);
  assert.equal(first.deduplicated, false);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.result.id, first.result.id);

  const restored = getDailyPuzzle(sessionId, now);
  assert.equal(restored.completed, true);
  assert.equal(restored.result?.score, 37);
  assert.match(restored.result?.drawingDataUrl ?? "", /^data:image\/png;base64,/);
  assert.deepEqual(restored.stats, {
    today: 37,
    best: 37,
    streak: 1,
    playedDaily: 1,
    practiceCount: 0,
  });

  const practice = submitResult(
    sessionId,
    { puzzleId: "practice:fr", mode: "practice", drawingDataUrl: solidPngDataUrl() },
    now,
  );
  assert.equal(practice.stats.practiceCount, 1);
  assert.equal(deleteSessionData(sessionId), 2);
  ensureSession(sessionId);
  assert.deepEqual(getStats(sessionId, now), {
    today: null,
    best: 0,
    streak: 0,
    playedDaily: 0,
    practiceCount: 0,
  });
});

test("expired daily puzzle identifiers are rejected", () => {
  const sessionId = "expired-test-session";
  ensureSession(sessionId);
  assert.throws(
    () =>
      submitResult(
        sessionId,
        { puzzleId: "daily:2026-07-15:be", mode: "daily", drawingDataUrl: solidPngDataUrl() },
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    (error) => error instanceof GameServiceError && error.code === "PUZZLE_EXPIRED",
  );
});
