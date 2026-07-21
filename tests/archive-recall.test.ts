import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import { recallRoundsForSeed } from "@/lib/recall-mode";
import { confirmAccountMerge, createRecoveryProfile, previewAccountMerge } from "@/server/account-service";
import { getArchiveList, unlockArchiveDay } from "@/server/archive-service";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type RecallRunInsert,
} from "@/server/db";
import { processGrowthPlay, getGrowthState } from "@/server/growth-service";
import { getRecallAnalysis } from "@/server/recall-analysis-service";
import { getRecallRanking } from "@/server/recall-ranking-service";
import {
  createRecallRun,
  getArchiveRecallState,
  RecallServiceError,
  selectRecallRoundTemplate,
  startRecallRound,
  submitRecallRound,
} from "@/server/recall-service";
import { createRecallShare, getPublicRecallShare } from "@/server/recall-share-service";
import { getRecallStatsPage } from "@/server/stats-service";
import type { RecallRunResponse } from "@/types/api";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "archive-recall-unit-test-secret-32-characters";

after(() => resetDatabaseForTests());

async function earnArchiveKey(sessionId: string, now: Date) {
  for (let index = 0; index < 5; index += 1) {
    await processGrowthPlay(sessionId, {
      sourceKey: `archive-recall-key:${sessionId}:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: now.toISOString().slice(0, 10),
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
    }, new Date(now.getTime() + index));
  }
}

async function completeRecall(sessionId: string, initial: RecallRunResponse) {
  let state = initial;
  for (let roundIndex = 1; roundIndex <= 3; roundIndex += 1) {
    const round = state.run.rounds[roundIndex - 1];
    assert.ok(round?.flashEndsAt);
    assert.ok(round.flashTarget);
    const answerAt = new Date(round.flashEndsAt);
    state = await selectRecallRoundTemplate(
      sessionId,
      state.run.id,
      roundIndex,
      round.flashTarget.templateId,
      answerAt,
    );
    state = await submitRecallRound(
      sessionId,
      state.run.id,
      roundIndex,
      round.flashTarget.colorsByRegion,
      new Date(answerAt.getTime() + 1_000),
    );
    if (roundIndex < 3) {
      state = await startRecallRound(
        sessionId,
        state.run.id,
        roundIndex + 1,
        new Date(answerAt.getTime() + 1_100),
      );
    }
  }
  return state;
}

function tokenFromUrl(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1) ?? "";
}

async function insertActiveArchiveRecall(
  sessionId: string,
  id: string,
  dateKey: string,
  createdAt: number,
) {
  const run: RecallRunInsert = {
    id,
    session_id: sessionId,
    date_key: dateKey,
    mode: "archive",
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
    created_at: createdAt,
    updated_at: createdAt,
    completed_at: null,
  };
  await getDatabase().insertRecallRun(run, []);
}

test("Archive Recall requires a permanent unlock and creates one date-bound deterministic run", async () => {
  const owner = "6bf134ea-b17e-4d4d-a740-7826673d4e45";
  const now = new Date("2026-07-19T10:00:00.000Z");
  const dateKey = "2026-07-14";
  await ensureSession(owner);

  await assert.rejects(
    () => getArchiveRecallState(owner, dateKey, now),
    (error) => error instanceof RecallServiceError && error.code === "ARCHIVE_NOT_UNLOCKED",
  );
  await assert.rejects(
    () => createRecallRun(owner, "archive", now, undefined, undefined, dateKey),
    (error) => error instanceof RecallServiceError && error.code === "ARCHIVE_NOT_UNLOCKED",
  );

  await earnArchiveKey(owner, now);
  await unlockArchiveDay(owner, dateKey, randomUUID(), now);
  const before = await getGrowthState(owner, now);
  const emptyState = await getArchiveRecallState(owner, dateKey, now);
  assert.equal(emptyState.run, null);

  const created = await createRecallRun(owner, "archive", now, undefined, undefined, dateKey);
  assert.equal(created.run.mode, "archive");
  assert.equal(created.run.dateKey, dateKey);
  assert.equal(created.run.streak, 0);
  const storedRounds = await getDatabase().listRecallRounds(created.run.id);
  assert.deepEqual(
    storedRounds.map((round) => round.flag_code),
    recallRoundsForSeed(`daily:${dateKey}`).map((round) => round.flag.code),
  );

  const retry = await createRecallRun(owner, "archive", new Date(now.getTime() + 1), undefined, undefined, dateKey);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.run.id, created.run.id);
  assert.deepEqual((await getGrowthState(owner, now)).progress, before.progress);
  assert.equal(
    (await getArchiveList(owner, {}, now)).history.find((day) => day.dateKey === dateKey)?.recallStatus,
    "active",
  );
});

test("completed Archive Recall enters private Recall analysis and sharing with zero reward or Daily effects", async () => {
  const owner = "753dce1e-e33c-4e1b-81bc-13bca23f72fd";
  const now = new Date("2026-07-19T11:00:00.000Z");
  const dateKey = "2026-07-13";
  await ensureSession(owner);
  await earnArchiveKey(owner, now);
  await unlockArchiveDay(owner, dateKey, randomUUID(), now);
  const before = await getGrowthState(owner, now);

  const created = await createRecallRun(owner, "archive", now, undefined, undefined, dateKey);
  const completed = await completeRecall(owner, created);
  const completedAt = new Date(Date.parse(completed.run.completedAt ?? now.toISOString()) + 1_000);
  assert.equal(completed.run.status, "completed");
  assert.equal(completed.run.totalPoints, 450);
  assert.equal(completed.run.streak, 0);
  assert.equal(completed.run.growthAward, null);
  assert.deepEqual((await getGrowthState(owner, completedAt)).progress, before.progress);

  const stored = await getDatabase().findRecallRun(owner, completed.run.id);
  assert.equal(stored?.growth_steps_awarded, 0);
  assert.equal(stored?.growth_reason, "archive_no_growth");
  assert.ok(stored?.growth_processed_at);

  const allStats = await getRecallStatsPage(owner, "all", completedAt);
  const archiveStats = await getRecallStatsPage(owner, "archive", completedAt);
  const dailyStats = await getRecallStatsPage(owner, "daily", completedAt);
  assert.equal(allStats.dashboard.overview.completedRuns, 1);
  assert.equal(archiveStats.dashboard.overview.completedRuns, 1);
  assert.equal(dailyStats.dashboard.overview.completedRuns, 0);
  assert.equal(allStats.dashboard.overview.currentDailyStreak, 0);

  const analysis = await getRecallAnalysis(owner, { mode: "archive" }, completedAt);
  assert.equal(analysis.summary.analyzedRuns, 1);
  assert.equal(analysis.history[0]?.mode, "archive");
  assert.equal(analysis.history[0]?.dateKey, dateKey);
  assert.equal((await getRecallRanking(owner, "today", completedAt)).participantCount, 0);

  const share = await createRecallShare(owner, completed.run.id, "https://vexle.org", completedAt);
  assert.equal(share.share.card.mode, "archive");
  assert.equal(share.share.card.dateKey, dateKey);
  assert.equal(share.share.card.spoilerHidden, false);
  assert.ok(share.share.card.rounds.every((round) => Boolean(round.country)));
  assert.deepEqual(
    (await getPublicRecallShare(tokenFromUrl(share.share.url), completedAt)).share,
    share.share.card,
  );
  assert.equal(
    (await getArchiveList(owner, {}, completedAt)).history.find((day) => day.dateKey === dateKey)?.recallStatus,
    "completed",
  );
  assert.deepEqual((await getGrowthState(owner, completedAt)).progress, before.progress);
});

test("account merge keeps the destination Archive Recall for a duplicate date and moves unique history", async () => {
  const target = "a61268fb-d39a-4a21-b4f0-65019fe76e11";
  const source = "27d8f875-8226-43fa-9dc5-e0f16a33b663";
  const now = new Date("2026-07-19T12:00:00.000Z");
  await ensureSession(target);
  await ensureSession(source);
  await insertActiveArchiveRecall(target, "38a30b4c-e96b-4a06-8134-e71131ec584a", "2026-07-12", now.getTime());
  await insertActiveArchiveRecall(source, "a9b5411c-47f3-4ff5-8f1f-b4d39ad05886", "2026-07-12", now.getTime() + 1);
  await insertActiveArchiveRecall(source, "dff16025-509e-49ce-9c9e-9f827e491ef6", "2026-07-11", now.getTime() + 2);

  const profile = await createRecoveryProfile(target, now);
  const preview = await previewAccountMerge(source, profile.recoveryCode, now);
  assert.equal(preview.conflicts.archiveRecallRuns, 1);
  assert.equal(preview.source.recallRuns, 2);
  assert.equal(preview.destination.recallRuns, 1);
  assert.equal(preview.combined.recallRuns, 2);

  const merged = await confirmAccountMerge(source, preview.mergeToken, now);
  assert.equal(merged.merge.conflicts.archiveRecallRuns, 1);
  assert.equal(merged.data.recallRuns, 2);
  assert.equal(
    (await getDatabase().findArchiveRecallRun(target, "2026-07-12"))?.id,
    "38a30b4c-e96b-4a06-8134-e71131ec584a",
  );
  assert.equal(
    (await getDatabase().findArchiveRecallRun(target, "2026-07-11"))?.id,
    "dff16025-509e-49ce-9c9e-9f827e491ef6",
  );
  assert.equal(
    await getDatabase().findRecallRun(target, "a9b5411c-47f3-4ff5-8f1f-b4d39ad05886"),
    undefined,
  );
});
