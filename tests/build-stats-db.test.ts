import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";

import type { SupabaseClient } from "@supabase/supabase-js";

import {
  DatabaseValidationError,
  getDatabase,
  resetDatabaseForTests,
  SupabaseDatabase,
  type BuildAttemptInsert,
  type BuildRunInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

const MODEL_VERSION = "flag-model-v3";
const ASSET_HASH = `sha256:${"a".repeat(64)}`;

afterEach(() => {
  resetDatabaseForTests();
});

function runFixture(input: {
  id: string;
  sessionId: string;
  status: BuildRunInsert["status"];
  completedAt: number | null;
}): BuildRunInsert {
  return {
    id: input.id,
    session_id: input.sessionId,
    puzzle_id: `practice:${input.id}:fr`,
    date_key: null,
    mode: "practice",
    pack_key: null,
    flag_code: "fr",
    flag_model_version: MODEL_VERSION,
    canonical_asset_hash: ASSET_HASH,
    pack_content_version: null,
    rules_version: "classic-build-v1",
    status: input.status,
    attempts_used: input.status === "active" ? 0 : 1,
    growth_steps_awarded: input.status === "active" ? 0 : 2,
    growth_reason: input.status === "active" ? null : "counted",
    growth_processed_at: input.completedAt,
    created_at: 1_000,
    updated_at: input.completedAt ?? 1_000,
    completed_at: input.completedAt,
  };
}

function attemptFixture(runId: string, id: string): BuildAttemptInsert {
  return {
    id,
    run_id: runId,
    attempt_index: 1,
    template_id: "vertical-3",
    colors_by_region: {
      "region-1": "#002395",
      "region-2": "#ffffff",
      "region-3": "#ed2939",
    },
    score: 100,
    shape_correct: true,
    feedback: [{
      regionId: "region-1",
      label: "Left",
      color: "#002395",
      status: "correct",
    }],
    submitted_at: 1_500,
  };
}

function snapshotRun(input: BuildRunInsert) {
  return {
    id: input.id,
    puzzle_id: input.puzzle_id,
    date_key: input.date_key,
    mode: input.mode,
    pack_key: input.pack_key,
    flag_code: input.flag_code,
    flag_model_version: input.flag_model_version,
    canonical_asset_hash: input.canonical_asset_hash,
    pack_content_version: input.pack_content_version,
    rules_version: input.rules_version,
    status: input.status,
    attempts_used: input.attempts_used,
    created_at: input.created_at,
    updated_at: input.updated_at,
    completed_at: input.completed_at,
  };
}

function snapshotAttempt(input: BuildAttemptInsert) {
  return {
    id: input.id,
    run_id: input.run_id,
    attempt_index: input.attempt_index,
    template_id: input.template_id,
    colors_by_region: input.colors_by_region,
    score: input.score,
    shape_correct: input.shape_correct,
    feedback: input.feedback,
    submitted_at: input.submitted_at,
  };
}

function supabaseWithRpc(
  rpc: (name: string, input: Record<string, unknown>) => Promise<{
    data: unknown;
    error: { message: string } | null;
  }>,
) {
  return new SupabaseDatabase({ rpc } as unknown as SupabaseClient);
}

test("memory Build Stats reader is owner-scoped, snapshot-stable, sorted, and deeply cloned", async () => {
  const database = getDatabase();
  const owner = "build-stats-owner";
  const stranger = "build-stats-stranger";
  const runA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const runB = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const futureRun = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const activeRun = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const strangerRun = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  await database.ensureSession(owner, 1_000);
  await database.ensureSession(stranger, 1_000);

  for (const run of [
    runFixture({ id: runA, sessionId: owner, status: "won", completedAt: 2_000 }),
    runFixture({ id: runB, sessionId: owner, status: "failed", completedAt: 2_000 }),
    runFixture({ id: futureRun, sessionId: owner, status: "won", completedAt: 2_001 }),
    runFixture({ id: activeRun, sessionId: owner, status: "active", completedAt: null }),
    runFixture({ id: strangerRun, sessionId: stranger, status: "won", completedAt: 1_999 }),
  ]) {
    await database.insertBuildRun(run);
  }

  await database.insertBuildAttempt(attemptFixture(runB, "22222222-2222-4222-8222-222222222222"));
  await database.insertBuildAttempt(attemptFixture(runA, "11111111-1111-4111-8111-111111111111"));
  await database.insertBuildAttempt(attemptFixture(futureRun, "33333333-3333-4333-8333-333333333333"));
  await database.insertBuildAttempt(attemptFixture(strangerRun, "44444444-4444-4444-8444-444444444444"));

  const first = await database.getBuildStatsRows(owner, 2_000);
  assert.deepEqual(first.runs.map((run) => run.id), [runB, runA]);
  assert.deepEqual(first.attempts.map((attempt) => attempt.run_id), [runA, runB]);
  assert.deepEqual(Object.keys(first.runs[0] ?? {}).sort(), [
    "attempts_used",
    "canonical_asset_hash",
    "completed_at",
    "created_at",
    "date_key",
    "flag_code",
    "flag_model_version",
    "id",
    "mode",
    "pack_content_version",
    "pack_key",
    "puzzle_id",
    "rules_version",
    "status",
    "updated_at",
  ]);
  assert.equal("session_id" in (first.runs[0] ?? {}), false);
  assert.equal("growth_steps_awarded" in (first.runs[0] ?? {}), false);

  const firstAttempt = first.attempts[0];
  assert.ok(firstAttempt);
  firstAttempt.colors_by_region["region-1"] = "#000000";
  firstAttempt.feedback[0]!.label = "Changed";
  first.runs[0]!.flag_code = "xx";

  const second = await database.getBuildStatsRows(owner, 2_000);
  assert.equal(second.attempts[0]?.colors_by_region["region-1"], "#002395");
  assert.equal(second.attempts[0]?.feedback[0]?.label, "Left");
  assert.equal(second.runs[0]?.flag_code, "fr");
});

test("memory Build Stats reader rejects unsafe snapshot times", async () => {
  const database = getDatabase();
  for (const snapshotAt of [
    -1,
    1.5,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    await assert.rejects(
      () => database.getBuildStatsRows("build-stats-owner", snapshotAt),
      DatabaseValidationError,
    );
  }
  assert.deepEqual(
    await database.getBuildStatsRows("build-stats-owner", 0),
    { runs: [], attempts: [] },
  );
});

test("Supabase Build Stats reader uses one versioned RPC and normalizes deterministic order", async () => {
  const owner = "build-stats-owner";
  const snapshotAt = 2_000;
  const runA = runFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    sessionId: owner,
    status: "won",
    completedAt: 1_999,
  });
  const runB = runFixture({
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    sessionId: owner,
    status: "failed",
    completedAt: 2_000,
  });
  const attemptA = attemptFixture(runA.id, "11111111-1111-4111-8111-111111111111");
  const attemptB = attemptFixture(runB.id, "22222222-2222-4222-8222-222222222222");
  const calls: Array<{ name: string; input: Record<string, unknown> }> = [];
  const database = supabaseWithRpc(async (name, input) => {
    calls.push({ name, input });
    return {
      data: {
        version: 1,
        snapshot_at: snapshotAt,
        runs: [snapshotRun(runA), snapshotRun(runB)],
        attempts: [snapshotAttempt(attemptB), snapshotAttempt(attemptA)],
      },
      error: null,
    };
  });

  const result = await database.getBuildStatsRows(owner, snapshotAt);

  assert.deepEqual(calls, [{
    name: "get_build_stats_snapshot_v1",
    input: { p_session_id: owner, p_snapshot_at: snapshotAt },
  }]);
  assert.deepEqual(result.runs.map((run) => run.id), [runB.id, runA.id]);
  assert.deepEqual(result.attempts.map((attempt) => attempt.run_id), [runA.id, runB.id]);
  assert.equal("session_id" in (result.runs[0] ?? {}), false);
  assert.equal("growth_steps_awarded" in (result.runs[0] ?? {}), false);
});

