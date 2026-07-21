import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { dailyFlagEntry } from "@/lib/flag-catalog";
import {
  currentFlagModelProvenance,
  type CanonicalAssetHash,
  type FlagModelVersion,
} from "@/lib/flag-model";
import {
  DatabaseValidationError,
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type ResultInsert,
  type ResultRow,
} from "@/server/db";
import {
  GameServiceError,
  getDailyPuzzle,
  submitResult,
  toStoredResult,
} from "@/server/game-service";
import {
  belongsToPublishedDailyRanking,
  getDailyRanking,
  RankingServiceError,
  updateDailyRankingProfile,
} from "@/server/ranking-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import { solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

const MODEL_VERSION = "flag-model-v1" as FlagModelVersion;
const ASSET_HASH = `sha256:${"a".repeat(64)}` as CanonicalAssetHash;
const OTHER_HASH = `sha256:${"0".repeat(64)}` as CanonicalAssetHash;

afterEach(() => {
  resetDatabaseForTests();
});

function resultFixture(sessionId: string, puzzleId = "practice:ie"): ResultInsert {
  return {
    session_id: sessionId,
    puzzle_id: puzzleId,
    date_key: null,
    mode: "practice",
    flag_code: "ie",
    score: 80,
    grade_label: "B",
    grade_config_version: "grade-table-v1",
    algorithm_version: SCORE_ALGORITHM_VERSION,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "",
    created_at: Date.parse("2026-07-20T12:00:00.000Z"),
  };
}

test("Memory DB rejects partial or malformed provenance and Pack versions", async () => {
  const database = getDatabase();
  const sessionId = "provenance-validation-session";
  await ensureSession(sessionId);

  await assert.rejects(
    database.insertResult({
      ...resultFixture(sessionId, "practice:partial-version"),
      flag_model_version: MODEL_VERSION,
    }),
    (error) =>
      error instanceof DatabaseValidationError && /supplied together/i.test(error.message),
  );
  await assert.rejects(
    database.insertResult({
      ...resultFixture(sessionId, "practice:partial-hash"),
      canonical_asset_hash: ASSET_HASH,
    }),
    (error) => error instanceof DatabaseValidationError,
  );
  await assert.rejects(
    database.insertResult({
      ...resultFixture(sessionId, "practice:bad-version"),
      flag_model_version: "flag-model-v0",
      canonical_asset_hash: ASSET_HASH,
    }),
    (error) => error instanceof DatabaseValidationError && /model version/i.test(error.message),
  );
  await assert.rejects(
    database.insertResult({
      ...resultFixture(sessionId, "practice:bad-hash"),
      flag_model_version: MODEL_VERSION,
      canonical_asset_hash: "sha256:ABC",
    }),
    (error) => error instanceof DatabaseValidationError && /asset hash/i.test(error.message),
  );
  await assert.rejects(
    database.insertResult({
      ...resultFixture(sessionId, "practice:bad-pack"),
      flag_model_version: MODEL_VERSION,
      canonical_asset_hash: ASSET_HASH,
      pack_content_version: "pack-content-v0",
    }),
    (error) => error instanceof DatabaseValidationError && /Pack content version/i.test(error.message),
  );

  await assert.rejects(
    database.listDailyPool("2026-07-20", SCORE_ALGORITHM_VERSION, MODEL_VERSION),
    (error) => error instanceof DatabaseValidationError,
  );
  await assert.rejects(
    database.listDailyPool("2026-07-20", SCORE_ALGORITHM_VERSION, null, undefined),
    (error) => error instanceof DatabaseValidationError,
  );

  await assert.rejects(
    database.recordPackScore({
      sessionId,
      packKey: "flag-foundations",
      flagCode: "ie",
      score: 90,
      activity: "draw",
      sourceKey: "invalid-pack-event",
      stickerThreshold: 85,
      packFlagCount: 10,
      contentVersion: "pack-content-v0",
      flagModelVersion: MODEL_VERSION,
      canonicalAssetHash: ASSET_HASH,
      now: Date.now(),
    }),
    (error) => error instanceof DatabaseValidationError,
  );
});

