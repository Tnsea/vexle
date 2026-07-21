import assert from "node:assert/strict";
import test, { after } from "node:test";

import {
  GROWTH_STARTER_PACK_KEY,
  growthPackKeys,
} from "@/lib/growth-rewards";
import { ensureSession, resetDatabaseForTests } from "@/server/db";
import {
  claimGrowthReward,
  getGrowthAwardForSource,
  getGrowthState,
  processGrowthPlay,
} from "@/server/growth-service";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

test("valid play uses the saved probability once and duplicate processing is idempotent", async () => {
  const sessionId = "8ccf118e-376f-4c31-b423-0383dce9730b";
  const now = new Date("2026-07-17T10:00:00.000Z");
  await ensureSession(sessionId);
  const first = await processGrowthPlay(sessionId, {
    sourceKey: "draw-result:100",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-17",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 9_999,
    candidateKeys: [...growthPackKeys],
  }, now);
  assert.equal(first.counted, true);
  assert.equal(first.steps, 1);
  assert.equal(first.chancePercent, 8);
  assert.equal(first.rollPercent, 99.99);
  assert.equal(first.unlockTriggered, false);
  assert.equal(first.progress.growthStepsSinceUnlock, 1);
  assert.equal(first.progress.nextAccessChancePercent, 12);

  const duplicate = await processGrowthPlay(sessionId, {
    sourceKey: "draw-result:100",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-17",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [...growthPackKeys],
  }, new Date(now.getTime() + 1_000));
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.steps, 1);
  assert.equal(duplicate.unlockTriggered, false);
  assert.equal(duplicate.progress.growthStepsSinceUnlock, 1);
  assert.deepEqual(await getGrowthAwardForSource(sessionId, "draw-result:100", now), duplicate);
});

test("a lucky server roll creates saved candidates and claiming writes a permanent access grant", async () => {
  const sessionId = "8278fc01-a926-4308-bac7-aaedbb607d5e";
  const now = new Date("2026-07-17T11:00:00.000Z");
  await ensureSession(sessionId);
  const award = await processGrowthPlay(sessionId, {
    sourceKey: "recall-run:lucky",
    sourceType: "practice_recall",
    mode: "practice",
    dateKey: "2026-07-17",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [
      "growth-nordic-crosses",
      "growth-circle-focus",
      "growth-tricolour-studio",
      "growth-bands-borders",
    ],
  }, now);
  assert.equal(award.unlockTriggered, true);
  assert.equal(award.triggerReason, "chance");
  assert.equal(award.progress.growthStepsSinceUnlock, 0);
  assert.deepEqual(
    award.claim?.candidates.map((pack) => pack.key),
    ["growth-nordic-crosses", "growth-circle-focus", "growth-tricolour-studio"],
  );
  const claimId = award.claim?.id ?? "";
  const claimed = await claimGrowthReward(
    sessionId,
    claimId,
    "growth-circle-focus",
    new Date(now.getTime() + 1_000),
  );
  assert.equal(claimed.grant.pack.title, "Circle Focus");
  assert.equal(claimed.grant.source, "play_unlock");
  assert.equal(claimed.pendingClaims.length, 0);
  assert.equal(claimed.accessGrants.some((grant) => grant.pack.key === "growth-circle-focus"), true);
  const duplicate = await claimGrowthReward(
    sessionId,
    claimId,
    "growth-circle-focus",
    new Date(now.getTime() + 2_000),
  );
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.grant.id, claimed.grant.id);
});

test("six cumulative steps grant the starter Pack without resetting guarantee progress and five plays grant an Archive Key", async () => {
  const sessionId = "b0391822-029b-4bab-974f-00479e5dfe49";
  const now = new Date("2026-07-17T12:00:00.000Z");
  await ensureSession(sessionId);
  let latest = null as Awaited<ReturnType<typeof processGrowthPlay>> | null;
  for (let index = 0; index < 6; index += 1) {
    latest = await processGrowthPlay(sessionId, {
      sourceKey: `practice-build:${index}`,
      sourceType: "practice_build",
      mode: "practice",
      dateKey: "2026-07-17",
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [...growthPackKeys],
    }, new Date(now.getTime() + index * 1_000));
  }
  assert.ok(latest);
  assert.equal(latest.starterGrant?.key, GROWTH_STARTER_PACK_KEY);
  assert.equal(latest.progress.starterPackGranted, true);
  assert.equal(latest.progress.growthStepsSinceUnlock, 6);
  assert.equal(latest.progress.archiveKeys, 1);
  assert.equal(latest.progress.archivePlayRemainder, 1);
  const state = await getGrowthState(sessionId, new Date(now.getTime() + 7_000));
  assert.equal(state.accessGrants.some((grant) => grant.pack.key === GROWTH_STARTER_PACK_KEY), true);
});

test("the twelfth accumulated step guarantees a saved Pack choice", async () => {
  const sessionId = "043cc2fc-927c-42a5-9cd7-c1c6e88a8e3f";
  const now = new Date("2026-07-17T13:00:00.000Z");
  await ensureSession(sessionId);
  let latest = null as Awaited<ReturnType<typeof processGrowthPlay>> | null;
  for (let index = 0; index < 6; index += 1) {
    latest = await processGrowthPlay(sessionId, {
      sourceKey: `daily-mode:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: `2026-07-${String(17 + index).padStart(2, "0")}`,
      requestedSteps: 2,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [...growthPackKeys],
    }, new Date(now.getTime() + index * 86_400_000));
  }
  assert.ok(latest);
  assert.equal(latest.unlockTriggered, true);
  assert.equal(latest.triggerReason, "guarantee");
  assert.equal(latest.chancePercent, 100);
  assert.equal(latest.rollPercent, null);
  assert.equal(latest.progress.growthStepsSinceUnlock, 0);
  assert.equal(latest.claim?.candidates.length, 3);
});
