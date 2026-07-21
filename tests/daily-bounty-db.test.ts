import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";

import {
  BountyDatabaseError,
  getDatabase,
  resetDatabaseForTests,
  type BountyBoardRecord,
  type ResultInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

const DAY = "2026-07-18";
const START = Date.parse(`${DAY}T00:00:00.000Z`);
const MODEL_VERSION = "flag-model-v3";
const MODEL_HASHES = ["a", "b", "c"].map((value) => `sha256:${value.repeat(64)}`);
const BOARD: BountyBoardRecord = {
  board: {
    id: "10000000-0000-4000-8000-000000000001",
    date_key: DAY,
    rules_version: "daily-bounty-v1",
    content_hash: `sha256:${"d".repeat(64)}`,
    starts_at: START,
    ends_at: START + 86_400_000,
    threshold: 65,
    created_at: START,
  },
  targets: ([
    ["target-1", "fr", 0],
    ["target-2", "de", 1],
    ["target-3", "it", 2],
  ] as const).map(([targetKey, flagCode, position]) => ({
    board_id: "10000000-0000-4000-8000-000000000001",
    target_key: targetKey,
    position,
    flag_code: flagCode,
    flag_catalog_version: "flag-catalog-v1",
    model_version: MODEL_VERSION,
    model_hash: MODEL_HASHES[position]!,
    scoring_version: "spatial-colour-v4",
    grade_rules_version: "grade-table-v1",
    threshold: 65 as const,
  })),
};

const TARGET_SESSION = "20000000-0000-4000-8000-000000000001";
const SOURCE_SESSION = "20000000-0000-4000-8000-000000000002";

afterEach(() => resetDatabaseForTests());

function timeline() {
  return {
    version: "drawing-timeline-v1" as const,
    canvas: { width: 900 as const, height: 540 as const },
    durationMs: 1_000,
    events: [],
  };
}

function dailyResult(sessionId: string, now: number): ResultInsert {
  return {
    session_id: sessionId,
    puzzle_id: `daily:${DAY}:fr`,
    date_key: DAY,
    mode: "daily",
    pack_key: null,
    pack_position: null,
    flag_code: "fr",
    score: 80,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: MODEL_HASHES[0]!,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: timeline(),
    drawing_png_base64: "cG5n",
    created_at: now,
  };
}

function bountyResult(sessionId: string, targetIndex: number, now: number): ResultInsert {
  const target = BOARD.targets[targetIndex]!;
  return {
    session_id: sessionId,
    puzzle_id: `bounty:${DAY}:${target.target_key}`,
    date_key: DAY,
    mode: "bounty",
    pack_key: null,
    pack_position: null,
    flag_code: target.flag_code,
    score: 65 + targetIndex,
    algorithm_version: target.scoring_version,
    flag_model_version: target.model_version,
    canonical_asset_hash: target.model_hash,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: timeline(),
    drawing_png_base64: "cG5n",
    created_at: now,
  };
}

function uuid(group: number, index: number) {
  return `${String(group).padStart(8, "0")}-0000-4000-8000-${String(index).padStart(12, "0")}`;
}

async function completeBoard(sessionId: string, group: number, baseNow: number) {
  const database = getDatabase();
  const claims = [];
  for (let targetIndex = 0; targetIndex < 3; targetIndex += 1) {
    const resultKey = uuid(group, 10 + targetIndex);
    await database.insertBountyResult({
      sessionId,
      resultKey,
      dateKey: DAY,
      targetKey: BOARD.targets[targetIndex]!.target_key,
      result: bountyResult(sessionId, targetIndex, baseNow + targetIndex * 10),
      now: baseNow + targetIndex * 10,
    });
    const claimInput = {
      sessionId,
      dateKey: DAY,
      targetKey: BOARD.targets[targetIndex]!.target_key,
      resultKey,
      requestId: uuid(group, 20 + targetIndex),
      requestDigest: `claim-${targetIndex}`,
      rollBasisPoints: targetIndex === 0 ? 0 : 9_999,
      candidateKeys: ["growth-nordic-crosses", "growth-circle-focus"],
      claimId: uuid(group, 30 + targetIndex),
      starterGrantId: uuid(group, 40 + targetIndex),
      starterPackKey: "growth-starter-studio",
      now: baseNow + 100 + targetIndex * 10,
    };
    const claim = await database.claimBountyTarget(claimInput);
    claims.push(claim);
    const retry = await database.claimBountyTarget(claimInput);
    assert.equal(retry.deduplicated, true);
    assert.equal(retry.claim.id, claim.claim.id);
  }
  assert.deepEqual(claims.map((entry) => entry.claim.steps_awarded), [1, 1, 3]);
  assert.deepEqual(claims.map((entry) => entry.award.awarded_steps), [1, 1, 3]);
  const rewardInput = {
    sessionId,
    dateKey: DAY,
    requestId: uuid(group, 50),
    requestDigest: "reward-pack-one",
    rewardId: uuid(group, 51),
    grantId: uuid(group, 52),
    selection: { kind: "pack" as const, packKey: "growth-nordic-crosses" },
    eligiblePacks: [{
      packKey: "growth-nordic-crosses",
      contentVersion: "pack-content-v1",
    }],
    now: baseNow + 200,
  };
  const reward = await database.claimBountyReward(rewardInput);
  const retry = await database.claimBountyReward(rewardInput);
  assert.equal(retry.deduplicated, true);
  assert.equal(reward.grant?.ends_at, BOARD.board.ends_at);
  return { claims, reward };
}

test("Memory Bounty storage commits +1/+1/+3 once and merges/exports/deletes semantic facts", async () => {
  const database = getDatabase();
  await database.ensureSession(TARGET_SESSION, START + 1);
  await database.ensureSession(SOURCE_SESSION, START + 1);
  await database.materializeBountyBoard(BOARD);
  await database.insertResult(dailyResult(TARGET_SESSION, START + 2));
  await database.insertResult(dailyResult(SOURCE_SESSION, START + 2));

  await completeBoard(TARGET_SESSION, 3, START + 1_000);
  await completeBoard(SOURCE_SESSION, 4, START + 2_000);
  assert.equal((await database.getGrowthProgress(TARGET_SESSION))?.total_growth_steps, 5);
  assert.equal((await database.getGrowthProgress(SOURCE_SESSION))?.total_growth_steps, 5);

  await database.createRecoveryAccount({
    accountId: "50000000-0000-4000-8000-000000000001",
    sessionId: TARGET_SESSION,
    recoveryCodeHash: "sha256:recovery-fixture",
    recoveryCodeHint: "fixture",
    now: START + 3_000,
  });
  const preview = await database.prepareAccountMerge({
    sourceSessionId: SOURCE_SESSION,
    recoveryCodeHash: "sha256:recovery-fixture",
    mergeTokenId: "50000000-0000-4000-8000-000000000002",
    mergeTokenHash: "sha256:merge-fixture",
    expiresAt: START + 60_000,
    now: START + 3_100,
  });
  assert.equal(preview.conflicts.bountyClaims, 3);
  assert.equal(preview.conflicts.bountyRewards, 1);
  assert.equal(preview.combined.bountyClaims, 3);
  assert.equal(preview.combined.bountyRewards, 1);

  const merged = await database.commitAccountMerge({
    sourceSessionId: SOURCE_SESSION,
    mergeTokenHash: "sha256:merge-fixture",
    now: START + 3_200,
  });
  assert.equal(merged.combined.results.bounty, 6);
  assert.equal(merged.combined.bountyClaims, 3);
  assert.equal(merged.combined.bountyRewards, 1);
  assert.equal(merged.combined.bountyAccessGrants, 1);
  assert.equal(merged.combined.totalGrowthSteps, 5);
  assert.equal(merged.combined.eligiblePlays, 3);

  const exported = await database.exportAccountData(SOURCE_SESSION);
  const data = exported.data as Record<string, unknown>;
  assert.equal((data.bountyClaims as unknown[]).length, 3);
  assert.equal((data.bountyRewards as unknown[]).length, 1);
  assert.equal((data.bountyAccessGrants as unknown[]).length, 1);
  const exportedJson = JSON.stringify(data);
  assert.equal(exportedJson.includes("request_digest"), false);
  assert.equal(exportedJson.includes("request_id"), false);
  assert.equal(exportedJson.includes(TARGET_SESSION), false);
  assert.equal(exportedJson.includes(SOURCE_SESSION), false);
  const exportedGrowthClaims = data.growthClaims as Array<Record<string, unknown>>;
  assert.ok(exportedGrowthClaims.length > 0, "fixture must exercise Bounty Growth export");
  assert.equal(
    exportedGrowthClaims.some((claim) => "source_key" in claim),
    false,
    "Bounty-derived Growth source keys must not export embedded owner UUIDs",
  );

  await database.deleteAccountData(SOURCE_SESSION);
  assert.equal((await database.listBountyClaims(TARGET_SESSION, BOARD.board.id)).length, 0);
  assert.equal(await database.findBountyReward(TARGET_SESSION, BOARD.board.id), undefined);
  assert.equal((await database.listAccessGrants(TARGET_SESSION)).length, 0);
  assert.ok(await database.findBountyBoard(DAY), "public immutable board survives account deletion");
});

test("Memory Bounty rejects request meaning changes and one result cannot claim two targets", async () => {
  const database = getDatabase();
  await database.ensureSession(TARGET_SESSION, START + 1);
  await database.materializeBountyBoard(BOARD);
  await database.insertResult(dailyResult(TARGET_SESSION, START + 2));
  const resultKey = uuid(6, 1);
  await database.insertBountyResult({
    sessionId: TARGET_SESSION,
    resultKey,
    dateKey: DAY,
    targetKey: "target-1",
    result: bountyResult(TARGET_SESSION, 0, START + 10),
    now: START + 10,
  });
  const input = {
    sessionId: TARGET_SESSION,
    dateKey: DAY,
    targetKey: "target-1",
    resultKey,
    requestId: uuid(6, 2),
    requestDigest: "claim-one",
    rollBasisPoints: 0,
    candidateKeys: ["growth-nordic-crosses"],
    claimId: uuid(6, 3),
    starterGrantId: uuid(6, 4),
    starterPackKey: "growth-starter-studio",
    now: START + 20,
  };
  const targetClaim = await database.claimBountyTarget(input);
  assert.ok(targetClaim.award.claim);
  await database.claimGrowthReward({
    sessionId: TARGET_SESSION,
    claimId: targetClaim.award.claim.id,
    packKey: "growth-nordic-crosses",
    grantId: uuid(6, 7),
    now: START + 21,
  });
  await assert.rejects(
    database.insertBountyResult({
      sessionId: TARGET_SESSION,
      resultKey: uuid(6, 6),
      dateKey: DAY,
      targetKey: "target-1",
      result: bountyResult(TARGET_SESSION, 0, START + 21),
      now: START + 22,
    }),
    (error: unknown) =>
      error instanceof BountyDatabaseError && error.code === "BOUNTY_TARGET_ALREADY_CLAIMED",
  );
  await assert.rejects(
    database.claimBountyTarget({ ...input, requestDigest: "different" }),
    (error: unknown) => error instanceof BountyDatabaseError && error.code === "IDEMPOTENCY_CONFLICT",
  );
  await assert.rejects(
    database.claimBountyTarget({
      ...input,
      requestId: uuid(6, 5),
      requestDigest: "target-two",
      targetKey: "target-2",
    }),
    (error: unknown) =>
      error instanceof BountyDatabaseError && error.code === "BOUNTY_RESULT_INELIGIBLE",
  );

  const practiceAward = await database.awardGrowthSteps({
    sessionId: TARGET_SESSION,
    sourceKey: "practice-safe-source",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: DAY,
    requestedSteps: 1,
    reason: "eligible",
    rollBasisPoints: 0,
    candidateKeys: ["growth-circle-focus"],
    claimId: uuid(6, 8),
    starterGrantId: uuid(6, 9),
    starterPackKey: "growth-starter-studio",
    now: START + 30,
  });
  assert.ok(practiceAward.claim);
  await database.claimGrowthReward({
    sessionId: TARGET_SESSION,
    claimId: practiceAward.claim.id,
    packKey: "growth-circle-focus",
    grantId: uuid(6, 10),
    now: START + 31,
  });

  assert.equal(
    (await database.listGrowthClaims(TARGET_SESSION)).some(
      (claim) => claim.source_type === "bounty" && claim.source_key.includes(TARGET_SESSION),
    ),
    true,
  );
  const exportData = (await database.exportAccountData(TARGET_SESSION)).data;
  const growthClaims = exportData.growthClaims as Array<Record<string, unknown>>;
  const accessGrants = exportData.accessGrants as Array<Record<string, unknown>>;
  assert.equal("source_key" in growthClaims.find((claim) => claim.source_type === "bounty")!, false);
  assert.equal(
    "source_key" in accessGrants.find(
      (grant) => grant.entitlement_key === "growth-nordic-crosses",
    )!,
    false,
  );
  assert.equal(
    growthClaims.find((claim) => claim.source_type === "practice_draw")?.source_key,
    "practice-safe-source",
  );
  assert.equal(
    accessGrants.find((grant) => grant.entitlement_key === "growth-circle-focus")?.source_key,
    "practice-safe-source",
  );
  const serialized = JSON.stringify(exportData);
  assert.equal(serialized.includes(TARGET_SESSION), false);
  assert.equal(serialized.includes(input.requestId), false);
  assert.equal(serialized.includes(input.requestDigest), false);
});

test("011 migration freezes schema, RPC, ACL, account lifecycle, and no-two-step regressions", () => {
  const sql = readFileSync(
    new URL("../supabase/migrations/202607180011_daily_bounties.sql", import.meta.url),
    "utf8",
  );
  for (const table of [
    "bounty_boards",
    "bounty_board_targets",
    "bounty_claims",
    "bounty_rewards",
    "bounty_idempotency_receipts",
  ]) {
    assert.match(sql, new RegExp(`create table public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
  }
  for (const rpc of [
    "materialize_bounty_board_v1",
    "insert_bounty_result_v1",
    "claim_bounty_target_v1",
    "claim_bounty_reward_v1",
  ]) {
    assert.equal((sql.match(new RegExp(`create or replace function public\\.${rpc}\\(`, "g")) ?? []).length, 1);
    assert.match(sql, new RegExp(`grant execute on function public\\.${rpc}`));
  }
  assert.match(sql, /bounty_result_key uuid/);
  assert.match(sql, /where bounty_result_key is not null/);
  assert.match(sql, /mode in \('daily', 'practice', 'bounty'\)/);
  assert.match(sql, /requested_steps between 0 and 3/);
  assert.match(sql, /awarded_steps between 0 and 3/);
  assert.doesNotMatch(sql, /least\(2\s*,\s*p_requested_steps\)/);
  assert.match(sql, /source_type in \('play_unlock', 'progress_milestone', 'bounty'\)/);
  assert.match(sql, /access_grants_permanent_pack_unique/);
  assert.match(sql, /access_grants_bounty_reward_unique/);
  assert.match(sql, /for update/);
  assert.match(
    sql,
    /from public\.bounty_claims claim_row[\s\S]*?'BOUNTY_TARGET_ALREADY_CLAIMED'/,
  );
  assert.match(sql, /claim\.value - 'source_key'/);
  assert.match(sql, /grant_row\.value - 'source_key'/);
  assert.match(sql, /create or replace function public\.merge_bounties_on_account_link_v1/);
  assert.match(sql, /create or replace function public\.commit_account_merge_legacy_v1/);
  assert.match(sql, /create or replace function public\.export_account_data_v2/);
  assert.match(sql, /delete from public\.account_merge_tokens where consumed_at is null/);
  assert.match(sql, /on delete cascade/);
  assert.equal((sql.match(/grant select on table public\.bounty_boards to service_role;/g) ?? []).length, 1);
  assert.equal((sql.match(/\$function\$/g) ?? []).length % 2, 0);
  assert.equal(sql.trimStart().startsWith("begin;"), true);
  assert.equal(sql.trimEnd().endsWith("commit;"), true);
});
