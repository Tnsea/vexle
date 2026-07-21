import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import {
  DAILY_BOUNTY_RULES_VERSION,
  publishDailyBountyBoard,
  type DailyBountyBoard,
  type DailyBountyTarget,
} from "@/lib/bounties";
import { findFlag } from "@/lib/flag-catalog";
import { GROWTH_STARTER_PACK_KEY } from "@/lib/growth-rewards";
import { packCatalog } from "@/lib/packs";
import {
  BountyServiceError,
  bountyPuzzleId,
  bountyResultState,
  claimTodayBounty,
  getTodayBounty,
  resolveBountyPuzzle,
} from "@/server/bounty-service";
import {
  CollectionServiceError,
  getGallery,
  getPrivateDrawing,
} from "@/server/collection-service";
import {
  BountyDatabaseError,
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type ResultRow,
} from "@/server/db";
import {
  GameServiceError,
  getDailyPuzzle,
  getStats,
  getStatsPage,
  submitResult,
} from "@/server/game-service";
import {
  claimGrowthReward,
  getGrowthState,
  processGrowthPlay,
} from "@/server/growth-service";
import { resolvePackAccess } from "@/server/pack-service";
import { createResultShare, ShareServiceError } from "@/server/share-service";
import type { BountyClaimRequest } from "@/types/api";
import { flagPatternPngDataUrl, solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

const NOW = new Date("2026-07-18T12:00:00.000Z");
const DATE_KEY = "2026-07-18";

afterEach(() => {
  resetDatabaseForTests();
});

function atOffset(milliseconds: number) {
  return new Date(NOW.getTime() + milliseconds);
}

async function completeCurrentDaily(sessionId: string, now = NOW) {
  await ensureSession(sessionId);
  const daily = await getDailyPuzzle(sessionId, now);
  const submitted = await submitResult(sessionId, {
    puzzleId: daily.puzzle.id,
    mode: "daily",
    drawingDataUrl: solidPngDataUrl(),
    flagModelVersion: daily.puzzle.flagModelVersion,
    canonicalAssetHash: daily.puzzle.canonicalAssetHash,
  }, now);
  assert.equal(submitted.result.mode, "daily");
  assert.equal(submitted.growthAward?.counted, false);
  return submitted.result;
}

async function insertExactBountyResult(
  sessionId: string,
  board: DailyBountyBoard,
  target: DailyBountyTarget,
  score: number,
  createdAt: Date,
) {
  const resultKey = randomUUID();
  const row = await getDatabase().insertBountyResult({
    sessionId,
    resultKey,
    dateKey: board.dateKey,
    targetKey: target.targetKey,
    now: createdAt.getTime(),
    result: {
      session_id: sessionId,
      puzzle_id: bountyPuzzleId(board, target),
      date_key: board.dateKey,
      mode: "bounty",
      pack_key: null,
      pack_position: null,
      flag_code: target.flagCode,
      score,
      algorithm_version: target.algorithmVersion,
      flag_model_version: target.flagModelVersion,
      canonical_asset_hash: target.canonicalAssetHash,
      pack_content_version: null,
      score_breakdown: null,
      drawing_timeline: null,
      drawing_png_base64: solidPngDataUrl().split(",")[1] ?? "",
      created_at: createdAt.getTime(),
    },
  });
  assert.equal(row.bounty_result_key, resultKey);
  return { row, resultKey };
}

function targetClaim(
  target: DailyBountyTarget,
  resultId: string,
  requestId = randomUUID(),
): Extract<BountyClaimRequest, { action: "claim_target" }> {
  return {
    action: "claim_target",
    requestId,
    targetKey: target.targetKey,
    resultId,
  };
}

async function completeBountyClaims(sessionId: string, now = NOW) {
  await completeCurrentDaily(sessionId, now);
  const board = publishDailyBountyBoard(DATE_KEY);
  await getTodayBounty(sessionId, now);
  const responses = [];
  for (const [index, target] of board.targets.entries()) {
    const result = await insertExactBountyResult(
      sessionId,
      board,
      target,
      65 + index,
      new Date(now.getTime() + 1_000 + index),
    );
    responses.push(await claimTodayBounty(
      sessionId,
      board.dateKey,
      targetClaim(target, result.resultKey),
      new Date(now.getTime() + 2_000 + index),
    ));
  }
  return { board, responses };
}

test("current Daily Draw is the prerequisite and every owner sees the same frozen board", async () => {
  const eligibleSession = randomUUID();
  const lockedSession = randomUUID();
  await Promise.all([ensureSession(eligibleSession), ensureSession(lockedSession)]);

  const first = await getTodayBounty(eligibleSession, NOW);
  const second = await getTodayBounty(lockedSession, NOW);
  assert.equal(first.board.dailyPrerequisite, "required");
  assert.equal(second.board.dailyPrerequisite, "required");
  assert.deepEqual(
    first.board.targets.map(({ targetKey, flagCode, puzzle }) => ({
      targetKey,
      flagCode,
      puzzleId: puzzle.id,
      modelVersion: puzzle.flagModelVersion,
      modelHash: puzzle.canonicalAssetHash,
    })),
    second.board.targets.map(({ targetKey, flagCode, puzzle }) => ({
      targetKey,
      flagCode,
      puzzleId: puzzle.id,
      modelVersion: puzzle.flagModelVersion,
      modelHash: puzzle.canonicalAssetHash,
    })),
  );

  const board = publishDailyBountyBoard(DATE_KEY);
  const target = board.targets[0];
  const flag = findFlag(target.flagCode);
  assert.ok(flag);
  await assert.rejects(
    () => submitResult(eligibleSession, {
      puzzleId: bountyPuzzleId(board, target),
      mode: "bounty",
      drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
      flagModelVersion: target.flagModelVersion,
      canonicalAssetHash: target.canonicalAssetHash,
      bounty: {
        dateKey: board.dateKey,
        targetKey: target.targetKey,
        rulesVersion: DAILY_BOUNTY_RULES_VERSION,
      },
    }, NOW),
    (error) => error instanceof GameServiceError && error.code === "DAILY_DRAW_REQUIRED",
  );
  await assert.rejects(
    () => resolveBountyPuzzle(eligibleSession, {
      puzzleId: bountyPuzzleId(board, target),
      dateKey: board.dateKey,
      targetKey: target.targetKey,
      rulesVersion: board.rulesVersion,
    }, NOW),
    (error) => error instanceof BountyServiceError && error.code === "DAILY_DRAW_REQUIRED",
  );

  const daily = await completeCurrentDaily(eligibleSession);
  const submitted = await submitResult(eligibleSession, {
    puzzleId: bountyPuzzleId(board, target),
    mode: "bounty",
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    flagModelVersion: target.flagModelVersion,
    canonicalAssetHash: target.canonicalAssetHash,
    bounty: {
      dateKey: board.dateKey,
      targetKey: target.targetKey,
      rulesVersion: board.rulesVersion,
    },
  }, atOffset(1_000));
  assert.equal(submitted.result.mode, "bounty");
  assert.equal(submitted.result.score, 100);
  assert.equal(submitted.result.id, 0, "private Bounty numeric ids must not be projected");
  assert.equal(submitted.bounty?.claimable, true);
  assert.equal(submitted.bounty?.threshold, 65);
  assert.equal(submitted.growthAward, null, "the result itself has zero base Growth");
  assert.deepEqual(submitted.stats, await getStats(eligibleSession, atOffset(1_000)));
  assert.equal(submitted.stats.playedDaily, 1);
  assert.equal(daily.mode, "daily");

  const [eligible, stillLocked] = await Promise.all([
    getTodayBounty(eligibleSession, atOffset(1_001)),
    getTodayBounty(lockedSession, atOffset(1_001)),
  ]);
  assert.equal(eligible.board.dailyPrerequisite, "complete");
  assert.equal(eligible.board.targets[0]?.bestScore, 100);
  assert.equal(stillLocked.board.dailyPrerequisite, "required");
  assert.equal(stillLocked.board.targets.every((item) => item.bestScore === null), true);
});

test("64/65 boundary, independent claims, +1/+1/+3, one roll each, and idempotency are enforced", async () => {
  const sessionId = randomUUID();
  await completeCurrentDaily(sessionId);
  const board = publishDailyBountyBoard(DATE_KEY);
  await getTodayBounty(sessionId, NOW);
  const beforeGrowth = await getGrowthState(sessionId, NOW);

  const low = await insertExactBountyResult(sessionId, board, board.targets[0], 64, atOffset(10));
  assert.deepEqual(bountyResultState(low.row, board), {
    dateKey: board.dateKey,
    targetKey: board.targets[0].targetKey,
    resultId: low.resultKey,
    threshold: 65,
    claimable: false,
    claimed: false,
    endsAt: board.endsAt,
  });
  await assert.rejects(
    () => claimTodayBounty(
      sessionId,
      board.dateKey,
      targetClaim(board.targets[0], low.resultKey),
      atOffset(20),
    ),
    (error) => error instanceof BountyServiceError && error.code === "BOUNTY_SCORE_TOO_LOW",
  );

  const firstResult = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[0],
    65,
    atOffset(30),
  );
  const alternateFirst = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[0],
    90,
    atOffset(35),
  );
  assert.equal(bountyResultState(firstResult.row, board).claimable, true);
  const firstRequest = targetClaim(board.targets[0], firstResult.resultKey);
  const first = await claimTodayBounty(sessionId, board.dateKey, firstRequest, atOffset(40));
  assert.equal(first.mutation.awardedSteps, 1);
  assert.equal(first.mutation.growthAward?.steps, 1);
  assert.equal(first.mutation.growthAward?.counted, true);
  assert.equal(first.mutation.growthAward?.rollPercent, null, "raw Growth roll stays private");

  const afterFirst = await getGrowthState(sessionId, atOffset(40));
  const retry = await claimTodayBounty(sessionId, board.dateKey, firstRequest, atOffset(41));
  assert.equal(retry.mutation.deduplicated, true);
  const afterRetry = await getGrowthState(sessionId, atOffset(41));
  assert.deepEqual(afterRetry.progress, afterFirst.progress);
  assert.deepEqual(afterRetry.pendingClaims, afterFirst.pendingClaims);
  assert.deepEqual(afterRetry.accessGrants, afterFirst.accessGrants);

  await assert.rejects(
    () => insertExactBountyResult(
      sessionId,
      board,
      board.targets[0],
      100,
      atOffset(44),
    ),
    (error) =>
      error instanceof BountyDatabaseError && error.code === "BOUNTY_TARGET_ALREADY_CLAIMED",
  );

  const claimedFlag = findFlag(board.targets[0].flagCode);
  assert.ok(claimedFlag);
  await assert.rejects(
    () => submitResult(sessionId, {
      puzzleId: bountyPuzzleId(board, board.targets[0]),
      mode: "bounty",
      drawingDataUrl: flagPatternPngDataUrl(claimedFlag.pattern),
      flagModelVersion: board.targets[0].flagModelVersion,
      canonicalAssetHash: board.targets[0].canonicalAssetHash,
      bounty: {
        dateKey: board.dateKey,
        targetKey: board.targets[0].targetKey,
        rulesVersion: board.rulesVersion,
      },
    }, atOffset(45)),
    (error) =>
      error instanceof GameServiceError && error.code === "BOUNTY_TARGET_ALREADY_CLAIMED",
  );

  await assert.rejects(
    () => claimTodayBounty(
      sessionId,
      board.dateKey,
      targetClaim(board.targets[0], alternateFirst.resultKey),
      atOffset(60),
    ),
    (error) =>
      error instanceof BountyServiceError && error.code === "BOUNTY_TARGET_ALREADY_CLAIMED",
  );

  const secondResult = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[1],
    65,
    atOffset(70),
  );
  await assert.rejects(
    () => claimTodayBounty(
      sessionId,
      board.dateKey,
      targetClaim(board.targets[1], firstResult.resultKey),
      atOffset(80),
    ),
    (error) => error instanceof BountyServiceError && error.code === "BOUNTY_RESULT_INELIGIBLE",
  );
  await assert.rejects(
    () => claimTodayBounty(
      sessionId,
      board.dateKey,
      { ...targetClaim(board.targets[1], secondResult.resultKey), requestId: firstRequest.requestId },
      atOffset(81),
    ),
    (error) => error instanceof BountyServiceError && error.code === "IDEMPOTENCY_CONFLICT",
  );
  const second = await claimTodayBounty(
    sessionId,
    board.dateKey,
    targetClaim(board.targets[1], secondResult.resultKey),
    atOffset(90),
  );
  assert.equal(second.mutation.awardedSteps, 1);
  assert.equal(second.mutation.growthAward?.steps, 1);

  const thirdResult = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[2],
    65,
    atOffset(100),
  );
  const third = await claimTodayBounty(
    sessionId,
    board.dateKey,
    targetClaim(board.targets[2], thirdResult.resultKey),
    atOffset(110),
  );
  assert.equal(third.mutation.awardedSteps, 3);
  assert.equal(third.mutation.growthAward?.steps, 3);
  assert.equal(third.board.progress.claimed, 3);
  assert.deepEqual(third.board.targets.map((target) => target.stepsAwarded), [1, 1, 3]);
  assert.equal(third.board.reward.status, "pending");

  const afterGrowth = await getGrowthState(sessionId, atOffset(110));
  assert.equal(
    afterGrowth.progress.totalGrowthSteps - beforeGrowth.progress.totalGrowthSteps,
    5,
  );
  assert.equal(
    afterGrowth.progress.eligiblePlayCount - beforeGrowth.progress.eligiblePlayCount,
    3,
  );
  assert.equal(afterGrowth.progress.practiceStepsToday, beforeGrowth.progress.practiceStepsToday);
  assert.equal(
    afterGrowth.progress.archiveKeys * 5 + afterGrowth.progress.archivePlayRemainder -
      (beforeGrowth.progress.archiveKeys * 5 + beforeGrowth.progress.archivePlayRemainder),
    3,
  );

  const storedBoard = await getDatabase().findBountyBoard(board.dateKey);
  assert.ok(storedBoard);
  const claims = await getDatabase().listBountyClaims(sessionId, storedBoard.board.id);
  assert.equal(claims.length, 3);
  assert.equal(claims.reduce((sum, claim) => sum + claim.steps_awarded, 0), 5);
  assert.equal(new Set(claims.map((claim) => claim.result_id)).size, 3);
  assert.equal(new Set(claims.map((claim) => claim.growth_source_key)).size, 3);
  assert.equal(new Set(claims.map((claim) => claim.growth_event_id)).size, 3);
  for (const claim of claims) {
    const award = await getDatabase().findGrowthAward(sessionId, claim.growth_source_key);
    assert.ok(award);
    assert.equal(award.counted, true);
    assert.equal(award.awarded_steps, claim.steps_awarded);
    assert.notEqual(award.roll_basis_points, null);
  }
});

