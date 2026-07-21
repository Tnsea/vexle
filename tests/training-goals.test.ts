import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test, { afterEach } from "node:test";

import {
  buildWeeklyTrainingGoal,
  isTrainingGoalFamilyScope,
  isTrainingGoalTarget,
  TRAINING_GOAL_RULES_VERSION,
  trainingGoalWeek,
} from "@/lib/training-goals";
import {
  confirmAccountMerge,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  getAccountState,
  previewAccountMerge,
} from "@/server/account-service";
import {
  DatabaseValidationError,
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
} from "@/server/db";
import { getGrowthState } from "@/server/growth-service";
import {
  getTrainingGoal,
  removeTrainingGoal,
  saveTrainingGoal,
  TrainingGoalServiceError,
} from "@/server/training-goal-service";

process.env.VEXLE_USE_MEMORY_DB = "1";

afterEach(() => resetDatabaseForTests());

test("weekly-active-days-v1 validates family/scope pairs, target boundaries, and UTC week boundaries", () => {
  assert.equal(TRAINING_GOAL_RULES_VERSION, "weekly-active-days-v1");
  assert.equal(isTrainingGoalFamilyScope("draw", "archive"), true);
  assert.equal(isTrainingGoalFamilyScope("recall", "packs"), true);
  assert.equal(isTrainingGoalFamilyScope("build", "daily"), true);
  assert.equal(isTrainingGoalFamilyScope("recall", "archive"), false);
  assert.equal(isTrainingGoalFamilyScope("build", "archive"), false);
  assert.equal(isTrainingGoalFamilyScope("unknown", "all"), false);

  assert.equal(isTrainingGoalTarget(1), true);
  assert.equal(isTrainingGoalTarget(7), true);
  for (const invalid of [0, 8, 1.5, Number.NaN, "3", null]) {
    assert.equal(isTrainingGoalTarget(invalid), false);
  }

  assert.deepEqual(trainingGoalWeek(new Date("2026-01-01T23:59:59.999Z")), {
    weekStartsOn: "2025-12-29",
    weekEndsOn: "2026-01-04",
  });
  assert.deepEqual(trainingGoalWeek(new Date("2026-07-19T23:59:59.999Z")), {
    weekStartsOn: "2026-07-13",
    weekEndsOn: "2026-07-19",
  });

  assert.deepEqual(
    buildWeeklyTrainingGoal(
      "draw",
      "all",
      3.9,
      3,
      new Date("2026-07-17T08:00:00.000Z"),
    ),
    {
      family: "draw",
      scope: "all",
      targetActiveDays: 3,
      completedActiveDays: 3,
      achieved: true,
      weekStartsOn: "2026-07-13",
      weekEndsOn: "2026-07-19",
      rulesVersion: "weekly-active-days-v1",
    },
  );
  assert.equal(buildWeeklyTrainingGoal("recall", "daily", -4, 1).completedActiveDays, 0);
  assert.equal(buildWeeklyTrainingGoal("build", "packs", 99, 7).completedActiveDays, 7);
  assert.deepEqual(
    {
      target: buildWeeklyTrainingGoal("build", "all", 7, 8).targetActiveDays,
      achieved: buildWeeklyTrainingGoal("build", "all", 7, 8).achieved,
    },
    { target: null, achieved: false },
  );
});

