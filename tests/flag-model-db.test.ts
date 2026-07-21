import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import {
  getDatabase,
  resetDatabaseForTests,
  type BuildRunInsert,
  type RecallRoundInsert,
  type RecallRunInsert,
  type ResultInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

const MODEL_VERSION = "flag-model-v1";
const ASSET_HASH = `sha256:${"a".repeat(64)}`;

afterEach(() => {
  resetDatabaseForTests();
});

function resultFixture(
  sessionId: string,
  puzzleId: string,
  createdAt: number,
): ResultInsert {
  return {
    session_id: sessionId,
    puzzle_id: puzzleId,
    date_key: null,
    mode: "practice",
    flag_code: "ie",
    score: 90,
    algorithm_version: "spatial-colour-v4",
    score_breakdown: null,
    drawing_png_base64: "",
    created_at: createdAt,
  };
}

test("memory results normalize legacy provenance to null and preserve an explicit pair", async () => {
  const database = getDatabase();
  const sessionId = "flag-model-result-session";
  const now = Date.now();
  await database.ensureSession(sessionId, now);

  const legacy = await database.insertResult(
    resultFixture(sessionId, "practice:legacy:ie", now),
  );
  assert.equal(legacy.flag_model_version, null);
  assert.equal(legacy.canonical_asset_hash, null);
  assert.equal(legacy.pack_content_version, null);

  const versioned = await database.insertResult({
    ...resultFixture(sessionId, "practice:versioned:ie", now + 1),
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    pack_content_version: "pack-content-v2",
  });
  assert.equal(versioned.flag_model_version, MODEL_VERSION);
  assert.equal(versioned.canonical_asset_hash, ASSET_HASH);
  assert.equal(versioned.pack_content_version, "pack-content-v2");

  const restored = await database.findResultById(versioned.id);
  assert.equal(restored?.flag_model_version, MODEL_VERSION);
  assert.equal(restored?.canonical_asset_hash, ASSET_HASH);
  assert.equal(restored?.pack_content_version, "pack-content-v2");
});

test("memory Recall and Build inserts retain provenance while defaulting omitted fields", async () => {
  const database = getDatabase();
  const sessionId = "flag-model-run-session";
  const now = Date.now();
  await database.ensureSession(sessionId, now);

  const recallRun: RecallRunInsert = {
    id: "11111111-1111-4111-8111-111111111111",
    session_id: sessionId,
    date_key: null,
    mode: "practice",
    pack_key: null,
    rules_version: "recall-v1",
    status: "active",
    current_round: 1,
    total_points: 0,
    rank: null,
    streak: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: now,
    updated_at: now,
    completed_at: null,
  };
  const recallRound: RecallRoundInsert = {
    run_id: recallRun.id,
    round_index: 1,
    flag_code: "in",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    difficulty: "Medium",
    flash_ms: 2_000,
    multiplier: 1.5,
    template_choices: [
      "horizontal-3",
      "vertical-3",
      "disc",
      "diamond",
      "cross",
      "quartered",
    ],
    flash_started_at: null,
    flash_starts_at: null,
    flash_ends_at: null,
    selected_template_id: null,
    colors_by_region: null,
    accuracy: null,
    memory_strength: null,
    base_points: null,
    final_points: null,
    response_ms: null,
    shape_correct: null,
    submitted_at: null,
  };
  const savedRecall = await database.insertRecallRun(recallRun, [recallRound]);
  assert.equal(savedRecall.pack_content_version, null);
  const [savedRound] = await database.listRecallRounds(recallRun.id);
  assert.equal(savedRound?.flag_model_version, MODEL_VERSION);
  assert.equal(savedRound?.canonical_asset_hash, ASSET_HASH);

  const buildRun: BuildRunInsert = {
    id: "22222222-2222-4222-8222-222222222222",
    session_id: sessionId,
    puzzle_id: "pack:open-flag-foundations:in",
    date_key: null,
    mode: "pack",
    pack_key: "open-flag-foundations",
    flag_code: "in",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    pack_content_version: "pack-content-v2",
    rules_version: "classic-build-v1",
    status: "active",
    attempts_used: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: now,
    updated_at: now,
    completed_at: null,
  };
  const savedBuild = await database.insertBuildRun(buildRun);
  assert.equal(savedBuild.flag_model_version, MODEL_VERSION);
  assert.equal(savedBuild.canonical_asset_hash, ASSET_HASH);
  assert.equal(savedBuild.pack_content_version, "pack-content-v2");

  const legacyBuild = await database.insertBuildRun({
    ...buildRun,
    id: "33333333-3333-4333-8333-333333333333",
    puzzle_id: "practice:legacy:in",
    mode: "practice",
    pack_key: null,
    flag_model_version: undefined,
    canonical_asset_hash: undefined,
    pack_content_version: undefined,
  });
  assert.equal(legacyBuild.flag_model_version, null);
  assert.equal(legacyBuild.canonical_asset_hash, null);
  assert.equal(legacyBuild.pack_content_version, null);
});

test("recordPackScore accepts optional model provenance without changing deduplication", async () => {
  const database = getDatabase();
  const sessionId = "flag-model-pack-event-session";
  const now = Date.now();
  await database.ensureSession(sessionId, now);
  const input = {
    sessionId,
    packKey: "open-flag-foundations",
    flagCode: "ie",
    score: 95,
    activity: "draw" as const,
    sourceKey: "result:flag-model-pack-event",
    stickerThreshold: 80,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    flagModelVersion: MODEL_VERSION,
    canonicalAssetHash: ASSET_HASH,
    now,
  };

  const first = await database.recordPackScore(input);
  const repeated = await database.recordPackScore(input);
  assert.equal(first.deduplicated, false);
  assert.equal(repeated.deduplicated, true);
  assert.equal(repeated.progress.latest_source_key, input.sourceKey);
});

test("archive unlocks persist an optional model provenance pair", async () => {
  const database = getDatabase();
  const sessionId = "flag-model-archive-session";
  const now = Date.now();
  await database.ensureSession(sessionId, now);

  for (let play = 1; play <= 5; play += 1) {
    await database.awardGrowthSteps({
      sessionId,
      sourceKey: `practice-play:${play}`,
      sourceType: "practice_draw",
      mode: "practice",
      dateKey: "2026-07-18",
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [],
      claimId: `claim-${play}`,
      starterGrantId: `starter-${play}`,
      starterPackKey: "world-symbols",
      now: now + play,
    });
  }

  const record = await database.unlockArchiveDaily({
    sessionId,
    dateKey: "2026-07-17",
    flagCode: "ie",
    requestId: "44444444-4444-4444-8444-444444444444",
    flagModelVersion: MODEL_VERSION,
    canonicalAssetHash: ASSET_HASH,
    now: now + 10,
  });
  assert.equal(record.unlock.flag_model_version, MODEL_VERSION);
  assert.equal(record.unlock.canonical_asset_hash, ASSET_HASH);

  const restored = await database.findArchiveUnlock(sessionId, "2026-07-17");
  assert.equal(restored?.flag_model_version, MODEL_VERSION);
  assert.equal(restored?.canonical_asset_hash, ASSET_HASH);
});