test("stored result conversion preserves legacy nulls but fails closed on corrupt provenance", () => {
  const base: ResultRow = {
    id: 1,
    session_id: "stored-boundary-session",
    puzzle_id: "practice:ie",
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: "ie",
    score: 80,
    grade_label: "B",
    grade_config_version: "grade-table-v1",
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: null,
    canonical_asset_hash: null,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "",
    gallery_hidden_at: null,
    created_at: Date.parse("2026-07-20T12:00:00.000Z"),
  };

  assert.equal(toStoredResult(base).flagModelVersion, null);
  assert.throws(
    () => toStoredResult({ ...base, flag_model_version: MODEL_VERSION }),
    (error) =>
      error instanceof GameServiceError && error.code === "INVALID_STORED_PROVENANCE",
  );
  assert.throws(
    () => toStoredResult({ ...base, pack_content_version: "pack-content-v0" }),
    (error) =>
      error instanceof GameServiceError && error.code === "INVALID_STORED_PROVENANCE",
  );
});

test("Daily submit rejects stale or partial models and insights use the exact model cohort", async () => {
  const now = new Date("2026-07-20T12:00:00.000Z");
  const sessionId = "daily-current-model-session";
  const exactPeer = "daily-exact-peer-session";
  const stalePeer = "daily-stale-peer-session";
  const legacyPeer = "daily-legacy-peer-session";
  const algorithmPeer = "daily-algorithm-peer-session";
  for (const id of [sessionId, exactPeer, stalePeer, legacyPeer, algorithmPeer]) {
    await ensureSession(id);
  }

  const response = await getDailyPuzzle(sessionId, now);
  const { puzzle } = response;
  await assert.rejects(
    submitResult(sessionId, {
      puzzleId: puzzle.id,
      mode: "daily",
      drawingDataUrl: solidPngDataUrl(),
      flagModelVersion: puzzle.flagModelVersion,
      canonicalAssetHash: OTHER_HASH,
    }, now),
    (error) =>
      error instanceof GameServiceError &&
      error.status === 409 &&
      error.code === "PUZZLE_CONTENT_EXPIRED",
  );
  await assert.rejects(
    submitResult(sessionId, {
      puzzleId: puzzle.id,
      mode: "daily",
      drawingDataUrl: solidPngDataUrl(),
      flagModelVersion: puzzle.flagModelVersion,
    }, now),
    (error) =>
      error instanceof GameServiceError && error.code === "PUZZLE_CONTENT_EXPIRED",
  );
  await assert.rejects(
    submitResult(sessionId, {
      puzzleId: puzzle.id,
      mode: "daily",
      drawingDataUrl: solidPngDataUrl(),
      packContentVersion: "pack-content-v0",
    } as Parameters<typeof submitResult>[1], now),
    (error) =>
      error instanceof GameServiceError && error.code === "INVALID_PACK_CONTENT_VERSION",
  );

  const database = getDatabase();
  const base: Omit<ResultInsert, "session_id" | "score" | "algorithm_version"> = {
    puzzle_id: puzzle.id,
    date_key: puzzle.dateKey ?? "2026-07-20",
    mode: "daily",
    flag_code: puzzle.flagCode,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "",
    created_at: now.getTime() - 1_000,
  };
  await database.insertResult({
    ...base,
    session_id: exactPeer,
    score: 0,
    algorithm_version: puzzle.algorithmVersion,
    flag_model_version: puzzle.flagModelVersion,
    canonical_asset_hash: puzzle.canonicalAssetHash,
  });
  await database.insertResult({
    ...base,
    session_id: stalePeer,
    score: 100,
    algorithm_version: puzzle.algorithmVersion,
    flag_model_version: puzzle.flagModelVersion,
    canonical_asset_hash: OTHER_HASH,
  });
  await database.insertResult({
    ...base,
    session_id: legacyPeer,
    score: 100,
    algorithm_version: puzzle.algorithmVersion,
  });
  await database.insertResult({
    ...base,
    session_id: algorithmPeer,
    score: 100,
    algorithm_version: "spatial-colour-v3",
    flag_model_version: puzzle.flagModelVersion,
    canonical_asset_hash: puzzle.canonicalAssetHash,
  });

  const exactPool = await database.listDailyPool(
    puzzle.dateKey ?? "2026-07-20",
    puzzle.algorithmVersion,
    puzzle.flagModelVersion,
    puzzle.canonicalAssetHash,
  );
  assert.deepEqual(exactPool.map((row) => row.score), [0]);
  assert.equal((await database.listDailyPool(
    puzzle.dateKey ?? "2026-07-20",
    puzzle.algorithmVersion,
    null,
    null,
  )).length, 1);
  assert.equal((await database.listDailyPool(
    puzzle.dateKey ?? "2026-07-20",
    puzzle.algorithmVersion,
  )).length, 3);

  const submitted = await submitResult(sessionId, {
    puzzleId: puzzle.id,
    mode: "daily",
    drawingDataUrl: solidPngDataUrl(),
    flagModelVersion: puzzle.flagModelVersion,
    canonicalAssetHash: puzzle.canonicalAssetHash,
  }, now);
  assert.equal(submitted.dailyInsights?.comparisonCount, 1);
  assert.equal(submitted.dailyInsights?.percentile, 100);
  assert.equal(submitted.result.flagModelVersion, puzzle.flagModelVersion);
  assert.equal(submitted.result.canonicalAssetHash, puzzle.canonicalAssetHash);
});