test("Supabase Build Stats reader fails closed on malformed or unscoped RPC snapshots", async () => {
  const snapshotAt = 2_000;
  const run = runFixture({
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    sessionId: "build-stats-owner",
    status: "won",
    completedAt: snapshotAt,
  });
  const validRun = snapshotRun(run);
  const validAttempt = snapshotAttempt(
    attemptFixture(run.id, "11111111-1111-4111-8111-111111111111"),
  );
  const invalidResponses = [
    null,
    { version: 2, snapshot_at: snapshotAt, runs: [], attempts: [] },
    { version: "1", snapshot_at: snapshotAt, runs: [], attempts: [] },
    { version: 1, snapshot_at: snapshotAt - 1, runs: [], attempts: [] },
    { version: 1, snapshot_at: String(snapshotAt), runs: [], attempts: [] },
    { version: 1, snapshot_at: snapshotAt, runs: null, attempts: [] },
    { version: 1, snapshot_at: snapshotAt, runs: [null], attempts: [] },
    {
      version: 1,
      snapshot_at: snapshotAt,
      runs: [validRun],
      attempts: [{ ...validAttempt, run_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb" }],
    },
  ];

  for (const data of invalidResponses) {
    const database = supabaseWithRpc(async () => ({ data, error: null }));
    await assert.rejects(
      () => database.getBuildStatsRows("build-stats-owner", snapshotAt),
      DatabaseValidationError,
    );
  }
});

test("Build Stats snapshot RPC is stable, owner-scoped, and service-role-only", () => {
  const indexMigration = readFileSync(
    `${process.cwd()}/supabase/migrations/202607180004_build_stats.sql`,
    "utf8",
  );
  const migration = readFileSync(
    `${process.cwd()}/supabase/migrations/202607180005_build_stats_snapshot_rpc.sql`,
    "utf8",
  );

  assert.match(migration, /create or replace function public\.get_build_stats_snapshot_v1\(/i);
  assert.match(migration, /language plpgsql\s+stable\s+security definer/i);
  assert.match(migration, /set search_path = pg_catalog, public, pg_temp/i);
  assert.match(migration, /p_snapshot_at > 9007199254740991/i);
  assert.match(migration, /where run_row\.session_id = p_session_id/i);
  assert.match(migration, /join scoped_runs run_row on run_row\.id = attempt_row\.run_id/i);
  assert.match(migration, /from public, anon, authenticated/i);
  assert.match(migration, /to service_role/i);
  assert.doesNotMatch(migration, /grant execute[\s\S]*to (?:anon|authenticated)/i);
  assert.doesNotMatch(migration, /to_jsonb\s*\(/i);
  assert.doesNotMatch(migration, /'session_id'\s*,|'growth_/i);
  assert.doesNotMatch(indexMigration, /^\s*(?:begin|commit)\s*;/im);
  assert.doesNotMatch(migration, /^\s*(?:begin|commit)\s*;/im);
});
