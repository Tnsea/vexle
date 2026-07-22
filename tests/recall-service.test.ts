import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import { GROWTH_STARTER_PACK_KEY, growthPackKeys } from "@/lib/growth-rewards";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { findFlag } from "@/lib/flag-catalog";
import { findPack } from "@/lib/packs";
import { getDailyPuzzle, submitResult } from "@/server/game-service";
import {
  createRecallRun,
  getDailyRecallState,
  getRecallRun,
  RecallServiceError,
  selectRecallRoundTemplate,
  startRecallRound,
  submitRecallRound,
} from "@/server/recall-service";
import type { RecallRunResponse } from "@/types/api";
import type { RecallRoundInsert, RecallRunInsert } from "@/server/db";
import { solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

function recallRunFixture(
  sessionId: string,
  id: string,
  now: number,
): RecallRunInsert {
  return {
    id,
    session_id: sessionId,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_content_version: null,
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
}

function recallRoundFixture(runId: string): RecallRoundInsert {
  const flag = findFlag("fr");
  assert.ok(flag);
  const provenance = currentFlagModelProvenance(flag);
  return {
    run_id: runId,
    round_index: 1,
    flag_code: flag.code,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    difficulty: "Easy",
    flash_ms: 2_600,
    multiplier: 1,
    template_choices: ["vertical-3", "horizontal-3", "disc", "diamond", "cross", "quartered"],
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
}

async function completeRecallRun(
  sessionId: string,
  initial: RecallRunResponse,
  responseMs = 1_000,
) {
  let state = initial;
  for (let roundIndex = 1; roundIndex <= 3; roundIndex += 1) {
    const round = state.run.rounds[roundIndex - 1];
    assert.ok(round?.flashEndsAt);
    assert.ok(round.flashTarget);
    const target = round.flashTarget;
    const answerStartedAt = new Date(round.flashEndsAt);
    state = await selectRecallRoundTemplate(
      sessionId,
      state.run.id,
      roundIndex,
      target.templateId,
      answerStartedAt,
    );
    state = await submitRecallRound(
      sessionId,
      state.run.id,
      roundIndex,
      target.colorsByRegion,
      new Date(answerStartedAt.getTime() + responseMs),
    );
    if (roundIndex < 3) {
      state = await startRecallRound(
        sessionId,
        state.run.id,
        roundIndex + 1,
        new Date(answerStartedAt.getTime() + responseMs + 100),
      );
    }
  }
  return state;
}

test("Daily Recall stays locked until today's Daily Draw is complete", async () => {
  const sessionId = "0cce4273-2cf0-4f53-8cf4-e6cd5c68415e";
  const now = new Date("2026-07-17T12:00:00.000Z");
  await ensureSession(sessionId);
  const locked = await getDailyRecallState(sessionId, now);
  assert.equal(locked.dailyUnlocked, false);
  assert.equal(locked.dailyLockReason, "complete_daily_draw");
  assert.equal(locked.run, null);
  await assert.rejects(
    () => createRecallRun(sessionId, "daily", now),
    (error) =>
      error instanceof RecallServiceError &&
      error.status === 409 &&
      error.code === "DAILY_RECALL_LOCKED",
  );
});

test("Practice Recall uses server flash windows, restores, scores 450, and awards one valid-play step", async () => {
  const sessionId = "4cb7e689-a39b-4be4-8eea-caf3abbca75f";
  const now = new Date("2026-07-17T12:00:00.000Z");
  await ensureSession(sessionId);
  const created = await createRecallRun(sessionId, "practice", now);
  assert.equal(created.deduplicated, false);
  assert.equal(created.run.rulesVersion, "recall-v1");
  assert.equal(created.run.packContentVersion, null);
  assert.equal(created.run.rounds[0]?.status, "flashing");
  assert.equal(created.run.rounds[0]?.flashTarget?.flagCode.length, 2);
  assert.equal(created.run.rounds.every((round) => round.flagModelVersion === "flag-model-v5"), true);
  assert.equal(
    created.run.rounds.every((round) => /^sha256:[0-9a-f]{64}$/.test(round.canonicalAssetHash ?? "")),
    true,
  );
  assert.equal(
    created.run.rounds[0]?.flashTarget?.canonicalAssetHash,
    created.run.rounds[0]?.canonicalAssetHash,
  );
  const storedRounds = await getDatabase().listRecallRounds(created.run.id);
  assert.deepEqual(
    storedRounds.map((round) => [round.flag_model_version, round.canonical_asset_hash]),
    created.run.rounds.map((round) => [round.flagModelVersion, round.canonicalAssetHash]),
  );
  assert.equal(
    Date.parse(created.run.rounds[0]?.flashStartsAt ?? "") - now.getTime(),
    900,
  );
  assert.equal(
    Date.parse(created.run.rounds[0]?.flashEndsAt ?? "") -
      Date.parse(created.run.rounds[0]?.flashStartsAt ?? ""),
    2_600,
  );

  await assert.rejects(
    () =>
      selectRecallRoundTemplate(
        sessionId,
        created.run.id,
        1,
        created.run.rounds[0]?.flashTarget?.templateId ?? "horizontal-2",
        new Date(now.getTime() + 1_000),
      ),
    (error) => error instanceof RecallServiceError && error.code === "FLASH_STILL_ACTIVE",
  );

  const completed = await completeRecallRun(sessionId, created);
  assert.equal(completed.run.status, "completed");
  assert.equal(completed.run.totalPoints, 450);
  assert.equal(completed.run.rank, "Photographic Memory");
  assert.equal(completed.run.growthAward?.counted, true);
  assert.equal(completed.run.growthAward?.steps, 1);
  assert.deepEqual(completed.growth, completed.run.growthAward?.progress);
  if (completed.run.growthAward?.unlockTriggered) {
    assert.equal(completed.growth.growthStepsSinceUnlock, 0);
    assert.equal(completed.growth.nextAccessChancePercent, 8);
    assert.equal(completed.growth.stepsToGuarantee, 12);
  } else {
    assert.equal(completed.growth.growthStepsSinceUnlock, 1);
    assert.equal(completed.growth.nextAccessChancePercent, 12);
    assert.equal(completed.growth.stepsToGuarantee, 11);
  }
  assert.deepEqual(
    completed.run.rounds.map((round) => round.result?.points),
    [100, 150, 200],
  );
  assert.equal(
    completed.run.rounds.every(
      (round) => round.result?.canonicalAssetHash === round.canonicalAssetHash,
    ),
    true,
  );

  const restored = await getRecallRun(sessionId, created.run.id, new Date("2026-07-17T12:01:00.000Z"));
  assert.equal(restored.run.totalPoints, 450);
  assert.equal(restored.run.rounds[0]?.flashTarget, null);
  assert.equal(Boolean(restored.run.rounds[0]?.result?.country), true);
});

test("round submission is idempotent and malformed or out-of-order answers are rejected", async () => {
  const sessionId = "ed412365-8ba4-4f2c-972d-bb315a0ec1b8";
  const now = new Date("2026-07-17T13:00:00.000Z");
  await ensureSession(sessionId);
  const created = await createRecallRun(sessionId, "practice", now);
  const firstRound = created.run.rounds[0];
  assert.ok(firstRound?.flashTarget);
  assert.ok(firstRound.flashEndsAt);
  const flashEndsAt = new Date(firstRound.flashEndsAt);
  await assert.rejects(
    () => startRecallRound(sessionId, created.run.id, 2, flashEndsAt),
    (error) => error instanceof RecallServiceError && error.code === "ROUND_OUT_OF_ORDER",
  );
  await assert.rejects(
    () => selectRecallRoundTemplate(sessionId, created.run.id, 1, "diagonal", flashEndsAt),
    (error) => error instanceof RecallServiceError && error.code === "INVALID_RECALL_TEMPLATE",
  );
  await selectRecallRoundTemplate(
    sessionId,
    created.run.id,
    1,
    firstRound.flashTarget.templateId,
    flashEndsAt,
  );
  await assert.rejects(
    () =>
      submitRecallRound(
        sessionId,
        created.run.id,
        1,
        { "region-1": "#not-a-colour" },
        new Date(flashEndsAt.getTime() + 1_000),
      ),
    (error) => error instanceof RecallServiceError && error.code === "INVALID_RECALL_COLORS",
  );
  const first = await submitRecallRound(
    sessionId,
    created.run.id,
    1,
    firstRound.flashTarget.colorsByRegion,
    new Date(flashEndsAt.getTime() + 1_000),
  );
  const duplicate = await submitRecallRound(
    sessionId,
    created.run.id,
    1,
    firstRound.flashTarget.colorsByRegion,
    new Date(flashEndsAt.getTime() + 2_000),
  );
  assert.equal(first.deduplicated, false);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.run.rounds[0]?.result?.responseMs, 1_000);
});

test("Daily Recall is idempotent, earns two steps, and maintains an independent streak", async () => {
  const sessionId = "522fd2ec-f606-4204-8476-87eef79ec834";
  const now = new Date("2026-07-17T14:00:00.000Z");
  await ensureSession(sessionId);
  const daily = await getDailyPuzzle(sessionId, now);
  await submitResult(
    sessionId,
    {
      puzzleId: daily.puzzle.id,
      mode: "daily",
      drawingDataUrl: solidPngDataUrl(),
    },
    now,
  );
  const created = await createRecallRun(sessionId, "daily", now);
  const duplicateCreate = await createRecallRun(sessionId, "daily", now);
  assert.equal(duplicateCreate.deduplicated, true);
  assert.equal(duplicateCreate.run.id, created.run.id);
  const completed = await completeRecallRun(sessionId, created);
  assert.equal(completed.run.streak, 1);
  assert.equal(completed.run.growthAward?.steps, 2);
  assert.equal(completed.growth.totalGrowthSteps, 2);
  // A real server roll may unlock a Pack and reset only the since-unlock counter.
  assert.ok(
    completed.growth.growthStepsSinceUnlock === 0 ||
      completed.growth.growthStepsSinceUnlock === 2,
  );
  const restoredDaily = await getDailyRecallState(sessionId, new Date("2026-07-17T23:00:00.000Z"));
  assert.equal(restoredDaily.run?.status, "completed");
  assert.equal(restoredDaily.run?.growthAward?.steps, 2);
});

test("ultra-fast Recall is saved but does not count, and Practice growth stops at six daily steps", async () => {
  const sessionId = "7703588b-6810-491c-b21d-831c14f41786";
  const now = new Date("2026-07-17T15:00:00.000Z");
  await ensureSession(sessionId);
  const created = await createRecallRun(sessionId, "practice", now);
  const completed = await completeRecallRun(sessionId, created, 100);
  assert.equal(completed.run.status, "completed");
  assert.equal(completed.run.growthAward?.counted, false);
  assert.equal(completed.run.growthAward?.reason, "response_too_fast");
  assert.equal(completed.growth.growthStepsSinceUnlock, 0);

  const database = getDatabase();
  for (let index = 0; index < 7; index += 1) {
    await database.awardGrowthSteps({
      sessionId,
      sourceKey: `test-practice:${index}`,
      sourceType: "practice_draw",
      mode: "practice",
      dateKey: "2026-07-17",
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [...growthPackKeys],
      claimId: randomUUID(),
      starterGrantId: randomUUID(),
      starterPackKey: GROWTH_STARTER_PACK_KEY,
      now: now.getTime() + index,
    });
  }
  const progress = await database.getGrowthProgress(sessionId);
  assert.equal(progress?.practice_steps_today, 6);
  assert.equal(progress?.growth_steps_since_unlock, 6);
  const duplicate = await database.awardGrowthSteps({
    sessionId,
    sourceKey: "test-practice:0",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-17",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [...growthPackKeys],
    claimId: randomUUID(),
    starterGrantId: randomUUID(),
    starterPackKey: GROWTH_STARTER_PACK_KEY,
    now: now.getTime() + 10,
  });
  assert.equal(duplicate.reason, "counted");
  assert.equal(duplicate.awarded_steps, 1);
  assert.equal(duplicate.deduplicated, true);
});

test("active Recall fails closed for a missing or unknown saved model pair before flash mutation", async () => {
  const sessionId = "2fa8cb48-3b86-4cdc-b8d5-7114d5bf98dc";
  const now = new Date("2026-07-18T09:00:00.000Z");
  const database = getDatabase();
  await ensureSession(sessionId);

  for (const [suffix, pair] of [
    ["legacy", { flag_model_version: null, canonical_asset_hash: null }],
    ["unknown", {
      flag_model_version: "flag-model-v1",
      canonical_asset_hash: `sha256:${"0".repeat(64)}`,
    }],
  ] as const) {
    const runId = randomUUID();
    await database.insertRecallRun(
      recallRunFixture(sessionId, runId, now.getTime()),
      [{ ...recallRoundFixture(runId), ...pair }],
    );
    await assert.rejects(
      () => getRecallRun(sessionId, runId, now),
      (error) =>
        error instanceof RecallServiceError &&
        error.status === 409 &&
        error.code === "RUN_CONTENT_UNAVAILABLE",
      suffix,
    );
    await assert.rejects(
      () => startRecallRound(sessionId, runId, 1, now),
      (error) =>
        error instanceof RecallServiceError && error.code === "RUN_CONTENT_UNAVAILABLE",
      suffix,
    );
    const [stored] = await database.listRecallRounds(runId);
    assert.equal(stored?.flash_started_at, null, `${suffix} must not start flashing`);
  }
});

test("Pack Recall pins its content version and rejects an expired stored definition", async () => {
  const sessionId = "8fd44ab8-1b29-4480-95f5-8ec35fd925b8";
  const now = new Date("2026-07-18T10:00:00.000Z");
  const pack = findPack("open-world-symbols");
  assert.ok(pack);
  await ensureSession(sessionId);

  const created = await createRecallRun(
    sessionId,
    "pack",
    now,
    pack.key,
    randomUUID(),
  );
  assert.equal(created.run.packContentVersion, pack.contentVersion);
  const storedRun = await getDatabase().findRecallRun(sessionId, created.run.id);
  assert.equal(storedRun?.pack_content_version, pack.contentVersion);
  assert.equal(
    created.run.rounds.every((round) => round.flagModelVersion && round.canonicalAssetHash),
    true,
  );

  const expiredId = randomUUID();
  await getDatabase().insertRecallRun(
    {
      ...recallRunFixture(sessionId, expiredId, now.getTime()),
      mode: "pack",
      pack_key: pack.key,
      pack_content_version: "pack-content-v999",
    },
    [recallRoundFixture(expiredId)],
  );
  await assert.rejects(
    () => getRecallRun(sessionId, expiredId, now),
    (error) =>
      error instanceof RecallServiceError &&
      error.status === 409 &&
      error.code === "PACK_CONTENT_EXPIRED",
  );
});

test("completed legacy Recall preserves stored results and marks its reference revision unavailable", async () => {
  const sessionId = "019b36c5-a75e-49b8-aa7a-d766643495d8";
  const now = new Date("2026-07-18T11:00:00.000Z");
  const runId = randomUUID();
  const database = getDatabase();
  await ensureSession(sessionId);
  await database.insertRecallRun(
    {
      ...recallRunFixture(sessionId, runId, now.getTime()),
      status: "completed",
      current_round: 3,
      total_points: 63,
      rank: "Fading Memory",
      completed_at: now.getTime(),
    },
    [{
      ...recallRoundFixture(runId),
      flag_model_version: null,
      canonical_asset_hash: null,
      selected_template_id: "vertical-3",
      colors_by_region: {
        "region-1": "#002395",
        "region-2": "#ffffff",
        "region-3": "#ed2939",
      },
      accuracy: 47,
      memory_strength: 52,
      base_points: 63,
      final_points: 63,
      response_ms: 1_250,
      shape_correct: true,
      submitted_at: now.getTime(),
    }],
  );

  const restored = await getRecallRun(sessionId, runId, now);
  assert.equal(restored.run.totalPoints, 63);
  assert.equal(restored.run.growthAward, null);
  assert.equal(restored.run.rounds[0]?.result?.accuracy, 47);
  assert.equal(restored.run.rounds[0]?.result?.points, 63);
  assert.equal(restored.run.rounds[0]?.result?.flagModelVersion, null);
  assert.equal(restored.run.rounds[0]?.result?.canonicalAssetHash, null);
  assert.equal(restored.run.rounds[0]?.flagModelVersion, null);
});
