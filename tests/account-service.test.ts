import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import {
  confirmAccountMerge,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  getAccountState,
  previewAccountMerge,
  revokeRecoveryDevice,
  rotateRecoveryCode,
} from "@/server/account-service";
import { buildTemplateForPattern, evaluateBuild, targetBuildColors } from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { getBuildStatsPage } from "@/server/build-stats-service";
import { getGallery, setGalleryItemVisibility } from "@/server/collection-service";
import { ensureSession, getDatabase, resetDatabaseForTests, type BuildRunInsert } from "@/server/db";
import { processGrowthPlay } from "@/server/growth-service";

process.env.VEXLE_USE_MEMORY_DB = "1";

afterEach(() => resetDatabaseForTests());

async function insertResult(
  sessionId: string,
  input: {
    puzzleId: string;
    mode: "daily" | "practice" | "pack" | "archive";
    dateKey?: string;
    flagCode: string;
    score: number;
    packKey?: string;
    packPosition?: number;
    createdAt: number;
  },
) {
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: input.puzzleId,
    date_key: input.dateKey ?? null,
    mode: input.mode,
    pack_key: input.packKey ?? null,
    pack_position: input.packPosition ?? null,
    flag_code: input.flagCode,
    score: input.score,
    algorithm_version: "spatial-colour-v2",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "cG5n",
    created_at: input.createdAt,
  });
}

async function insertBuildWin(
  sessionId: string,
  input: { id: string; mode: "daily" | "practice"; completedAt: number; dateKey?: string },
) {
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const dateKey = input.mode === "daily" ? input.dateKey ?? "2026-01-01" : null;
  const run: BuildRunInsert = {
    id: input.id,
    session_id: sessionId,
    puzzle_id: input.mode === "daily" ? `daily:${dateKey}:fr` : "practice:fr",
    date_key: dateKey,
    mode: input.mode,
    pack_key: null,
    flag_code: "fr",
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    pack_content_version: null,
    rules_version: "classic-build-v1",
    status: "won",
    attempts_used: 1,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: input.completedAt - 1_000,
    updated_at: input.completedAt,
    completed_at: input.completedAt,
  };
  const templateId = buildTemplateForPattern(flag.pattern);
  const colors = targetBuildColors(flag.pattern);
  const evaluated = evaluateBuild(flag.pattern, templateId, colors);
  await getDatabase().insertBuildRun(run);
  await getDatabase().insertBuildAttempt({
    id: `${input.id}-attempt-1`,
    run_id: input.id,
    attempt_index: 1,
    template_id: templateId,
    colors_by_region: colors,
    score: evaluated.score,
    shape_correct: evaluated.shapeCorrect,
    feedback: evaluated.feedback,
    submitted_at: input.completedAt,
  });
}

