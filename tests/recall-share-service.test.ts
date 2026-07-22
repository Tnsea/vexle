import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import {
  buildTemplateForPattern,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { findPack, packCatalog } from "@/lib/packs";
import {
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundRules,
  scoreRecallRound,
} from "@/lib/recall-mode";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type RecallRoundInsert,
  type RecallRunInsert,
} from "@/server/db";
import {
  createRecallShare,
  getPublicRecallShare,
  RecallShareServiceError,
} from "@/server/recall-share-service";
import {
  createResultShare,
  getPublicResultShare,
} from "@/server/share-service";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "recall-share-service-test-secret-2026";

afterEach(() => resetDatabaseForTests());

const DEFAULT_CODES = ["fr", "de", "jp"] as const;

function completedRounds(
  runId: string,
  completedAt: number,
  flagCodes: readonly string[] = DEFAULT_CODES,
) {
  return recallRoundRules.map((rule, index): RecallRoundInsert => {
    const flag = findFlag(flagCodes[index] ?? DEFAULT_CODES[index]);
    assert.ok(flag);
    const provenance = currentFlagModelProvenance(flag);
    const templateId = buildTemplateForPattern(flag.pattern);
    const colorsByRegion = targetBuildColors(flag.pattern);
    const responseMs = 1_000;
    const scored = scoreRecallRound(
      { ...rule, flag, templateChoices: [templateId] },
      templateId,
      colorsByRegion,
      responseMs,
    );
    const flashStartedAt = completedAt - (4 - rule.round) * 10_000;
    const flashStartsAt = flashStartedAt + 900;
    const flashEndsAt = flashStartsAt + rule.flashMs;
    return {
      run_id: runId,
      round_index: rule.round,
      flag_code: flag.code,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      difficulty: rule.difficulty,
      flash_ms: rule.flashMs,
      multiplier: rule.multiplier,
      template_choices: [templateId],
      flash_started_at: flashStartedAt,
      flash_starts_at: flashStartsAt,
      flash_ends_at: flashEndsAt,
      selected_template_id: templateId,
      colors_by_region: colorsByRegion,
      accuracy: scored.accuracy,
      memory_strength: scored.memoryStrength,
      base_points: scored.basePoints,
      final_points: scored.points,
      response_ms: responseMs,
      shape_correct: scored.evaluation.shapeCorrect,
      submitted_at: flashEndsAt + responseMs,
    };
  });
}

async function insertCompletedRun(input: {
  sessionId: string;
  now: Date;
  mode?: "daily" | "practice" | "pack";
  dateKey?: string | null;
  packKey?: string | null;
  packContentVersion?: string | null;
  totalPoints?: number;
  rank?: string | null;
  rulesVersion?: string;
  status?: "active" | "completed";
  completedAt?: number | null;
  rounds?: RecallRoundInsert[];
}) {
  const runId = randomUUID();
  const completedAt = input.completedAt === undefined
    ? input.now.getTime()
    : input.completedAt;
  const rounds = (input.rounds ?? completedRounds(runId, input.now.getTime()))
    .map((round) => ({ ...round, run_id: runId }));
  const recomputedTotal = rounds.reduce(
    (total, round) => total + (round.final_points ?? 0),
    0,
  );
  const run: RecallRunInsert = {
    id: runId,
    session_id: input.sessionId,
    date_key: input.dateKey ?? null,
    mode: input.mode ?? "practice",
    pack_key: input.packKey ?? null,
    pack_content_version: input.packContentVersion ?? null,
    rules_version: input.rulesVersion ?? RECALL_RULES_VERSION,
    status: input.status ?? "completed",
    current_round: 3,
    total_points: input.totalPoints ?? recomputedTotal,
    rank: input.rank === undefined
      ? recallRank(input.totalPoints ?? recomputedTotal)
      : input.rank,
    streak: input.mode === "daily" ? 4 : 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: input.now.getTime() - 60_000,
    updated_at: input.now.getTime(),
    completed_at: completedAt,
  };
  await getDatabase().insertRecallRun(run, rounds);
  return { run, rounds };
}

function tokenFromUrl(url: string) {
  return new URL(url).pathname.split("/").at(-1) ?? "";
}

