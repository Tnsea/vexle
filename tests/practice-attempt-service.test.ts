import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { currentFlagModelProvenance } from "@/lib/flag-model";
import { getDatabase, resetDatabaseForTests, type ResultRow } from "@/server/db";
import {
  GameServiceError,
  getPracticeAttemptPuzzle,
} from "@/server/game-service";
import {
  getPracticeAttemptTimeline,
  PracticeAttemptServiceError,
} from "@/server/practice-attempt-service";
import { sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PRACTICE_HISTORY_SECRET =
  "test-only-practice-history-secret-with-more-than-32-characters";

afterEach(() => resetDatabaseForTests());

async function insertPractice(input: {
  sessionId: string;
  flagCode: string;
  score: number;
  createdAt: number;
  legacy?: boolean;
}): Promise<ResultRow> {
  const provenance = currentFlagModelProvenance(input.flagCode);
  return getDatabase().insertResult({
    session_id: input.sessionId,
    puzzle_id: `practice:${input.flagCode}`,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: input.flagCode,
    score: input.score,
    algorithm_version: input.legacy ? "pixel-distance-v1" : "spatial-colour-v4",
    flag_model_version: input.legacy ? null : provenance.flagModelVersion,
    canonical_asset_hash: input.legacy ? null : provenance.canonicalAssetHash,
    pack_content_version: null,
    score_breakdown: input.legacy ? null : {
      version: "score-breakdown-v3",
      components: [
        { key: "placement", score: input.score, weight: 50 },
        { key: "palette", score: input.score, weight: 50 },
      ],
    },
    drawing_timeline: input.legacy ? null : sampleDrawingTimeline(),
    drawing_png_base64: Buffer.from(`practice:${input.flagCode}:${input.score}`).toString("base64"),
    created_at: input.createdAt,
  });
}

test("Practice timeline returns every attempt in stable tuple order and keeps reads reward-free", async () => {
  const owner = "practice-timeline-owner";
  const other = "practice-timeline-other";
  const now = new Date("2026-07-19T12:00:00.000Z");
  const database = getDatabase();
  await database.ensureSession(owner, now.getTime());
  await database.ensureSession(other, now.getTime());
  const oldest = await insertPractice({
    sessionId: owner,
    flagCode: "de",
    score: 52,
    createdAt: now.getTime() - 3_000,
  });
  const sameMillisecondFirst = await insertPractice({
    sessionId: owner,
    flagCode: "fr",
    score: 70,
    createdAt: now.getTime() - 2_000,
  });
  const sameMillisecondSecond = await insertPractice({
    sessionId: owner,
    flagCode: "fr",
    score: 83,
    createdAt: now.getTime() - 2_000,
  });
  await insertPractice({
    sessionId: other,
    flagCode: "it",
    score: 99,
    createdAt: now.getTime() - 1_000,
  });

  const before = {
    results: await database.listResultsForSession(owner),
    progress: await database.getGrowthProgress(owner),
    claims: await database.listGrowthClaims(owner),
    grants: await database.listAccessGrants(owner),
  };
  const first = await getPracticeAttemptTimeline(owner, { limit: 2 }, now);
  assert.equal(first.privacy, "private");
  assert.equal(first.pagination.total, 3);
  assert.equal(first.pagination.hasMore, true);
  assert.deepEqual(first.items.map((item) => item.id), [
    sameMillisecondSecond.id,
    sameMillisecondFirst.id,
  ]);
  assert.deepEqual(first.filters.countries, [
    { code: "fr", name: "France" },
    { code: "de", name: "Germany" },
  ]);
  assert.equal(first.items[0]?.drawingTimelineAvailable, true);
  assert.equal(first.items[0]?.referenceExact, true);
  assert.doesNotMatch(JSON.stringify(first), /session|drawing_png_base64|growth|grant|claim/i);

  const second = await getPracticeAttemptTimeline(owner, {
    limit: 2,
    cursor: first.pagination.nextCursor!,
  }, new Date(now.getTime() + 1_000));
  assert.deepEqual(second.items.map((item) => item.id), [oldest.id]);
  assert.equal(second.pagination.hasMore, false);

  const after = {
    results: await database.listResultsForSession(owner),
    progress: await database.getGrowthProgress(owner),
    claims: await database.listGrowthClaims(owner),
    grants: await database.listAccessGrants(owner),
  };
  assert.deepEqual(after, before);
});

test("Practice timeline binds cursor to owner, filter, page size and immutable snapshot", async () => {
  const owner = "practice-cursor-owner";
  const stranger = "practice-cursor-stranger";
  const now = new Date("2026-07-19T12:00:00.000Z");
  const database = getDatabase();
  await database.ensureSession(owner, now.getTime());
  await database.ensureSession(stranger, now.getTime());
  for (let index = 0; index < 3; index += 1) {
    await insertPractice({
      sessionId: owner,
      flagCode: "fr",
      score: 60 + index,
      createdAt: now.getTime() - 3_000 + index,
    });
  }
  const first = await getPracticeAttemptTimeline(owner, { country: "fr", limit: 1 }, now);
  const cursor = first.pagination.nextCursor!;
  await insertPractice({
    sessionId: owner,
    flagCode: "fr",
    score: 99,
    createdAt: now.getTime() + 1,
  });
  const second = await getPracticeAttemptTimeline(owner, {
    country: "fr",
    limit: 1,
    cursor,
  }, new Date(now.getTime() + 1_000));
  assert.equal(second.pagination.total, 3);
  assert.equal(second.items.length, 1);

  for (const request of [
    () => getPracticeAttemptTimeline(stranger, { country: "fr", limit: 1, cursor }, now),
    () => getPracticeAttemptTimeline(owner, { country: "de", limit: 1, cursor }, now),
    () => getPracticeAttemptTimeline(owner, { country: "fr", limit: 2, cursor }, now),
    () => getPracticeAttemptTimeline(owner, { country: "fr", limit: 1, cursor: `${cursor}x` }, now),
  ]) {
    await assert.rejects(
      request,
      (error: unknown) =>
        error instanceof PracticeAttemptServiceError &&
        error.code === "INVALID_PRACTICE_ATTEMPT_CURSOR",
    );
  }
});

test("Practice timeline filters one flag while keeping all filter options and legacy attempts", async () => {
  const owner = "practice-filter-owner";
  const now = new Date("2026-07-19T12:00:00.000Z");
  await getDatabase().ensureSession(owner, now.getTime());
  const legacy = await insertPractice({
    sessionId: owner,
    flagCode: "fr",
    score: 44,
    createdAt: now.getTime() - 2_000,
    legacy: true,
  });
  await insertPractice({
    sessionId: owner,
    flagCode: "de",
    score: 88,
    createdAt: now.getTime() - 1_000,
  });

  const filtered = await getPracticeAttemptTimeline(owner, { country: "fr" }, now);
  assert.deepEqual(filtered.items.map((item) => item.id), [legacy.id]);
  assert.equal(filtered.items[0]?.referenceExact, false);
  assert.equal(filtered.items[0]?.drawingTimelineAvailable, false);
  assert.deepEqual(filtered.filters.countries.map((item) => item.code).sort(), ["de", "fr"]);
  await assert.rejects(
    () => getPracticeAttemptTimeline(owner, { country: "zz" }, now),
    (error: unknown) =>
      error instanceof PracticeAttemptServiceError &&
      error.code === "INVALID_PRACTICE_ATTEMPT_FILTERS",
  );
});

test("Opening one owned Practice attempt restores the existing comparison and rejects outsiders", async () => {
  const owner = "practice-detail-owner";
  const stranger = "practice-detail-stranger";
  const now = new Date("2026-07-19T12:00:00.000Z");
  const database = getDatabase();
  await database.ensureSession(owner, now.getTime());
  await database.ensureSession(stranger, now.getTime());
  const result = await insertPractice({
    sessionId: owner,
    flagCode: "fr",
    score: 78,
    createdAt: now.getTime() - 1_000,
  });
  const beforeCount = (await database.listResultsForSession(owner)).length;
  const detail = await getPracticeAttemptPuzzle(owner, result.id, now);
  assert.equal(detail.completed, true);
  assert.equal(detail.puzzle.mode, "practice");
  assert.equal(detail.result?.id, result.id);
  assert.equal(detail.result?.score, 78);
  assert.match(detail.result?.drawingDataUrl ?? "", /^data:image\/png;base64,/);
  assert.deepEqual(detail.result?.drawingTimeline, sampleDrawingTimeline());
  assert.equal((await database.listResultsForSession(owner)).length, beforeCount);

  await assert.rejects(
    () => getPracticeAttemptPuzzle(stranger, result.id, now),
    (error: unknown) =>
      error instanceof GameServiceError &&
      error.code === "PRACTICE_ATTEMPT_NOT_FOUND",
  );
});
