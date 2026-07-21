import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import { buildTemplateForPattern, targetBuildColors } from "@/lib/build-mode";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundsForSeed,
  scoreRecallRound,
} from "@/lib/recall-mode";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type RecallRoundInsert,
  type RecallRunInsert,
} from "@/server/db";
import { createRecoveryProfile } from "@/server/account-service";
import { mutatePublicProfile } from "@/server/public-profile-service";
import {
  getRecallRanking,
  RecallRankingServiceError,
  updateRecallRankingProfile,
} from "@/server/recall-ranking-service";
import { updateDailyRankingProfile } from "@/server/ranking-service";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PUBLIC_PROFILE_SECRET =
  "test-only-public-profile-secret-with-more-than-32-characters";

afterEach(() => resetDatabaseForTests());

async function insertDailyRecall(input: {
  sessionId: string;
  dateKey: string;
  responseMs?: number;
  completedAt?: number;
}) {
  await ensureSession(input.sessionId);
  const runId = randomUUID();
  const dayStart = Date.parse(`${input.dateKey}T00:00:00.000Z`);
  const responseMs = input.responseMs ?? 1_000;
  const definitions = recallRoundsForSeed(`daily:${input.dateKey}`);
  const rounds: RecallRoundInsert[] = definitions.map((definition, index) => {
    const provenance = currentFlagModelProvenance(definition.flag.code);
    const templateId = buildTemplateForPattern(definition.flag.pattern);
    const colorsByRegion = targetBuildColors(definition.flag.pattern);
    const scored = scoreRecallRound(definition, templateId, colorsByRegion, responseMs);
    const flashStartedAt = dayStart + 60_000 + index * 90_000;
    const flashStartsAt = flashStartedAt + 900;
    const flashEndsAt = flashStartsAt + definition.flashMs;
    return {
      run_id: runId,
      round_index: definition.round,
      flag_code: definition.flag.code,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      difficulty: definition.difficulty,
      flash_ms: definition.flashMs,
      multiplier: definition.multiplier,
      template_choices: [...definition.templateChoices],
      flash_started_at: flashStartedAt,
      flash_starts_at: flashStartsAt,
      flash_ends_at: flashEndsAt,
      selected_template_id: templateId,
      colors_by_region: colorsByRegion,
      accuracy: scored.accuracy,
      memory_strength: scored.memoryStrength,
      base_points: scored.basePoints,
      final_points: scored.points,
      response_ms: scored.responseMs,
      shape_correct: scored.evaluation.shapeCorrect,
      submitted_at: flashEndsAt + responseMs,
    };
  });
  const total = rounds.reduce((sum, round) => sum + (round.final_points ?? 0), 0);
  const completedAt = input.completedAt ?? Math.max(...rounds.map((round) => round.submitted_at ?? 0)) + 1_000;
  const run: RecallRunInsert = {
    id: runId,
    session_id: input.sessionId,
    date_key: input.dateKey,
    mode: "daily",
    pack_key: null,
    pack_content_version: null,
    rules_version: RECALL_RULES_VERSION,
    status: "completed",
    current_round: 3,
    total_points: total,
    rank: recallRank(total),
    streak: 1,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: dayStart + 10_000,
    updated_at: completedAt,
    completed_at: completedAt,
  };
  await getDatabase().insertRecallRun(run, rounds);
  return run;
}

test("locked Recall ranking returns only the valid participant count", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const peer = randomUUID();
  const viewer = randomUUID();
  await insertDailyRecall({ sessionId: peer, dateKey: "2026-07-18" });
  await ensureSession(viewer);
  await getDatabase().updateRecallRankingProfile(peer, {
    display_name: "Memory Peer",
    display_name_key: "memory peer",
    recall_ranking_visible: true,
  });

  const ranking = await getRecallRanking(viewer, "today", now);
  assert.equal(ranking.locked, true);
  assert.equal(ranking.participantCount, 1);
  assert.equal(ranking.publicEntryCount, 0);
  assert.deepEqual(ranking.entries, []);
  assert.equal(ranking.viewer.privatePosition, null);
  assert.equal(ranking.viewer.points, null);
  assert.doesNotMatch(JSON.stringify(ranking), /Memory Peer|country|flagCode|response|runId|sessionId/i);
});