test("Pack reward is explicit, idempotent, active only until UTC reset, and resolves after Event", async () => {
  const sessionId = randomUUID();
  const { board } = await completeBountyClaims(sessionId);
  const pending = await getTodayBounty(sessionId, atOffset(3_000));
  assert.equal(pending.board.reward.status, "pending");
  assert.ok(pending.board.reward.status === "pending");
  const selected = pending.board.reward.choices.find(
    (pack) => pack.key === "growth-circle-focus",
  );
  assert.ok(selected, "the non-Event Circle Focus Pack should be eligible");

  const request = {
    action: "claim_reward" as const,
    requestId: randomUUID(),
    selection: { kind: "pack" as const, packKey: selected.key },
  };
  const grantedAt = atOffset(4_000);
  const claimed = await claimTodayBounty(sessionId, board.dateKey, request, grantedAt);
  assert.equal(claimed.mutation.action, "claim_reward");
  assert.equal(claimed.mutation.deduplicated, false);
  assert.equal(claimed.mutation.growthAward, null);
  assert.equal(claimed.board.reward.status, "pack_granted");
  assert.ok(claimed.board.reward.status === "pack_granted");
  assert.equal(claimed.board.reward.pack.key, selected.key);
  assert.equal(claimed.board.reward.startsAt, grantedAt.toISOString());
  assert.equal(claimed.board.reward.endsAt, board.endsAt);

  const active = await resolvePackAccess(sessionId, selected.key, grantedAt);
  assert.equal(active.accessStatus, "bounty");
  assert.equal(active.accessSource, "bounty");
  assert.equal(active.accessEndsAt, board.endsAt);
  const activeGrowth = await getGrowthState(sessionId, grantedAt);
  assert.equal(
    activeGrowth.accessGrants.some(
      (grant) =>
        grant.source === "bounty" &&
        grant.pack.key === selected.key &&
        grant.endsAt === board.endsAt,
    ),
    true,
  );

  const retry = await claimTodayBounty(sessionId, board.dateKey, request, atOffset(4_001));
  assert.equal(retry.mutation.deduplicated, true);
  const bountyGrants = (await getDatabase().listAccessGrants(sessionId)).filter(
    (grant) => grant.source_type === "bounty",
  );
  assert.equal(bountyGrants.length, 1);
  assert.equal(bountyGrants[0]?.ends_at, Date.parse(board.endsAt));

  const anotherPack = pending.board.reward.choices.find((pack) => pack.key !== selected.key);
  assert.ok(anotherPack);
  await assert.rejects(
    () => claimTodayBounty(sessionId, board.dateKey, {
      ...request,
      selection: { kind: "pack", packKey: anotherPack.key },
    }, atOffset(4_002)),
    (error) => error instanceof BountyServiceError && error.code === "IDEMPOTENCY_CONFLICT",
  );
  await assert.rejects(
    () => claimTodayBounty(sessionId, board.dateKey, {
      ...request,
      requestId: randomUUID(),
      selection: { kind: "pack", packKey: anotherPack.key },
    }, atOffset(4_003)),
    (error) =>
      error instanceof BountyServiceError && error.code === "BOUNTY_REWARD_ALREADY_CLAIMED",
  );

  const reset = new Date(board.endsAt);
  const expired = await resolvePackAccess(sessionId, selected.key, reset);
  assert.equal(expired.accessStatus, "locked");
  assert.equal(expired.accessSource, null);
  assert.equal(
    (await getGrowthState(sessionId, reset)).accessGrants.some(
      (grant) => grant.source === "bounty" && grant.pack.key === selected.key,
    ),
    false,
  );
  await assert.rejects(
    () => claimTodayBounty(sessionId, board.dateKey, request, reset),
    (error) => error instanceof BountyServiceError && error.code === "BOUNTY_BOARD_EXPIRED",
  );
});