function signedRecallToken(runId: string, expiresAt: Date) {
  const payload = Buffer.from(JSON.stringify({
    k: "recall",
    v: 2,
    r: runId,
    e: Math.floor(expiresAt.getTime() / 1_000),
  })).toString("base64url");
  const signature = createHmac("sha256", process.env.VEXLE_SHARE_SECRET ?? "")
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

async function entitlementSnapshot(sessionId: string) {
  const database = getDatabase();
  const [progress, claims, grants, packProgress, trophies, archiveUnlocks] = await Promise.all([
    database.getGrowthProgress(sessionId),
    database.listGrowthClaims(sessionId),
    database.listAccessGrants(sessionId),
    database.listPackProgress(sessionId),
    Promise.all(packCatalog.map(async (pack) => ({
      packKey: pack.key,
      current: await database.hasPackTrophy(sessionId, pack.key, pack.contentVersion),
      anyVersion: await database.hasPackTrophy(sessionId, pack.key),
    }))),
    database.listArchiveUnlocks(sessionId),
  ]);
  return { progress, claims, grants, packProgress, trophies, archiveUnlocks };
}

test("completed Recall shares enforce ownership, expose only the sanitized card, and have zero entitlement side effects", async () => {
  const owner = randomUUID();
  const other = randomUUID();
  const now = new Date("2026-07-18T12:00:00.000Z");
  await ensureSession(owner);
  await ensureSession(other);
  const { run } = await insertCompletedRun({ sessionId: owner, now });
  const before = await entitlementSnapshot(owner);

  await assert.rejects(
    () => createRecallShare(other, run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_RUN_NOT_FOUND",
  );

  const created = await createRecallShare(owner, run.id, "https://vexle.org", now);
  assert.match(created.share.url, /^https:\/\/vexle\.org\/share\/recall\//);
  assert.equal(created.share.card.totalPoints, 450);
  assert.equal(created.share.card.maxPoints, 450);
  assert.equal(created.share.card.rank, "Photographic Memory");
  assert.deepEqual(
    created.share.card.rounds.map((round) => [round.round, round.multiplier, round.points]),
    [[1, 1, 100], [2, 1.5, 150], [3, 2, 200]],
  );
  assert.equal(created.share.card.rounds[0]?.country, "France");
  assert.doesNotMatch(created.share.text, /reward|unlock|chance|guarantee|access/i);
  const serialized = JSON.stringify(created.share.card);
  assert.doesNotMatch(serialized, /selectedTemplate|colorsByRegion|responseMs|growth|entitlement|session/i);
  assert.equal(serialized.includes(run.id), false);
  assert.equal(JSON.stringify(created).includes(owner), false);

  const publicShare = await getPublicRecallShare(tokenFromUrl(created.share.url), now);
  assert.deepEqual(publicShare.share, created.share.card);
  assert.deepEqual(await entitlementSnapshot(owner), before);
});

test("Daily Recall shares hide every answer signal until the UTC reset and reveal only the safe result projection later", async () => {
  const owner = randomUUID();
  const now = new Date("2026-07-18T12:00:00.000Z");
  await ensureSession(owner);
  const { run } = await insertCompletedRun({
    sessionId: owner,
    now,
    mode: "daily",
    dateKey: "2026-07-18",
  });

  const created = await createRecallShare(owner, run.id, "https://vexle.org", now);
  assert.equal(created.share.card.spoilerHidden, true);
  assert.deepEqual(
    created.share.card.rounds.map((round) => ({
      round: round.round,
      difficulty: round.difficulty,
      accuracy: round.accuracy,
      multiplier: round.multiplier,
      points: round.points,
      country: round.country,
      flagCode: round.flagCode,
      flagModelVersion: round.flagModelVersion,
      canonicalAssetHash: round.canonicalAssetHash,
    })),
    [
      { round: 1, difficulty: null, accuracy: null, multiplier: 1, points: 100, country: null, flagCode: null, flagModelVersion: null, canonicalAssetHash: null },
      { round: 2, difficulty: null, accuracy: null, multiplier: 1.5, points: 150, country: null, flagCode: null, flagModelVersion: null, canonicalAssetHash: null },
      { round: 3, difficulty: null, accuracy: null, multiplier: 2, points: 200, country: null, flagCode: null, flagModelVersion: null, canonicalAssetHash: null },
    ],
  );
  assert.doesNotMatch(created.share.text, /France|Germany|Japan|\bfr\b|\bde\b|\bjp\b/i);
  assert.match(created.share.text, /No spoilers until the daily reset/);
  assert.equal(
    created.share.expiresAt,
    new Date(now.getTime() + 30 * 24 * 60 * 60 * 1_000).toISOString(),
  );

  const token = tokenFromUrl(created.share.url);
  const hidden = await getPublicRecallShare(token, now);
  assert.deepEqual(hidden.share, created.share.card);
  const revealed = await getPublicRecallShare(token, new Date("2026-07-19T00:00:01.000Z"));
  assert.equal(revealed.share.spoilerHidden, false);
  assert.deepEqual(
    revealed.share.rounds.map((round) => [round.country, round.flagCode, round.difficulty, round.accuracy]),
    [["France", "fr", "Easy", 100], ["Germany", "de", "Medium", 100], ["Japan", "jp", "Hard", 100]],
  );
  assert.equal(revealed.share.rounds.every((round) => round.flagModelVersion === "flag-model-v5"), true);
  assert.equal(
    revealed.share.rounds.every((round) => /^sha256:[0-9a-f]{64}$/.test(round.canonicalAssetHash ?? "")),
    true,
  );
});

test("unfinished and internally inconsistent Recall runs cannot create or retain public shares", async () => {
  const owner = randomUUID();
  const now = new Date("2026-07-18T13:00:00.000Z");
  await ensureSession(owner);

  const unfinished = await insertCompletedRun({
    sessionId: owner,
    now,
    status: "active",
    completedAt: null,
  });
  await assert.rejects(
    () => createRecallShare(owner, unfinished.run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.code === "RECALL_RUN_INCOMPLETE",
  );

  const inconsistent = await insertCompletedRun({
    sessionId: owner,
    now: new Date(now.getTime() + 1),
    totalPoints: 449,
    rank: recallRank(449),
  });
  await assert.rejects(
    () => createRecallShare(owner, inconsistent.run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 409 &&
      error.code === "RECALL_SHARE_UNAVAILABLE",
  );
  const historicalToken = signedRecallToken(
    inconsistent.run.id,
    new Date(now.getTime() + 24 * 60 * 60 * 1_000),
  );
  await assert.rejects(
    () => getPublicRecallShare(historicalToken, now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_SHARE_NOT_FOUND",
  );

  const missingProvenanceRunId = randomUUID();
  const missingProvenanceRounds = completedRounds(
    missingProvenanceRunId,
    now.getTime() + 2,
  );
  missingProvenanceRounds[0]!.flag_model_version = null;
  missingProvenanceRounds[0]!.canonical_asset_hash = null;
  const missingProvenance = await insertCompletedRun({
    sessionId: owner,
    now: new Date(now.getTime() + 2),
    rounds: missingProvenanceRounds,
  });
  await assert.rejects(
    () => createRecallShare(owner, missingProvenance.run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 409 &&
      error.code === "RECALL_SHARE_UNAVAILABLE",
  );
});

test("Recall share tokens reject tampering and expiry while legacy result-share tokens remain compatible", async () => {
  const owner = randomUUID();
  const now = new Date("2026-07-18T14:00:00.000Z");
  await ensureSession(owner);
  const { run } = await insertCompletedRun({ sessionId: owner, now });
  const created = await createRecallShare(owner, run.id, "https://vexle.org", now);
  const token = tokenFromUrl(created.share.url);

  await assert.rejects(
    () => getPublicRecallShare(`${token}tampered`, now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_SHARE_NOT_FOUND",
  );
  await assert.rejects(
    () => getPublicRecallShare(token, new Date(now.getTime() + 31 * 24 * 60 * 60 * 1_000)),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_SHARE_NOT_FOUND",
  );

  const provenance = currentFlagModelProvenance("fr");
  const oldResult = await getDatabase().insertResult({
    session_id: owner,
    puzzle_id: `practice:fr:${randomUUID()}`,
    date_key: null,
    mode: "practice",
    flag_code: "fr",
    score: 88,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: Buffer.from("legacy-result-share").toString("base64"),
    created_at: now.getTime(),
  });
  const oldShare = await createResultShare(owner, oldResult.id, "https://vexle.org", now);
  const oldPublicShare = await getPublicResultShare(tokenFromUrl(oldShare.share.url), now);
  assert.equal(oldPublicShare.share.country, "France");
  assert.equal(oldPublicShare.share.score, 88);
});

test("restricted Mexico records and stale Pack versions fail closed on create and historical reads", async () => {
  const owner = randomUUID();
  const now = new Date("2026-07-18T15:00:00.000Z");
  await ensureSession(owner);

  const mexicoRunId = randomUUID();
  const mexicoRounds = completedRounds(mexicoRunId, now.getTime());
  const first = mexicoRounds[0];
  assert.ok(first);
  first.flag_code = "mx";
  first.flag_model_version = "flag-model-v3";
  first.canonical_asset_hash = `sha256:${"0".repeat(64)}`;
  const mexico = await insertCompletedRun({
    sessionId: owner,
    now,
    rounds: mexicoRounds,
  });
  await assert.rejects(
    () => createRecallShare(owner, mexico.run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_RUN_NOT_FOUND",
  );
  await assert.rejects(
    () => getPublicRecallShare(
      signedRecallToken(mexico.run.id, new Date(now.getTime() + 86_400_000)),
      now,
    ),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_SHARE_NOT_FOUND",
  );

  const pack = findPack("open-flag-foundations");
  assert.ok(pack);
  const stalePack = await insertCompletedRun({
    sessionId: owner,
    now: new Date(now.getTime() + 1),
    mode: "pack",
    packKey: pack.key,
    packContentVersion: "pack-content-v99",
  });
  await assert.rejects(
    () => createRecallShare(owner, stalePack.run.id, "https://vexle.org", now),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 409 &&
      error.code === "PACK_CONTENT_EXPIRED",
  );
  await assert.rejects(
    () => getPublicRecallShare(
      signedRecallToken(stalePack.run.id, new Date(now.getTime() + 86_400_000)),
      now,
    ),
    (error) =>
      error instanceof RecallShareServiceError &&
      error.status === 404 &&
      error.code === "RECALL_SHARE_NOT_FOUND",
  );
});