test("Recall opt-in is independent from Draw visibility and shares one unique public name domain", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const viewer = randomUUID();
  const drawOnly = randomUUID();
  const recallOnly = randomUUID();
  const nameConflict = randomUUID();
  for (const sessionId of [viewer, drawOnly, recallOnly, nameConflict]) {
    await insertDailyRecall({ sessionId, dateKey: "2026-07-18" });
  }
  await getDatabase().updateRankingProfile(drawOnly, {
    display_name: "Draw Person",
    display_name_key: "draw person",
    ranking_visible: true,
  });
  await getDatabase().updateRecallRankingProfile(recallOnly, {
    display_name: "Recall Person",
    display_name_key: "recall person",
    recall_ranking_visible: true,
  });
  await createRecoveryProfile(recallOnly, now);
  const publication = await mutatePublicProfile(recallOnly, {
    action: "publish",
    requestId: "d1111111-1111-4111-8111-111111111111",
    displayName: "Recall Person",
    consent: true,
  }, now);

  const ranking = await getRecallRanking(viewer, "today", now);
  assert.deepEqual(ranking.entries.map((entry) => entry.displayName), ["Recall Person"]);
  assert.equal(ranking.entries[0]?.profileUrl, publication.profileUrl);
  assert.equal(ranking.participantCount, 4);

  await getDatabase().updateRankingProfile(nameConflict, {
    display_name: "Shared Name",
    display_name_key: "shared name",
    ranking_visible: true,
  });
  await assert.rejects(
    () => updateRecallRankingProfile(viewer, { displayName: "Shared Name", visible: true }, now),
    (error) => error instanceof RecallRankingServiceError && error.code === "DISPLAY_NAME_TAKEN",
  );
});

test("both ranking boards can be left without completing today and without changing the other choice", async () => {
  const sessionId = randomUUID();
  await ensureSession(sessionId);
  await getDatabase().updateRankingProfile(sessionId, {
    display_name: "Privacy First",
    display_name_key: "privacy first",
    ranking_visible: true,
  });
  await getDatabase().updateRecallRankingProfile(sessionId, {
    display_name: "Privacy First",
    display_name_key: "privacy first",
    recall_ranking_visible: true,
  });

  await updateRecallRankingProfile(sessionId, { visible: false }, new Date("2026-08-01T12:00:00.000Z"));
  let profile = await getDatabase().getRankingProfile(sessionId);
  assert.equal(profile.display_name, "Privacy First");
  assert.equal(profile.ranking_visible, true);
  assert.equal(profile.recall_ranking_visible, false);

  await updateDailyRankingProfile(sessionId, { displayName: "ignored", visible: false }, new Date("2026-08-01T12:00:00.000Z"));
  profile = await getDatabase().getRankingProfile(sessionId);
  assert.equal(profile.display_name, "Privacy First");
  assert.equal(profile.ranking_visible, false);
  assert.equal(profile.recall_ranking_visible, false);
});

test("implausibly fast and cross-UTC Daily Recall runs stay out of the public cohort", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const viewer = randomUUID();
  const fast = randomUUID();
  const crossDay = randomUUID();
  await insertDailyRecall({ sessionId: viewer, dateKey: "2026-07-18" });
  await insertDailyRecall({ sessionId: fast, dateKey: "2026-07-18", responseMs: 500 });
  await insertDailyRecall({
    sessionId: crossDay,
    dateKey: "2026-07-18",
    completedAt: Date.parse("2026-07-19T00:00:01.000Z"),
  });

  const ranking = await getRecallRanking(viewer, "today", now);
  assert.equal(ranking.locked, false);
  assert.equal(ranking.participantCount, 1);
  assert.equal(ranking.viewer.privatePosition, 1);
});
