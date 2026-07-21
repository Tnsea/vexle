import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { buildTemplateForPattern, targetBuildColors } from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { confirmAccountMerge, createRecoveryProfile, previewAccountMerge } from "@/server/account-service";
import { getArchiveList, unlockArchiveDay } from "@/server/archive-service";
import {
  BuildServiceError,
  createBuildRun,
  getArchiveBuildState,
  getBuildRun,
  submitBuildAttempt,
} from "@/server/build-service";
import { getBuildStatsPage } from "@/server/build-stats-service";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type BuildRunInsert,
} from "@/server/db";
import { getGrowthState, processGrowthPlay } from "@/server/growth-service";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "archive-build-unit-test-secret-32-characters";

after(() => resetDatabaseForTests());

async function earnArchiveKey(sessionId: string, now: Date) {
  for (let index = 0; index < 5; index += 1) {
    await processGrowthPlay(sessionId, {
      sourceKey: `archive-build-key:${sessionId}:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: now.toISOString().slice(0, 10),
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
    }, new Date(now.getTime() + index));
  }
}

async function insertActiveArchiveBuild(
  sessionId: string,
  id: string,
  dateKey: string,
  flagCode: string,
  createdAt: number,
) {
  const flag = findFlag(flagCode);
  assert.ok(flag);
  const provenance = currentFlagModelProvenance(flag);
  const run: BuildRunInsert = {
    id,
    session_id: sessionId,
    puzzle_id: `archive:${dateKey}:${flag.code}`,
    date_key: dateKey,
    mode: "archive",
    pack_key: null,
    flag_code: flag.code,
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
  await getDatabase().insertBuildRun(run);
}

test("Historical Build state is pure, requires the saved date unlock, and creates one canonical run", async () => {
  const owner = "4d606ca7-a700-4471-9401-2fe7323f5c0f";
  const now = new Date("2026-07-19T13:00:00.000Z");
  const dateKey = "2026-07-14";
  await ensureSession(owner);

  await assert.rejects(
    () => getArchiveBuildState(owner, dateKey, now),
    (error) => error instanceof BuildServiceError && error.code === "ARCHIVE_NOT_UNLOCKED",
  );
  await assert.rejects(
    () => createBuildRun(owner, "archive", undefined, now, randomUUID(), dateKey),
    (error) => error instanceof BuildServiceError && error.code === "ARCHIVE_NOT_UNLOCKED",
  );

  await earnArchiveKey(owner, now);
  await unlockArchiveDay(owner, dateKey, randomUUID(), now);
  const before = await getGrowthState(owner, now);
  const empty = await getArchiveBuildState(owner, dateKey, now);
  assert.equal(empty.run, null);
  assert.equal(await getDatabase().findArchiveBuildRun(owner, dateKey), undefined);

  const created = await createBuildRun(owner, "archive", undefined, now, randomUUID(), dateKey);
  assert.equal(created.run.mode, "archive");
  assert.equal(created.run.dateKey, dateKey);
  assert.equal(created.run.puzzleId, empty.puzzle.id);
  assert.equal(created.run.answer, null);
  assert.equal(created.run.packKey, null);
  assert.equal(created.run.packContentVersion, null);

  const retry = await createBuildRun(
    owner,
    "archive",
    undefined,
    new Date(now.getTime() + 1),
    randomUUID(),
    dateKey,
  );
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.run.id, created.run.id);
  assert.deepEqual((await getGrowthState(owner, now)).progress, before.progress);
  assert.equal(
    (await getArchiveList(owner, {}, now)).history.find((day) => day.dateKey === dateKey)?.buildStatus,
    "active",
  );
});

test("completed Historical Build enters private Archive Stats and writes only a zero-growth terminal marker", async () => {
  const owner = "5d92b389-028a-4ffc-a4b2-0e293aac1dfa";
  const now = new Date("2026-07-19T14:00:00.000Z");
  const dateKey = "2026-07-13";
  await ensureSession(owner);
  await earnArchiveKey(owner, now);
  await unlockArchiveDay(owner, dateKey, randomUUID(), now);
  const before = await getGrowthState(owner, now);
  const state = await getArchiveBuildState(owner, dateKey, now);
  const flag = findFlag(state.puzzle.flagCode);
  assert.ok(flag);

  const created = await createBuildRun(owner, "archive", undefined, now, randomUUID(), dateKey);
  const completedAt = new Date(now.getTime() + 1_000);
  const completed = await submitBuildAttempt(owner, created.run.id, {
    clientAttemptId: randomUUID(),
    templateId: buildTemplateForPattern(flag.pattern),
    colorsByRegion: targetBuildColors(flag.pattern),
  }, completedAt);

  assert.equal(completed.run.status, "won");
  assert.equal(completed.run.attemptsUsed, 1);
  assert.equal(completed.run.attempts[0]?.score, 100);
  assert.equal(completed.run.growthAward, null);
  assert.equal(completed.run.packProgress, null);
  assert.deepEqual((await getGrowthState(owner, completedAt)).progress, before.progress);

  const stored = await getDatabase().findBuildRun(owner, completed.run.id);
  assert.equal(stored?.growth_steps_awarded, 0);
  assert.equal(stored?.growth_reason, "archive_no_growth");
  assert.ok(stored?.growth_processed_at);

  const allStats = await getBuildStatsPage(owner, "all", new Date(completedAt.getTime() + 1));
  const archiveStats = await getBuildStatsPage(owner, "archive", new Date(completedAt.getTime() + 1));
  const dailyStats = await getBuildStatsPage(owner, "daily", new Date(completedAt.getTime() + 1));
  assert.equal(allStats.dashboard.overview.completedRuns, 1);
  assert.equal(archiveStats.dashboard.overview.completedRuns, 1);
  assert.equal(archiveStats.dashboard.buildModes.find((mode) => mode.key === "archive")?.count, 1);
  assert.equal(dailyStats.dashboard.overview.completedRuns, 0);
  assert.equal(archiveStats.dashboard.weeklyGoal.scope, "archive");
  assert.equal(archiveStats.dashboard.weeklyGoal.targetActiveDays, null);

  const history = await getBuildRun(owner, completed.run.id, new Date(completedAt.getTime() + 2));
  assert.equal(history.run.answer?.templateId, buildTemplateForPattern(flag.pattern));
  assert.equal(
    (await getArchiveList(owner, {}, completedAt)).history.find((day) => day.dateKey === dateKey)?.buildStatus,
    "completed",
  );
  assert.deepEqual((await getGrowthState(owner, completedAt)).progress, before.progress);
});

test("account merge keeps destination Historical Build on a duplicate date and moves unique runs", async () => {
  const target = "ad11f194-4e13-4282-9438-b617ee7b7454";
  const source = "5e7dbac5-a2a4-4d88-8273-a0c4ee7a6468";
  const now = new Date("2026-07-19T15:00:00.000Z");
  await ensureSession(target);
  await ensureSession(source);
  await insertActiveArchiveBuild(target, "6ca0f50f-836d-41ed-9733-8d3506922cfb", "2026-07-12", "fr", now.getTime());
  await insertActiveArchiveBuild(source, "5e855416-df6c-47a7-8f4e-496ed02dc135", "2026-07-12", "fr", now.getTime() + 1);
  await insertActiveArchiveBuild(source, "0d512815-49b0-43a3-bd70-2be9eb2045a2", "2026-07-11", "nl", now.getTime() + 2);

  const profile = await createRecoveryProfile(target, now);
  const preview = await previewAccountMerge(source, profile.recoveryCode, now);
  assert.equal(preview.conflicts.archiveBuildRuns, 1);
  assert.equal(preview.source.buildRuns, 2);
  assert.equal(preview.destination.buildRuns, 1);
  assert.equal(preview.combined.buildRuns, 2);

  const merged = await confirmAccountMerge(source, preview.mergeToken, now);
  assert.equal(merged.merge.conflicts.archiveBuildRuns, 1);
  assert.equal(merged.data.buildRuns, 2);
  assert.equal(
    (await getDatabase().findArchiveBuildRun(target, "2026-07-12"))?.id,
    "6ca0f50f-836d-41ed-9733-8d3506922cfb",
  );
  assert.equal(
    (await getDatabase().findArchiveBuildRun(target, "2026-07-11"))?.id,
    "0d512815-49b0-43a3-bd70-2be9eb2045a2",
  );
  assert.equal(
    await getDatabase().findBuildRun(target, "5e855416-df6c-47a7-8f4e-496ed02dc135"),
    undefined,
  );
});