test("a recovery profile is opt-in, returns its secret once, and keeps anonymous play data", async () => {
  const sessionId = "01111111-1111-4111-8111-111111111111";
  const now = new Date("2026-07-17T08:00:00.000Z");
  await ensureSession(sessionId);
  await insertResult(sessionId, {
    puzzleId: "daily:2026-07-17:nl",
    mode: "daily",
    dateKey: "2026-07-17",
    flagCode: "nl",
    score: 88,
    createdAt: now.getTime(),
  });

  const created = await createRecoveryProfile(sessionId, now);
  assert.match(created.recoveryCode, /^(?:[A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);
  assert.equal(created.account?.identityMethod, "recovery");
  assert.equal(created.account?.linkedDevices, 1);
  assert.equal(created.account?.oauthAvailable, false);
  assert.equal(created.account?.rankingVisible, false);
  assert.equal(created.account?.recallRankingVisible, false);
  assert.equal(created.data.results.daily, 1);

  const restored = await getAccountState(sessionId, now);
  assert.equal("recoveryCode" in restored, false);
  assert.match(restored.account?.recoveryCodeHint ?? "", /^••••-[A-Z2-9]{4}$/);
  assert.equal(await getDatabase().resolveSessionId(sessionId), sessionId);
});

test("account view and export expose the independent Recall ranking choice", async () => {
  const sessionId = "09999999-9999-4999-8999-999999999999";
  const now = new Date("2026-07-17T08:30:00.000Z");
  await ensureSession(sessionId);
  await getDatabase().updateRankingProfile(sessionId, {
    display_name: "Independent Player",
    display_name_key: "independent player",
    ranking_visible: true,
  });
  await getDatabase().updateRecallRankingProfile(sessionId, {
    display_name: "Independent Player",
    display_name_key: "independent player",
    recall_ranking_visible: false,
  });

  const created = await createRecoveryProfile(sessionId, now);
  assert.equal(created.account?.publicDisplayName, "Independent Player");
  assert.equal(created.account?.rankingVisible, true);
  assert.equal(created.account?.recallRankingVisible, false);

  await getDatabase().updateRecallRankingProfile(sessionId, {
    display_name: "Independent Player",
    display_name_key: "independent player",
    recall_ranking_visible: true,
  });
  const state = await getAccountState(sessionId, now);
  assert.equal(state.account?.rankingVisible, true);
  assert.equal(state.account?.recallRankingVisible, true);

  const exported = await exportRecoveryAccount(sessionId, now);
  assert.equal(exported.account.rankingVisible, true);
  assert.equal(exported.account.recallRankingVisible, true);
  assert.deepEqual(exported.data.publicProfile, {
    displayName: "Independent Player",
    rankingVisible: true,
    recallRankingVisible: true,
  });
});

test("account merge keeps destination ranking settings and resets source Recall consent", async () => {
  const targetSession = "0aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const sourceSession = "0bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  const now = new Date("2026-07-17T08:45:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);

  await getDatabase().updateRankingProfile(targetSession, {
    display_name: "Destination Player",
    display_name_key: "destination player",
    ranking_visible: true,
  });
  await getDatabase().updateRecallRankingProfile(targetSession, {
    display_name: "Destination Player",
    display_name_key: "destination player",
    recall_ranking_visible: false,
  });
  await getDatabase().updateRecallRankingProfile(sourceSession, {
    display_name: "Source Recall Player",
    display_name_key: "source recall player",
    recall_ranking_visible: true,
  });

  const recovery = await createRecoveryProfile(targetSession, now);
  const preview = await previewAccountMerge(sourceSession, recovery.recoveryCode, now);
  const merged = await confirmAccountMerge(sourceSession, preview.mergeToken, now);

  assert.equal(merged.account?.publicDisplayName, "Destination Player");
  assert.equal(merged.account?.rankingVisible, true);
  assert.equal(merged.account?.recallRankingVisible, false);
  assert.deepEqual(await getDatabase().getRankingProfile(targetSession), {
    display_name: "Destination Player",
    ranking_visible: true,
    recall_ranking_visible: false,
  });
  assert.deepEqual(await getDatabase().getRankingProfile(sourceSession), {
    display_name: null,
    ranking_visible: false,
    recall_ranking_visible: false,
  });

  const linkedSourceState = await getAccountState(sourceSession, now);
  assert.equal(linkedSourceState.account?.publicDisplayName, "Destination Player");
  assert.equal(linkedSourceState.account?.rankingVisible, true);
  assert.equal(linkedSourceState.account?.recallRankingVisible, false);
});

test("merge preview is non-destructive and confirmation preserves authoritative results and collection unions", async () => {
  const targetSession = "02222222-2222-4222-8222-222222222222";
  const sourceSession = "03333333-3333-4333-8333-333333333333";
  const now = new Date("2026-07-17T09:00:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);

  const targetDaily = await insertResult(targetSession, {
    puzzleId: "daily:2026-07-17:nl",
    mode: "daily",
    dateKey: "2026-07-17",
    flagCode: "nl",
    score: 62,
    createdAt: now.getTime(),
  });
  const sourceDaily = await insertResult(sourceSession, {
    puzzleId: "daily:2026-07-17:nl",
    mode: "daily",
    dateKey: "2026-07-17",
    flagCode: "nl",
    score: 99,
    createdAt: now.getTime() + 100,
  });
  await insertResult(sourceSession, {
    puzzleId: "practice:fr",
    mode: "practice",
    flagCode: "fr",
    score: 91,
    createdAt: now.getTime() + 200,
  });
  await processGrowthPlay(targetSession, {
    sourceKey: `draw-result:${targetDaily.id}`,
    sourceType: "daily_draw",
    mode: "daily",
    dateKey: "2026-07-17",
    requestedSteps: 2,
    reason: "counted",
    rollBasisPoints: 9_999,
  }, now);
  await processGrowthPlay(sourceSession, {
    sourceKey: `draw-result:${sourceDaily.id}`,
    sourceType: "daily_draw",
    mode: "daily",
    dateKey: "2026-07-17",
    requestedSteps: 2,
    reason: "counted",
    rollBasisPoints: 9_999,
  }, new Date(now.getTime() + 100));
  await processGrowthPlay(sourceSession, {
    sourceKey: "merge-unique-practice",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-17",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 9_999,
  }, new Date(now.getTime() + 200));

  await getDatabase().recordPackScore({
    sessionId: targetSession,
    packKey: "open-flag-foundations",
    flagCode: "fr",
    score: 70,
    activity: "draw",
    sourceKey: "target-pack-fr",
    stickerThreshold: 85,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    now: now.getTime(),
  });
  await getDatabase().recordPackScore({
    sessionId: sourceSession,
    packKey: "open-flag-foundations",
    flagCode: "fr",
    score: 96,
    activity: "build",
    sourceKey: "source-pack-fr",
    stickerThreshold: 85,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    now: now.getTime() + 100,
  });
  await getDatabase().recordPackScore({
    sessionId: sourceSession,
    packKey: "open-flag-foundations",
    flagCode: "de",
    score: 90,
    activity: "recall",
    sourceKey: "source-pack-de",
    stickerThreshold: 85,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    now: now.getTime() + 200,
  });

  const profile = await createRecoveryProfile(targetSession, now);
  const preview = await previewAccountMerge(sourceSession, profile.recoveryCode, now);
  assert.equal(preview.conflicts.dailyResults, 1);
  assert.equal(preview.conflicts.packFlags, 1);
  assert.equal(preview.source.results.total, 2);
  assert.equal(preview.destination.results.total, 1);
  assert.equal(preview.combined.results.total, 2);
  assert.equal(preview.combined.packFlags, 2);
  assert.equal(preview.combined.stickers, 2);
  assert.equal(preview.combined.totalGrowthSteps, 3);
  assert.ok(await getDatabase().findDailyResult(sourceSession, "2026-07-17"));

  const merged = await confirmAccountMerge(sourceSession, preview.mergeToken, now);
  assert.equal(merged.merge.deduplicated, false);
  assert.equal(merged.account?.linkedDevices, 2);
  assert.equal(merged.data.results.total, 2);
  assert.equal(merged.data.results.daily, 1);
  assert.equal(merged.data.results.practice, 1);
  assert.equal(merged.data.packFlags, 2);
  assert.equal(merged.data.stickers, 2);
  assert.equal(merged.data.totalGrowthSteps, 3);
  assert.equal(await getDatabase().resolveSessionId(sourceSession), targetSession);
  assert.equal((await getDatabase().findDailyResult(targetSession, "2026-07-17"))?.score, 62);
  assert.equal(await getDatabase().findDailyResult(sourceSession, "2026-07-17"), undefined);
  const packRows = await getDatabase().listPackProgress(targetSession, "open-flag-foundations");
  assert.equal(packRows.find((row) => row.flag_code === "fr")?.best_score, 96);
  assert.equal(packRows.find((row) => row.flag_code === "fr")?.sticker_earned_at, now.getTime() + 100);

  const repeated = await confirmAccountMerge(sourceSession, preview.mergeToken, now);
  assert.equal(repeated.merge.deduplicated, true);
  assert.equal(repeated.data.results.total, 2);
});

test("Build Stats follows canonical account merge, export, Daily deduplication, and full deletion", async () => {
  const targetSession = "0ccccccc-cccc-4ccc-8ccc-cccccccccccc";
  const sourceSession = "0ddddddd-dddd-4ddd-8ddd-dddddddddddd";
  const now = new Date("2026-07-17T09:30:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);
  await insertBuildWin(targetSession, {
    id: "target-daily-build",
    mode: "daily",
    dateKey: "2026-01-01",
    completedAt: now.getTime(),
  });
  await insertBuildWin(sourceSession, {
    id: "source-daily-build",
    mode: "daily",
    dateKey: "2026-01-01",
    completedAt: now.getTime() + 100,
  });
  await insertBuildWin(sourceSession, {
    id: "source-practice-build",
    mode: "practice",
    completedAt: now.getTime() + 200,
  });

  const profile = await createRecoveryProfile(targetSession, now);
  const preview = await previewAccountMerge(sourceSession, profile.recoveryCode, now);
  assert.equal(preview.conflicts.dailyBuildRuns, 1);
  assert.equal(preview.source.buildRuns, 2);
  assert.equal(preview.destination.buildRuns, 1);
  assert.equal(preview.combined.buildRuns, 2);
  const merged = await confirmAccountMerge(sourceSession, preview.mergeToken, now);
  assert.equal(merged.data.buildRuns, 2);

  const canonicalSession = await getDatabase().resolveSessionId(sourceSession);
  assert.equal(canonicalSession, targetSession);
  const stats = await getBuildStatsPage(canonicalSession, "all", new Date(now.getTime() + 1_000));
  assert.equal(stats.dashboard.overview.completedRuns, 2);
  assert.equal(stats.dashboard.buildModes.find((mode) => mode.key === "daily")?.count, 1);
  assert.equal(stats.dashboard.buildModes.find((mode) => mode.key === "practice")?.count, 1);
  const exported = await exportRecoveryAccount(sourceSession, new Date(now.getTime() + 1_000));
  assert.equal((exported.data.buildRuns as unknown[]).length, 2);
  assert.equal((exported.data.buildAttempts as unknown[]).length, 2);

  await deleteRecoveryAccount(sourceSession);
  const empty = await getBuildStatsPage(targetSession, "all", new Date(now.getTime() + 2_000));
  assert.equal(empty.dashboard.overview.completedRuns, 0);
  assert.equal((await getDatabase().getBuildStatsRows(targetSession, now.getTime() + 2_000)).attempts.length, 0);
});

test("Gallery visibility follows canonical merge, account export, and account deletion", async () => {
  const targetSession = "0eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
  const sourceSession = "0fffffff-ffff-4fff-8fff-ffffffffffff";
  const now = new Date("2026-07-17T09:45:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);

  const targetDaily = await insertResult(targetSession, {
    puzzleId: "daily:2026-07-17:nl",
    mode: "daily",
    dateKey: "2026-07-17",
    flagCode: "nl",
    score: 68,
    createdAt: now.getTime(),
  });
  const sourceDaily = await insertResult(sourceSession, {
    puzzleId: "daily:2026-07-17:nl",
    mode: "daily",
    dateKey: "2026-07-17",
    flagCode: "nl",
    score: 99,
    createdAt: now.getTime() + 100,
  });
  const sourcePractice = await insertResult(sourceSession, {
    puzzleId: "practice:fr",
    mode: "practice",
    flagCode: "fr",
    score: 91,
    createdAt: now.getTime() + 200,
  });
  await setGalleryItemVisibility(targetSession, targetDaily.id, true, now);
  await setGalleryItemVisibility(
    sourceSession,
    sourcePractice.id,
    true,
    new Date(now.getTime() + 200),
  );

  const recovery = await createRecoveryProfile(targetSession, now);
  const preview = await previewAccountMerge(sourceSession, recovery.recoveryCode, now);
  await confirmAccountMerge(sourceSession, preview.mergeToken, now);

  assert.equal(await getDatabase().findResultById(sourceDaily.id), undefined);
  const hidden = await getGallery(sourceSession, { visibility: "hidden" }, new Date(now.getTime() + 1_000));
  assert.equal(hidden.visibility, "hidden");
  assert.deepEqual(
    new Set(hidden.items.map((item) => item.id)),
    new Set([targetDaily.id, sourcePractice.id]),
  );
  assert.deepEqual(hidden.visibilityCounts, { visible: 0, hidden: 2 });

  const exported = await exportRecoveryAccount(sourceSession, new Date(now.getTime() + 1_000));
  const exportedResults = exported.data.results as Array<Record<string, unknown>>;
  assert.equal(exportedResults.length, 2);
  assert.ok(exportedResults.every((result) => typeof result.gallery_hidden_at === "number"));
  assert.doesNotMatch(JSON.stringify(exportedResults), /session_id|vexle_session/i);

  const deleted = await deleteRecoveryAccount(sourceSession);
  assert.equal(deleted.deletedResults, 2);
  assert.equal(await getDatabase().findResultById(targetDaily.id), undefined);
  assert.equal(await getDatabase().findResultById(sourcePractice.id), undefined);
});

test("merge tokens expire, account exports omit bearer secrets, and deletion covers linked devices", async () => {
  const targetSession = "04444444-4444-4444-8444-444444444444";
  const sourceSession = "05555555-5555-4555-8555-555555555555";
  const now = new Date("2026-07-17T10:00:00.000Z");
  await ensureSession(targetSession);
  await ensureSession(sourceSession);
  await insertResult(sourceSession, {
    puzzleId: "practice:de",
    mode: "practice",
    flagCode: "de",
    score: 77,
    createdAt: now.getTime(),
  });
  const profile = await createRecoveryProfile(targetSession, now);
  const expired = await previewAccountMerge(sourceSession, profile.recoveryCode, now);
  await assert.rejects(
    () => confirmAccountMerge(sourceSession, expired.mergeToken, new Date(now.getTime() + 10 * 60_000 + 1)),
    (error: unknown) =>
      error instanceof Error &&
      "code" in error &&
      error.code === "MERGE_PREVIEW_EXPIRED",
  );

  const superseded = await previewAccountMerge(sourceSession, profile.recoveryCode, new Date(now.getTime() + 1));
  const fresh = await previewAccountMerge(sourceSession, profile.recoveryCode, new Date(now.getTime() + 2));
  await assert.rejects(
    () => confirmAccountMerge(sourceSession, superseded.mergeToken, new Date(now.getTime() + 3)),
    (error: unknown) =>
      error instanceof Error &&
      "code" in error &&
      error.code === "MERGE_TOKEN_INVALID",
  );
  await confirmAccountMerge(sourceSession, fresh.mergeToken, new Date(now.getTime() + 4));
  const exported = await exportRecoveryAccount(sourceSession, new Date(now.getTime() + 3));
  const serialized = JSON.stringify(exported);
  assert.equal(exported.version, "account-export-v2");
  assert.equal(exported.summary.results.practice, 1);
  assert.doesNotMatch(serialized, /recovery_code|mergeToken|session_id|vexle_session/i);

  const deleted = await deleteRecoveryAccount(sourceSession);
  assert.equal(deleted.deletedDevices, 2);
  assert.equal(deleted.deletedResults, 1);
  assert.equal((await getAccountState(sourceSession, now)).account, null);
  assert.equal((await getAccountState(targetSession, now)).data.results.total, 0);
});

test("recovery code rotation invalidates old previews and linked browsers can be revoked individually", async () => {
  const primarySession = "06666666-6666-4666-8666-666666666666";
  const linkedSession = "07777777-7777-4777-8777-777777777777";
  const pendingSession = "08888888-8888-4888-8888-888888888888";
  const now = new Date("2026-07-17T11:00:00.000Z");
  await ensureSession(primarySession);
  await ensureSession(linkedSession);
  await ensureSession(pendingSession);
  await insertResult(primarySession, {
    puzzleId: "practice:fr",
    mode: "practice",
    flagCode: "fr",
    score: 93,
    createdAt: now.getTime(),
  });

  const created = await createRecoveryProfile(primarySession, now);
  const linkedPreview = await previewAccountMerge(linkedSession, created.recoveryCode, now);
  await confirmAccountMerge(linkedSession, linkedPreview.mergeToken, now);

  const initialState = await getAccountState(primarySession, now);
  assert.equal(initialState.account?.devices.length, 2);
  assert.equal(initialState.account?.devices.filter((device) => device.primary).length, 1);
  assert.equal(initialState.account?.devices.filter((device) => device.current).length, 1);
  assert.equal(JSON.stringify(initialState.account?.devices).includes(primarySession), false);
  const primaryDevice = initialState.account?.devices.find((device) => device.primary);
  const linkedDevice = initialState.account?.devices.find((device) => !device.primary);
  assert.ok(primaryDevice);
  assert.ok(linkedDevice);
  assert.equal(primaryDevice.canRevoke, false);
  assert.equal(linkedDevice.canRevoke, true);

  const pendingPreview = await previewAccountMerge(
    pendingSession,
    created.recoveryCode,
    new Date(now.getTime() + 1),
  );
  const rotated = await rotateRecoveryCode(primarySession, new Date(now.getTime() + 2));
  assert.notEqual(rotated.recoveryCode, created.recoveryCode);
  assert.equal(rotated.account?.recoveryCodeHint.endsWith(rotated.recoveryCode.slice(-4)), true);
  assert.equal(
    (await confirmAccountMerge(linkedSession, linkedPreview.mergeToken, new Date(now.getTime() + 3))).merge.deduplicated,
    true,
  );
  await assert.rejects(
    () => confirmAccountMerge(pendingSession, pendingPreview.mergeToken, new Date(now.getTime() + 4)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "MERGE_TOKEN_INVALID",
  );
  await assert.rejects(
    () => previewAccountMerge(pendingSession, created.recoveryCode, new Date(now.getTime() + 5)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "RECOVERY_PROFILE_NOT_FOUND",
  );
  assert.ok(await previewAccountMerge(pendingSession, rotated.recoveryCode, new Date(now.getTime() + 6)));

  await assert.rejects(
    () => revokeRecoveryDevice(primarySession, primaryDevice.id, new Date(now.getTime() + 7)),
    (error: unknown) => error instanceof Error && "code" in error && error.code === "PRIMARY_DEVICE_REQUIRED",
  );
  const revoked = await revokeRecoveryDevice(primarySession, linkedDevice.id, new Date(now.getTime() + 8));
  assert.equal(revoked.revoked.current, false);
  assert.equal(revoked.account?.linkedDevices, 1);
  assert.equal((await getAccountState(linkedSession, now)).account, null);
  assert.equal((await getAccountState(primarySession, now)).data.results.practice, 1);

  const relinkPreview = await previewAccountMerge(linkedSession, rotated.recoveryCode, new Date(now.getTime() + 9));
  await confirmAccountMerge(linkedSession, relinkPreview.mergeToken, new Date(now.getTime() + 10));
  const linkedState = await getAccountState(linkedSession, now);
  const currentLinkedDevice = linkedState.account?.devices.find((device) => device.current);
  assert.ok(currentLinkedDevice);
  assert.equal(currentLinkedDevice.primary, false);
  const selfRevoked = await revokeRecoveryDevice(linkedSession, currentLinkedDevice.id, new Date(now.getTime() + 11));
  assert.equal(selfRevoked.revoked.current, true);
  assert.equal(selfRevoked.account, null);
  assert.equal((await getAccountState(primarySession, now)).account?.linkedDevices, 1);
});