async function permanentlyUnlockEveryGrowthPack(sessionId: string) {
  const nonStarter = packCatalog.filter(
    (pack) => pack.accessType === "growth" && pack.key !== GROWTH_STARTER_PACK_KEY,
  );
  for (const [index, pack] of nonStarter.entries()) {
    const now = atOffset(-20_000 + index);
    const award = await processGrowthPlay(sessionId, {
      sourceKey: `all-owned-fixture:${index}`,
      sourceType: "practice_draw",
      mode: "practice",
      dateKey: DATE_KEY,
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 0,
      candidateKeys: [pack.key],
    }, now);
    assert.ok(award.claim, `Expected a deterministic reward claim for ${pack.key}`);
    await claimGrowthReward(sessionId, award.claim.id, pack.key, new Date(now.getTime() + 1));
  }
  const permanent = (await getDatabase().listAccessGrants(sessionId)).filter(
    (grant) => grant.ends_at === null && grant.source_type !== "bounty",
  );
  assert.deepEqual(
    new Set(permanent.map((grant) => grant.entitlement_key)),
    new Set(packCatalog.filter((pack) => pack.accessType === "growth").map((pack) => pack.key)),
  );
}

test("all-owned completion records one terminal reward and no redundant Bounty grant", async () => {
  const sessionId = randomUUID();
  await ensureSession(sessionId);
  await permanentlyUnlockEveryGrowthPack(sessionId);
  const { board } = await completeBountyClaims(sessionId);
  const ready = await getTodayBounty(sessionId, atOffset(3_000));
  assert.deepEqual(ready.board.reward, { status: "all_owned" });

  const request = {
    action: "claim_reward" as const,
    requestId: randomUUID(),
    selection: { kind: "all_owned" as const },
  };
  const completed = await claimTodayBounty(sessionId, board.dateKey, request, atOffset(4_000));
  assert.equal(completed.board.reward.status, "completed_all_owned");
  assert.equal(
    (await getDatabase().listAccessGrants(sessionId)).filter(
      (grant) => grant.source_type === "bounty",
    ).length,
    0,
  );
  const retried = await claimTodayBounty(sessionId, board.dateKey, request, atOffset(4_001));
  assert.equal(retried.mutation.deduplicated, true);
  assert.equal(retried.board.reward.status, "completed_all_owned");
});

