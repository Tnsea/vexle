import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import {
  buildTemplateForPattern,
  evaluateBuild,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  getBuildStatsHistory,
  getBuildStatsPage,
  BuildStatsServiceError,
} from "@/server/build-stats-service";
import {
  getDatabase,
  resetDatabaseForTests,
  type BuildAttemptInsert,
  type BuildRunInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";
const flag = findFlag("fr")!;
const provenance = currentFlagModelProvenance(flag);

afterEach(() => resetDatabaseForTests());

async function insertWin(input: {
  sessionId: string;
  id: string;
  completedAt: number;
  mode?: "daily" | "practice" | "pack";
  attemptsUsed?: number;
}) {
  const database = getDatabase();
  const mode = input.mode ?? "practice";
  const attemptsUsed = input.attemptsUsed ?? 1;
  const dateKey = mode === "daily" ? new Date(input.completedAt).toISOString().slice(0, 10) : null;
  const packKey = mode === "pack" ? "open-flag-foundations" : null;
  const run: BuildRunInsert = {
    id: input.id,
    session_id: input.sessionId,
    puzzle_id: mode === "daily"
      ? `daily:${dateKey}:fr`
      : mode === "practice"
        ? "practice:fr"
        : `pack:${packKey}:1:fr`,
    date_key: dateKey,
    mode,
    pack_key: packKey,
    flag_code: "fr",
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    pack_content_version: mode === "pack" ? "pack-content-v2" : null,
    rules_version: "classic-build-v1",
    status: "won",
    attempts_used: attemptsUsed,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: input.completedAt - attemptsUsed * 1_000,
    updated_at: input.completedAt,
    completed_at: input.completedAt,
  };
  await database.insertBuildRun(run);
  for (let index = 1; index <= attemptsUsed; index += 1) {
    const isFinal = index === attemptsUsed;
    const templateId = isFinal ? buildTemplateForPattern(flag.pattern) : "horizontal-3";
    const colors = isFinal
      ? targetBuildColors(flag.pattern)
      : { "region-1": "#111111", "region-2": "#111111", "region-3": "#111111" };
    const result = evaluateBuild(flag.pattern, templateId, colors);
    const attempt: BuildAttemptInsert = {
      id: `${input.id}-attempt-${index}`,
      run_id: input.id,
      attempt_index: index,
      template_id: templateId,
      colors_by_region: colors,
      score: result.score,
      shape_correct: result.shapeCorrect,
      feedback: result.feedback,
      submitted_at: run.created_at + index * 1_000,
    };
    await database.insertBuildAttempt(attempt);
  }
}

test("Build Stats service is owner-scoped, mode-discriminated, and read-only", async () => {
  const database = getDatabase();
  const now = new Date("2026-07-17T12:00:00.000Z");
  await database.ensureSession("owner", now.getTime());
  await database.ensureSession("stranger", now.getTime());
  await insertWin({ sessionId: "owner", id: "owner-practice", completedAt: now.getTime() - 5_000, attemptsUsed: 2 });
  await insertWin({ sessionId: "owner", id: "owner-pack", completedAt: now.getTime() - 4_000, mode: "pack" });
  await insertWin({ sessionId: "stranger", id: "stranger-practice", completedAt: now.getTime() - 3_000 });

  const beforeGrowth = await database.getGrowthProgress("owner");
  const all = await getBuildStatsPage("owner", "all", now);
  const packs = await getBuildStatsPage("owner", "packs", now);
  const afterGrowth = await database.getGrowthProgress("owner");

  assert.equal(all.dashboard.kind, "build");
  assert.equal(all.dashboard.overview.completedRuns, 2);
  assert.equal(all.dashboard.overview.wins, 2);
  assert.equal(all.dashboard.overview.averageAttempts, 1.5);
  assert.equal(packs.dashboard.overview.completedRuns, 1);
  assert.equal(all.dashboard.modes.find((mode) => mode.key === "build")?.count, 2);
  assert.equal(all.dashboard.modes.find((mode) => mode.key === "recall")?.count, 0);
  assert.deepEqual(afterGrowth, beforeGrowth);
});

test("private Build history is stably paginated and exposes no internal identifiers", async () => {
  const database = getDatabase();
  const now = new Date("2026-07-17T12:00:00.000Z");
  await database.ensureSession("owner", now.getTime());
  for (let index = 0; index < 5; index += 1) {
    await insertWin({
      sessionId: "owner",
      id: `run-${index}`,
      completedAt: now.getTime() - index * 10_000,
      attemptsUsed: (index % 3) + 1,
    });
  }

  const first = await getBuildStatsHistory("owner", { mode: "all", limit: 2 }, now);
  assert.equal(first.history.length, 2);
  assert.equal(first.pagination.total, 5);
  assert.equal(first.pagination.hasMore, true);
  assert.ok(first.pagination.nextCursor);
  const second = await getBuildStatsHistory("owner", {
    mode: "all",
    limit: 2,
    cursor: first.pagination.nextCursor!,
  }, now);
  assert.equal(second.history.length, 2);
  assert.notDeepEqual(second.history, first.history);
  const serialized = JSON.stringify(first);
  for (const forbidden of ["session_id", "run_id", "canonical_asset_hash", "colors_by_region", "growth_reason"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
  assert.equal("id" in (first.history[0] ?? {}), false);

  await assert.rejects(
    () => getBuildStatsHistory("stranger", {
      mode: "all",
      limit: 2,
      cursor: first.pagination.nextCursor!,
    }, now),
    (error: unknown) => error instanceof BuildStatsServiceError && error.code === "INVALID_BUILD_STATS_CURSOR",
  );
  assert.equal((await database.getBuildStatsRows("stranger", now.getTime())).runs.length, 0);
});

test("history cursors fail closed when the scoped source changes or the signature is tampered", async () => {
  const database = getDatabase();
  const now = new Date("2026-07-17T12:00:00.000Z");
  await database.ensureSession("owner", now.getTime());
  for (let index = 0; index < 3; index += 1) {
    await insertWin({ sessionId: "owner", id: `base-${index}`, completedAt: now.getTime() - 20_000 - index * 1_000 });
  }
  const first = await getBuildStatsHistory("owner", { limit: 1 }, now);
  const cursor = first.pagination.nextCursor!;
  await assert.rejects(
    () => getBuildStatsHistory("owner", { limit: 1, cursor: `${cursor.slice(0, -1)}x` }, now),
    (error: unknown) => error instanceof BuildStatsServiceError && error.code === "INVALID_BUILD_STATS_CURSOR",
  );

  await insertWin({ sessionId: "owner", id: "late-insert", completedAt: now.getTime() - 10_000 });
  await assert.rejects(
    () => getBuildStatsHistory("owner", { limit: 1, cursor }, now),
    (error: unknown) => error instanceof BuildStatsServiceError && error.code === "INVALID_BUILD_STATS_CURSOR",
  );
});

test("history source binding ignores other owners, other scopes, active runs, and post-snapshot completions", async () => {
  const database = getDatabase();
  const now = new Date("2026-07-17T12:00:00.000Z");
  await database.ensureSession("owner", now.getTime());
  await database.ensureSession("stranger", now.getTime());
  for (let index = 0; index < 3; index += 1) {
    await insertWin({
      sessionId: "owner",
      id: `pack-${index}`,
      completedAt: now.getTime() - 20_000 - index * 1_000,
      mode: "pack",
    });
  }
  const first = await getBuildStatsHistory("owner", { mode: "packs", limit: 1 }, now);
  const cursor = first.pagination.nextCursor!;

  await insertWin({
    sessionId: "owner",
    id: "other-scope",
    completedAt: now.getTime() - 10_000,
    mode: "practice",
  });
  await insertWin({
    sessionId: "stranger",
    id: "other-owner",
    completedAt: now.getTime() - 9_000,
    mode: "pack",
  });
  await database.insertBuildRun({
    ...runFixtureForActive("active-run", "owner", now.getTime() - 8_000),
  });
  await insertWin({
    sessionId: "owner",
    id: "post-snapshot",
    completedAt: now.getTime() + 1,
    mode: "pack",
  });

  const second = await getBuildStatsHistory("owner", {
    mode: "packs",
    limit: 1,
    cursor,
  }, new Date(now.getTime() + 1_000));
  assert.equal(second.history.length, 1);
  assert.equal(second.pagination.total, 3);
});

test("history source binding invalidates when any scoped raw attempt changes", async () => {
  const database = getDatabase();
  const now = new Date("2026-07-17T12:00:00.000Z");
  await database.ensureSession("owner", now.getTime());
  for (let index = 0; index < 2; index += 1) {
    await insertWin({
      sessionId: "owner",
      id: `attempt-source-${index}`,
      completedAt: now.getTime() - 20_000 - index * 1_000,
    });
  }
  const first = await getBuildStatsHistory("owner", { limit: 1 }, now);
  const cursor = first.pagination.nextCursor!;
  const extra = evaluateBuild(
    flag.pattern,
    buildTemplateForPattern(flag.pattern),
    targetBuildColors(flag.pattern),
  );
  await database.insertBuildAttempt({
    id: "extra-attempt",
    run_id: "attempt-source-0",
    attempt_index: 2,
    template_id: buildTemplateForPattern(flag.pattern),
    colors_by_region: targetBuildColors(flag.pattern),
    score: extra.score,
    shape_correct: extra.shapeCorrect,
    feedback: extra.feedback,
    submitted_at: now.getTime() - 19_999,
  });

  await assert.rejects(
    () => getBuildStatsHistory("owner", { limit: 1, cursor }, now),
    (error: unknown) => error instanceof BuildStatsServiceError && error.code === "INVALID_BUILD_STATS_CURSOR",
  );
});

function runFixtureForActive(id: string, sessionId: string, createdAt: number): BuildRunInsert {
  return {
    id,
    session_id: sessionId,
    puzzle_id: "practice:fr",
    date_key: null,
    mode: "practice",
    pack_key: null,
    flag_code: "fr",
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    pack_content_version: null,
    rules_version: "classic-build-v1",
    status: "active",
    attempts_used: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: createdAt,
    updated_at: createdAt,
    completed_at: null,
  };
}
