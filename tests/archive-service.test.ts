import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { dailyFlagEntry } from "@/lib/flag-catalog";
import {
  ArchiveServiceError,
  getArchiveList,
  getArchivePuzzle,
  unlockArchiveDay,
} from "@/server/archive-service";
import { ensureSession, resetDatabaseForTests } from "@/server/db";
import { deleteSessionData, getStatsPage, submitResult } from "@/server/game-service";
import { processGrowthPlay } from "@/server/growth-service";
import { createResultShare, getPublicResultShare } from "@/server/share-service";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "archive-unit-test-share-secret-32-characters";

after(() => resetDatabaseForTests());

async function earnArchiveKey(sessionId: string, now: Date) {
  for (let index = 0; index < 5; index += 1) {
    await processGrowthPlay(sessionId, {
      sourceKey: `archive-eligible:${sessionId}:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: now.toISOString().slice(0, 10),
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
    }, new Date(now.getTime() + index));
  }
}

test("Archive unlock spends one play-earned Key and safely deduplicates retries", async () => {
  const sessionId = "a1bc8c66-0daa-4d41-9c40-ad22a93dde11";
  const now = new Date("2026-07-17T12:00:00.000Z");
  const dateKey = "2026-07-16";
  await ensureSession(sessionId);
  await earnArchiveKey(sessionId, now);

  const before = await getArchiveList(sessionId, {}, now);
  assert.equal(before.archiveKeys, 1);
  assert.equal(before.archivePlayRemainder, 0);
  assert.equal(before.history[0]?.dateKey, dateKey);
  assert.equal(before.history[0]?.status, "locked");

  const requestId = randomUUID();
  const first = await unlockArchiveDay(sessionId, dateKey, requestId, now);
  assert.equal(first.deduplicated, false);
  assert.equal(first.archiveKeys, 0);
  assert.equal(first.unlock.status, "unlocked");
  assert.equal(first.unlock.country, dailyFlagEntry(dateKey).country);

  const retry = await unlockArchiveDay(sessionId, dateKey, requestId, now);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.archiveKeys, 0);
  const sameDateNewRequest = await unlockArchiveDay(sessionId, dateKey, randomUUID(), now);
  assert.equal(sameDateNewRequest.deduplicated, true);
  assert.equal(sameDateNewRequest.archiveKeys, 0);

  await assert.rejects(
    () => unlockArchiveDay(sessionId, "2026-07-15", requestId, now),
    (error) => error instanceof ArchiveServiceError && error.code === "ARCHIVE_REQUEST_CONFLICT",
  );
  await assert.rejects(
    () => unlockArchiveDay(sessionId, "2026-07-15", randomUUID(), now),
    (error) => error instanceof ArchiveServiceError && error.code === "ARCHIVE_KEYS_EMPTY",
  );
});

test("Archive result is restorable and shareable without Daily streak, ranking, or growth", async () => {
  const sessionId = "b2bc8c66-0daa-4d41-9c40-ad22a93dde12";
  const now = new Date("2026-07-17T13:00:00.000Z");
  const dateKey = "2026-07-14";
  await ensureSession(sessionId);
  await earnArchiveKey(sessionId, now);
  await unlockArchiveDay(sessionId, dateKey, randomUUID(), now);

  const puzzle = await getArchivePuzzle(sessionId, dateKey, now);
  const flag = dailyFlagEntry(dateKey);
  assert.equal(puzzle.puzzle.mode, "archive");
  assert.equal(puzzle.puzzle.id, `archive:${dateKey}:${flag.code}`);
  assert.equal(puzzle.completed, false);

  const result = await submitResult(sessionId, {
    puzzleId: puzzle.puzzle.id,
    mode: "archive",
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, new Date(now.getTime() + 2_000));
  assert.equal(result.result.mode, "archive");
  assert.equal(result.result.dateKey, dateKey);
  assert.equal(result.result.score, 100);
  assert.equal(result.growthAward, null);
  assert.equal(result.dailyInsights, null);
  assert.equal(result.stats.streak, 0);
  assert.equal(result.stats.playedDaily, 0);

  const duplicate = await submitResult(sessionId, {
    puzzleId: puzzle.puzzle.id,
    mode: "archive",
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, new Date(now.getTime() + 3_000));
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.result.id, result.result.id);

  const restored = await getArchivePuzzle(sessionId, dateKey, now);
  assert.equal(restored.completed, true);
  assert.equal(restored.result?.drawingDataUrl?.startsWith("data:image/png;base64,"), true);
  const archive = await getArchiveList(sessionId, {}, now);
  assert.equal(archive.history.find((day) => day.dateKey === dateKey)?.status, "completed");

  const dailyStats = await getStatsPage(sessionId, "daily", now);
  const archiveStats = await getStatsPage(sessionId, "archive", now);
  assert.equal(dailyStats.dashboard.overview.drawn, 0);
  assert.equal(dailyStats.dashboard.overview.currentStreak, 0);
  assert.equal(archiveStats.dashboard.overview.drawn, 1);

  const share = await createResultShare(sessionId, result.result.id, "https://vexle.org", now);
  const token = new URL(share.share.url).pathname.split("/").filter(Boolean).at(-1);
  assert.ok(token);
  const publicShare = await getPublicResultShare(token, now);
  assert.equal(publicShare.share.mode, "archive");
  assert.equal(publicShare.share.dateKey, dateKey);
  assert.equal(publicShare.share.country, flag.country);
  assert.equal(publicShare.share.spoilerHidden, false);

  assert.equal(await deleteSessionData(sessionId), 1);
  const afterDelete = await getArchiveList(sessionId, {}, now);
  assert.equal(afterDelete.archiveKeys, 0);
  assert.ok(afterDelete.history.every((day) => day.status === "locked"));
});

test("Archive rejects current, future, malformed, and still-locked dates", async () => {
  const sessionId = "c3bc8c66-0daa-4d41-9c40-ad22a93dde13";
  const now = new Date("2026-07-17T14:00:00.000Z");
  await ensureSession(sessionId);
  await assert.rejects(
    () => unlockArchiveDay(sessionId, "2026-07-17", randomUUID(), now),
    (error) => error instanceof ArchiveServiceError && error.code === "ARCHIVE_DATE_NOT_HISTORICAL",
  );
  await assert.rejects(
    () => unlockArchiveDay(sessionId, "2026-02-30", randomUUID(), now),
    (error) => error instanceof ArchiveServiceError && error.code === "INVALID_ARCHIVE_DATE",
  );
  await assert.rejects(
    () => getArchivePuzzle(sessionId, "2026-07-16", now),
    (error) => error instanceof ArchiveServiceError && error.code === "ARCHIVE_NOT_UNLOCKED",
  );
});