test("Memory DB training goals support create, update, read, delete, and strict validation", async () => {
  const sessionId = "11111111-1111-4111-8111-111111111111";
  const createdAt = new Date("2026-07-18T08:00:00.000Z");
  const updatedAt = new Date("2026-07-18T09:00:00.000Z");
  await ensureSession(sessionId);

  const created = await saveTrainingGoal(
    sessionId,
    { family: "draw", scope: "practice", targetActiveDays: 3 },
    createdAt,
  );
  assert.deepEqual(created, {
    serverNow: createdAt.toISOString(),
    goal: {
      family: "draw",
      scope: "practice",
      targetActiveDays: 3,
      rulesVersion: "weekly-active-days-v1",
      createdAt: createdAt.toISOString(),
      updatedAt: createdAt.toISOString(),
    },
  });
  assert.deepEqual(await getTrainingGoal(sessionId, "draw", "practice", createdAt), created);

  const updated = await saveTrainingGoal(
    sessionId,
    { family: "draw", scope: "practice", targetActiveDays: 6 },
    updatedAt,
  );
  assert.equal(updated.goal?.targetActiveDays, 6);
  assert.equal(updated.goal?.createdAt, createdAt.toISOString());
  assert.equal(updated.goal?.updatedAt, updatedAt.toISOString());

  const stale = await getDatabase().setTrainingGoal({
    sessionId,
    family: "draw",
    scope: "practice",
    targetActiveDays: 1,
    now: createdAt.getTime(),
  });
  assert.equal(stale.target_active_days, 6);
  assert.equal(stale.updated_at, updatedAt.getTime());

  await assert.rejects(
    () =>
      getDatabase().setTrainingGoal({
        sessionId,
        family: "draw",
        scope: "practice",
        targetActiveDays: 2,
        now: 8_640_000_000_000_001,
      }),
    DatabaseValidationError,
  );


  await assert.rejects(
    () =>
      saveTrainingGoal(
        sessionId,
        { family: "build", scope: "archive", targetActiveDays: 3 },
        updatedAt,
      ),
    (error: unknown) =>
      error instanceof TrainingGoalServiceError &&
      error.status === 400 &&
      error.code === "INVALID_TRAINING_GOAL",
  );
  await assert.rejects(
    () =>
      getDatabase().setTrainingGoal({
        sessionId,
        family: "recall",
        scope: "all",
        targetActiveDays: 0,
        now: updatedAt.getTime(),
      }),
    DatabaseValidationError,
  );

  assert.deepEqual(await removeTrainingGoal(sessionId, "draw", "practice", updatedAt), {
    serverNow: updatedAt.toISOString(),
    goal: null,
  });
  assert.equal((await getTrainingGoal(sessionId, "draw", "practice", updatedAt)).goal, null);
  assert.equal(await getDatabase().deleteTrainingGoal(sessionId, "draw", "practice"), false);
});

