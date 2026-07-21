import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import {
  ARCHIVE_DISCOVERY_RULES_VERSION,
  ARCHIVE_EARLIEST_DATE,
  archiveHistoricalDateRange,
  archiveMonthOptions,
  normalizeArchiveSearch,
} from "@/lib/archive-discovery";
import { dailyFlagEntry } from "@/lib/flag-catalog";
import {
  ArchiveServiceError,
  getArchiveList,
  unlockArchiveDay,
} from "@/server/archive-service";
import { ensureSession, resetDatabaseForTests } from "@/server/db";
import { processGrowthPlay } from "@/server/growth-service";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

async function earnKey(sessionId: string, now: Date, prefix: string) {
  for (let index = 0; index < 5; index += 1) {
    await processGrowthPlay(sessionId, {
      sourceKey: `${prefix}:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: now.toISOString().slice(0, 10),
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
    }, new Date(now.getTime() + index));
  }
}

test("Archive discovery date helpers are exact, descending, and Unicode-normalized", () => {
  const range = archiveHistoricalDateRange("2020-02-02");
  assert.deepEqual(range.slice(0, 3), ["2020-02-02", "2020-02-01", "2020-01-31"]);
  assert.equal(range.at(-1), ARCHIVE_EARLIEST_DATE);
  assert.deepEqual(archiveMonthOptions("2020-02-02"), [
    { key: "2020-02", label: "February 2020" },
    { key: "2020-01", label: "January 2020" },
  ]);
  assert.equal(normalizeArchiveSearch("  ＦＲＡＮＣＥ   Flag  "), "france flag");
});

test("default Archive discovery is bounded and pages the frozen UTC range without overlap", async () => {
  const sessionId = "d4bc8c66-0daa-4d41-9c40-ad22a93dde14";
  const now = new Date("2026-07-19T12:00:00.000Z");
  await ensureSession(sessionId);

  const first = await getArchiveList(sessionId, { limit: 4 }, now);
  assert.equal(first.rulesVersion, ARCHIVE_DISCOVERY_RULES_VERSION);
  assert.deepEqual(first.history.map((day) => day.dateKey), [
    "2026-07-18",
    "2026-07-17",
    "2026-07-16",
    "2026-07-15",
  ]);
  assert.equal(first.history.every((day) => day.country === null && day.flagCode === null), true);
  assert.equal(first.filters.latestDate, "2026-07-18");
  assert.equal(first.filters.earliestDate, ARCHIVE_EARLIEST_DATE);
  assert.ok(first.filters.total > 2_000);
  assert.equal(first.featured.length, 3);
  assert.ok(first.featured.every((day) => day.country === null && day.flagCode === null));
  assert.ok(first.pagination.nextCursor);

  const second = await getArchiveList(sessionId, {
    limit: 4,
    cursor: first.pagination.nextCursor!,
  }, new Date(now.getTime() + 500));
  assert.deepEqual(second.history.map((day) => day.dateKey), [
    "2026-07-14",
    "2026-07-13",
    "2026-07-12",
    "2026-07-11",
  ]);
  assert.equal(new Set([...first.history, ...second.history].map((day) => day.dateKey)).size, 8);
});

test("month, status, date, and revealed-country filters preserve locked-country privacy", async () => {
  const sessionId = "e5bc8c66-0daa-4d41-9c40-ad22a93dde15";
  const now = new Date("2026-07-19T12:00:00.000Z");
  const dateKey = "2026-07-18";
  const country = dailyFlagEntry(dateKey).country;
  await ensureSession(sessionId);

  const hiddenSearch = await getArchiveList(sessionId, { query: country }, now);
  assert.equal(hiddenSearch.filters.total, 0);

  await earnKey(sessionId, now, "archive-search-key");
  await unlockArchiveDay(sessionId, dateKey, randomUUID(), now);

  const revealedSearch = await getArchiveList(sessionId, { query: country.toUpperCase() }, now);
  assert.equal(revealedSearch.filters.query, country.toLowerCase());
  assert.deepEqual(revealedSearch.history.map((day) => day.dateKey), [dateKey]);
  assert.equal(revealedSearch.history[0]?.country, country);
  assert.equal(revealedSearch.history[0]?.status, "unlocked");

  const open = await getArchiveList(sessionId, { status: "open" }, now);
  assert.equal(open.filters.total, 1);
  assert.equal(open.history[0]?.dateKey, dateKey);

  const june = await getArchiveList(sessionId, { month: "2026-06" }, now);
  assert.equal(june.filters.total, 30);
  assert.equal(june.history[0]?.dateKey, "2026-06-30");
  assert.equal(june.history.at(-1)?.dateKey, "2026-06-01");

  const dateSearch = await getArchiveList(sessionId, { query: "2026-07-1", limit: 60 }, now);
  assert.equal(dateSearch.filters.total, 9);
  assert.ok(dateSearch.history.every((day) => day.dateKey.startsWith("2026-07-1")));
});

test("Archive cursor rejects filter tampering, cross-session reuse, expiry, and source revision changes", async () => {
  const owner = "f6bc8c66-0daa-4d41-9c40-ad22a93dde16";
  const other = "07bc8c66-0daa-4d41-9c40-ad22a93dde17";
  const now = new Date("2026-07-19T12:00:00.000Z");
  await ensureSession(owner);
  await ensureSession(other);
  const first = await getArchiveList(owner, { limit: 2 }, now);
  const cursor = first.pagination.nextCursor!;

  await assert.rejects(
    () => getArchiveList(owner, { limit: 2, month: "2026-06", cursor }, now),
    (error) => error instanceof ArchiveServiceError && error.code === "INVALID_ARCHIVE_CURSOR",
  );
  await assert.rejects(
    () => getArchiveList(other, { limit: 2, cursor }, now),
    (error) => error instanceof ArchiveServiceError && error.code === "INVALID_ARCHIVE_CURSOR",
  );
  await assert.rejects(
    () => getArchiveList(owner, { limit: 2, cursor }, new Date(now.getTime() + 30 * 60 * 1_000 + 1)),
    (error) => error instanceof ArchiveServiceError && error.code === "INVALID_ARCHIVE_CURSOR",
  );

  await earnKey(owner, now, "archive-stale-key");
  await unlockArchiveDay(owner, "2026-07-18", randomUUID(), now);
  await assert.rejects(
    () => getArchiveList(owner, { limit: 2, cursor }, new Date(now.getTime() + 1_000)),
    (error) => error instanceof ArchiveServiceError && error.code === "ARCHIVE_CURSOR_STALE",
  );
});

test("Archive discovery rejects malformed filters without widening the supported range", async () => {
  const sessionId = "18bc8c66-0daa-4d41-9c40-ad22a93dde18";
  const now = new Date("2026-07-19T12:00:00.000Z");
  await ensureSession(sessionId);
  for (const query of [
    { month: "2026-13" },
    { status: "shared" as never },
    { limit: 0 },
    { limit: 61 },
    { query: "x".repeat(65) },
  ]) {
    await assert.rejects(
      () => getArchiveList(sessionId, query, now),
      (error) => error instanceof ArchiveServiceError && error.code === "INVALID_ARCHIVE_FILTERS",
    );
  }
});