async function insertDaily(
  sessionId: string,
  dateKey: string,
  score: number,
  model: "current" | "legacy" | "stale" = "current",
  createdAt = Date.parse(`${dateKey}T12:00:00.000Z`),
) {
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag.code);
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: `daily:${dateKey}:${flag.code}`,
    date_key: dateKey,
    mode: "daily",
    flag_code: flag.code,
    score,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    ...(model === "legacy"
      ? {}
      : {
          flag_model_version: provenance.flagModelVersion,
          canonical_asset_hash:
            model === "stale" ? OTHER_HASH : provenance.canonicalAssetHash,
        }),
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "",
    created_at: createdAt,
  });
}

test("Daily ranking requires today's published model pair and keeps streak provenance fail-closed", async () => {
  const now = new Date("2026-07-20T18:00:00.000Z");
  const todayFlag = dailyFlagEntry("2026-07-20");
  const todayProvenance = currentFlagModelProvenance(todayFlag.code);
  assert.equal(
    belongsToPublishedDailyRanking({
      date_key: "2026-07-20",
      flag_code: todayFlag.code === "ie" ? "fr" : "ie",
      flag_model_version: todayProvenance.flagModelVersion,
      canonical_asset_hash: todayProvenance.canonicalAssetHash,
    }),
    false,
  );
  const goodSession = "ranking-model-good-session";
  const boundarySession = "ranking-model-boundary-session";
  const postCutoffLegacySession = "ranking-model-post-cutoff-legacy-session";
  const crossUtcSession = "ranking-model-cross-utc-session";
  for (const id of [goodSession, boundarySession, postCutoffLegacySession, crossUtcSession]) {
    await ensureSession(id);
  }

  await insertDaily(goodSession, "2026-07-20", 80);
  await insertDaily(goodSession, "2026-07-19", 70);
  await insertDaily(goodSession, "2026-07-18", 60, "legacy");

  await insertDaily(boundarySession, "2026-07-20", 50);
  await insertDaily(boundarySession, "2026-07-19", 100, "legacy");
  await insertDaily(boundarySession, "2026-07-18", 90, "legacy");
  await insertDaily(boundarySession, "2026-07-17", 100, "stale");

  await insertDaily(postCutoffLegacySession, "2026-07-20", 100, "legacy");
  await insertDaily(
    crossUtcSession,
    "2026-07-20",
    100,
    "current",
    Date.parse("2026-07-21T00:00:00.000Z"),
  );
  await assert.rejects(
    updateDailyRankingProfile(
      postCutoffLegacySession,
      { displayName: "Legacy Today", visible: true },
      now,
    ),
    (error) => error instanceof RankingServiceError && error.code === "DAILY_REQUIRED",
  );
  await assert.rejects(
    updateDailyRankingProfile(
      crossUtcSession,
      { displayName: "Cross UTC", visible: true },
      now,
    ),
    (error) => error instanceof RankingServiceError && error.code === "DAILY_REQUIRED",
  );

  await updateDailyRankingProfile(
    goodSession,
    { displayName: "Model Keeper", visible: true },
    now,
  );
  await updateDailyRankingProfile(
    boundarySession,
    { displayName: "Boundary Player", visible: true },
    now,
  );

  const ranking = await getDailyRanking(goodSession, now);
  assert.equal(ranking.locked, false);
  assert.equal(ranking.participantCount, 2);
  assert.deepEqual(
    ranking.entries.map((entry) => ({
      name: entry.displayName,
      points: entry.points,
      days: entry.completedDays,
      streak: entry.streak,
    })),
    [
      { name: "Model Keeper", points: 80, days: 1, streak: 3 },
      { name: "Boundary Player", points: 50, days: 1, streak: 1 },
    ],
  );
});