test("Bounty results stay out of Stats, Gallery, and sharing", async () => {
  const sessionId = randomUUID();
  await completeCurrentDaily(sessionId);
  const board = publishDailyBountyBoard(DATE_KEY);
  await getTodayBounty(sessionId, NOW);
  const baselineStats = await getStats(sessionId, NOW);
  const baselineDashboard = await getStatsPage(sessionId, "all", NOW);
  const baselineGallery = await getGallery(sessionId, {}, NOW);
  assert.equal(baselineGallery.total, 1);

  const inserted = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[0],
    99,
    atOffset(1_000),
  );
  const after = atOffset(2_000);
  assert.deepEqual(await getStats(sessionId, after), baselineStats);
  const afterDashboard = await getStatsPage(sessionId, "all", after);
  assert.deepEqual(afterDashboard.stats, baselineDashboard.stats);
  assert.deepEqual(afterDashboard.dashboard.overview, baselineDashboard.dashboard.overview);

  const gallery = await getGallery(sessionId, {}, after);
  assert.equal(gallery.total, baselineGallery.total);
  assert.equal(gallery.items.some((item) => item.mode === "bounty"), false);
  assert.equal(gallery.filters.modes.includes("bounty" as never), false);

  await assert.rejects(
    () => createResultShare(sessionId, inserted.row.id, "https://vexle.net", after),
    (error) => error instanceof ShareServiceError && error.code === "RESULT_NOT_FOUND",
  );
  await assert.rejects(
    () => getPrivateDrawing(sessionId, inserted.row.id),
    (error) =>
      error instanceof CollectionServiceError && error.code === "DRAWING_NOT_FOUND",
  );
});