test("account merge keeps destination goal conflicts, inherits unique source goals, and canonicalizes the source browser", async () => {
  const targetSession = "22222222-2222-4222-8222-222222222222";
  const sourceSession = "33333333-3333-4333-8333-333333333333";
  const now = new Date("2026-07-18T10:00:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);
  await saveTrainingGoal(
    targetSession,
    { family: "draw", scope: "all", targetActiveDays: 5 },
    now,
  );
  await saveTrainingGoal(
    sourceSession,
    { family: "draw", scope: "all", targetActiveDays: 2 },
    new Date(now.getTime() + 1_000),
  );
  await saveTrainingGoal(
    sourceSession,
    { family: "recall", scope: "daily", targetActiveDays: 4 },
    new Date(now.getTime() + 2_000),
  );

  const account = await createRecoveryProfile(targetSession, now);
  const preview = await previewAccountMerge(sourceSession, account.recoveryCode, now);
  assert.equal(preview.rulesVersion, "account-merge-v2");
  assert.equal(preview.source.trainingGoals, 2);
  assert.equal(preview.destination.trainingGoals, 1);
  assert.equal(preview.combined.trainingGoals, 2);
  assert.equal(preview.conflicts.trainingGoals, 1);
  assert.equal(
    preview.rules.some((rule) => /weekly training goals keep the destination/i.test(rule)),
    true,
  );

  const merged = await confirmAccountMerge(sourceSession, preview.mergeToken, now);
  assert.equal(merged.data.trainingGoals, 2);
  const retried = await confirmAccountMerge(sourceSession, preview.mergeToken, now);
  assert.equal(retried.merge.deduplicated, true);
  assert.equal(retried.data.trainingGoals, 2);
  assert.equal(await getDatabase().resolveSessionId(sourceSession), targetSession);
  assert.equal(
    (await getTrainingGoal(targetSession, "draw", "all", now)).goal?.targetActiveDays,
    5,
  );
  assert.equal(
    (await getTrainingGoal(sourceSession, "draw", "all", now)).goal?.targetActiveDays,
    5,
  );
  assert.equal(
    (await getTrainingGoal(targetSession, "recall", "daily", now)).goal?.targetActiveDays,
    4,
  );
  assert.equal(
    (await getTrainingGoal(sourceSession, "recall", "daily", now)).goal?.targetActiveDays,
    4,
  );

  await saveTrainingGoal(
    sourceSession,
    { family: "recall", scope: "daily", targetActiveDays: 6 },
    new Date(now.getTime() + 3_000),
  );
  assert.equal(
    (await getTrainingGoal(targetSession, "recall", "daily", now)).goal?.targetActiveDays,
    6,
  );
});

test("account export includes private goal configuration and full deletion removes it", async () => {
  const sessionId = "44444444-4444-4444-8444-444444444444";
  const now = new Date("2026-07-18T11:00:00.000Z");
  await ensureSession(sessionId);
  await saveTrainingGoal(
    sessionId,
    { family: "build", scope: "packs", targetActiveDays: 2 },
    now,
  );
  await createRecoveryProfile(sessionId, now);

  const exported = await exportRecoveryAccount(sessionId, new Date(now.getTime() + 1_000));
  assert.equal(exported.version, "account-export-v2");
  assert.equal(exported.summary.trainingGoals, 1);
  assert.deepEqual(exported.data.trainingGoals, [
    {
      family: "build",
      scope: "packs",
      targetActiveDays: 2,
      rulesVersion: "weekly-active-days-v1",
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
    },
  ]);
  assert.doesNotMatch(JSON.stringify(exported.data.trainingGoals), /session_id|sessionId/i);

  const deleted = await deleteRecoveryAccount(sessionId);
  assert.deepEqual(deleted, { deletedResults: 0, deletedDevices: 1 });
  assert.equal((await getTrainingGoal(sessionId, "build", "packs", now)).goal, null);
  assert.equal((await getAccountState(sessionId, now)).data.trainingGoals, 0);
});

test("saving and editing goals creates no play, reward, key, claim, or entitlement", async () => {
  const sessionId = "55555555-5555-4555-8555-555555555555";
  const now = new Date("2026-07-18T12:00:00.000Z");
  await ensureSession(sessionId);
  await saveTrainingGoal(
    sessionId,
    { family: "draw", scope: "daily", targetActiveDays: 7 },
    now,
  );
  await saveTrainingGoal(
    sessionId,
    { family: "recall", scope: "practice", targetActiveDays: 5 },
    new Date(now.getTime() + 1_000),
  );
  await saveTrainingGoal(
    sessionId,
    { family: "build", scope: "all", targetActiveDays: 3 },
    new Date(now.getTime() + 2_000),
  );
  await saveTrainingGoal(
    sessionId,
    { family: "draw", scope: "daily", targetActiveDays: 4 },
    new Date(now.getTime() + 3_000),
  );

  const account = await getAccountState(sessionId, now);
  assert.deepEqual(
    {
      trainingGoals: account.data.trainingGoals,
      eligiblePlays: account.data.eligiblePlays,
      totalGrowthSteps: account.data.totalGrowthSteps,
      archiveKeys: account.data.archiveKeys,
      pendingRewards: account.data.pendingRewards,
      accessGrants: account.data.accessGrants,
    },
    {
      trainingGoals: 3,
      eligiblePlays: 0,
      totalGrowthSteps: 0,
      archiveKeys: 0,
      pendingRewards: 0,
      accessGrants: 0,
    },
  );

  const growth = await getGrowthState(sessionId, now);
  assert.equal(growth.progress.eligiblePlayCount, 0);
  assert.equal(growth.progress.totalGrowthSteps, 0);
  assert.equal(growth.progress.archiveKeys, 0);
  assert.equal(growth.progress.pendingClaimCount, 0);
  assert.deepEqual(growth.pendingClaims, []);
  assert.deepEqual(growth.accessGrants, []);
});

test("training-goal migration preserves rolling RPC compatibility and private lifecycle rules", async () => {
  const sql = await readFile(
    new URL("../supabase/migrations/202607180006_stats_training_goals.sql", import.meta.url),
    "utf8",
  );

  assert.doesNotMatch(sql, /^\s*(?:begin|commit);/im);
  assert.doesNotMatch(sql, /alter column rules_version set default 'account-merge-v2'/);
  for (const name of [
    "get_account_data_summary",
    "get_account_merge_conflicts",
    "get_account_combined_summary",
    "prepare_account_merge",
    "commit_account_merge",
    "export_account_data",
  ]) {
    assert.match(sql, new RegExp(`rename to ${name}_legacy_v1`));
    assert.match(sql, new RegExp(`create or replace function public\\.${name}\\(`));
  }

  assert.match(sql, /before insert on public\.account_sessions/);
  assert.match(
    sql,
    /on conflict \(session_id, family, scope\) do nothing;[\s\S]*delete from public\.stats_training_goals source_goal/,
  );
  assert.match(sql, /created_at between 0 and 8640000000000000/);
  assert.match(sql, /updated_at between created_at and 8640000000000000/);
  assert.doesNotMatch(sql, /TRAINING_GOAL_STALE/);
  assert.match(
    sql,
    /create unique index account_merge_tokens_one_pending_source[\s\S]*where consumed_at is null/,
  );

  const prepareStart = sql.indexOf("create or replace function public.prepare_account_merge_v2");
  const commitStart = sql.indexOf("create or replace function public.commit_account_merge_v2");
  const exportStart = sql.indexOf("create or replace function public.export_account_data_v2");
  const wrapperStart = sql.indexOf("-- Preserve the original RPC names as v2 entry points");
  const prepare = sql.slice(prepareStart, commitStart);
  const commit = sql.slice(commitStart, exportStart);
  const exported = sql.slice(exportStart, wrapperStart);
  assert.ok(prepareStart >= 0 && commitStart > prepareStart && exportStart > commitStart);
  assert.doesNotMatch(prepare, /prepare_account_merge_legacy_v1/);
  assert.match(
    prepare,
    /where account_row\.id = v_account\.id[\s\S]*for update;[\s\S]*delete from public\.account_merge_tokens[\s\S]*from public\.anonymous_sessions session_row[\s\S]*for update/,
  );
  assert.match(prepare, /'account-merge-v2'/);
  assert.match(commit, /public\.commit_account_merge_legacy_v1/);
  assert.match(
    commit,
    /from public\.accounts account_row[\s\S]*for update;[\s\S]*from public\.account_merge_tokens token_row[\s\S]*for update/,
  );
  assert.ok(
    commit.indexOf("if v_token.consumed_at is not null") <
      commit.indexOf("if v_token.rules_version <> 'account-merge-v2'"),
  );
  assert.match(commit, /rules_version = 'account-merge-v2'/);
  assert.match(exported, /public\.export_account_data_legacy_v1/);
  assert.match(exported, /'targetActiveDays'/);
  assert.match(exported, /'rulesVersion'/);
  assert.match(exported, /'createdAt'/);
  assert.match(exported, /'updatedAt'/);
  assert.doesNotMatch(exported, /to_jsonb\(goal_row\)/);

  assert.match(
    sql,
    /revoke all on function public\.commit_account_merge_legacy_v1\(uuid, text, bigint\)[\s\S]*from public, anon, authenticated, service_role/,
  );
  assert.match(
    sql,
    /grant execute on function public\.commit_account_merge\(uuid, text, bigint\)\s+to service_role/,
  );
});