test("old-board result and claim mutations fail at the exact UTC reset", async () => {
  const sessionId = randomUUID();
  await completeCurrentDaily(sessionId);
  const board = publishDailyBountyBoard(DATE_KEY);
  await getTodayBounty(sessionId, NOW);
  const result = await insertExactBountyResult(
    sessionId,
    board,
    board.targets[0],
    65,
    new Date(Date.parse(board.endsAt) - 1),
  );
  const reset = new Date(board.endsAt);
  await assert.rejects(
    () => claimTodayBounty(
      sessionId,
      board.dateKey,
      targetClaim(board.targets[0], result.resultKey),
      reset,
    ),
    (error) => error instanceof BountyServiceError && error.code === "BOUNTY_BOARD_EXPIRED",
  );
  await assert.rejects(
    () => submitResult(sessionId, {
      puzzleId: bountyPuzzleId(board, board.targets[0]),
      mode: "bounty",
      drawingDataUrl: solidPngDataUrl(),
      flagModelVersion: board.targets[0].flagModelVersion,
      canonicalAssetHash: board.targets[0].canonicalAssetHash,
      bounty: {
        dateKey: board.dateKey,
        targetKey: board.targets[0].targetKey,
        rulesVersion: board.rulesVersion,
      },
    }, reset),
    (error) => error instanceof GameServiceError && error.code === "BOUNTY_BOARD_EXPIRED",
  );
  const newBoard = await getTodayBounty(sessionId, reset);
  assert.equal(newBoard.board.dateKey, "2026-07-19");
  assert.equal(newBoard.board.progress.claimed, 0);
  assert.equal(newBoard.board.dailyPrerequisite, "required");
});
