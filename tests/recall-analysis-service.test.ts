import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import {
  buildTemplateForPattern,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { packCatalog } from "@/lib/packs";
import {
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundRules,
  recallTemplateChoices,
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
  getRecallAnalysis,
  RecallAnalysisServiceError,
} from "@/server/recall-analysis-service";
import type { RecallAnalysisHistoryRun } from "@/types/api";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_SHARE_SECRET = "recall-analysis-service-test-secret-2026";

afterEach(() => resetDatabaseForTests());

interface CompletedFixture {
  run: RecallRunInsert;
  rounds: RecallRoundInsert[];
  firstResponseMs: number;
}

interface CompletedFixtureOptions {
  id?: string;
  sessionId: string;
  completedAt: number;
  mode?: "daily" | "practice" | "pack";
  responseMs?: number;
  dateKey?: string;
}

const FLAGS = ["fr", "de", "jp"] as const;

function completedFixture(options: CompletedFixtureOptions): CompletedFixture {
  const id = options.id ?? randomUUID();
  const mode = options.mode ?? "practice";
  const responseMs = options.responseMs ?? 1_000;
  const elapsed = 1_000 + recallRoundRules.reduce(
    (total, rule) => total + 900 + rule.flashMs + responseMs + 1_000,
    0,
  );
  const createdAt = options.completedAt - elapsed;
  let cursor = createdAt + 1_000;
  const rounds = recallRoundRules.map((rule, index): RecallRoundInsert => {
    const flag = findFlag(FLAGS[index]);
    assert.ok(flag);
    const provenance = currentFlagModelProvenance(flag);
    const templateId = buildTemplateForPattern(flag.pattern);
    const templateChoices = recallTemplateChoices(flag.code);
    const colorsByRegion = targetBuildColors(flag.pattern);
    const score = scoreRecallRound(
      { ...rule, flag, templateChoices },
      templateId,
      colorsByRegion,
      responseMs,
    );
    const flashStartedAt = cursor;
    const flashStartsAt = flashStartedAt + 900;
    const flashEndsAt = flashStartsAt + rule.flashMs;
    const submittedAt = flashEndsAt + responseMs;
    cursor = submittedAt + 1_000;
    return {
      run_id: id,
      round_index: rule.round,
      flag_code: flag.code,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      difficulty: rule.difficulty,
      flash_ms: rule.flashMs,
      multiplier: rule.multiplier,
      template_choices: templateChoices,
      flash_started_at: flashStartedAt,
      flash_starts_at: flashStartsAt,
      flash_ends_at: flashEndsAt,
      selected_template_id: templateId,
      colors_by_region: colorsByRegion,
      accuracy: score.accuracy,
      memory_strength: score.memoryStrength,
      base_points: score.basePoints,
      final_points: score.points,
      response_ms: score.responseMs,
      shape_correct: score.evaluation.shapeCorrect,
      submitted_at: submittedAt,
    };
  });
  assert.equal(cursor, options.completedAt);
  const totalPoints = rounds.reduce((sum, round) => sum + (round.final_points ?? 0), 0);
  return {
    run: {
      id,
      session_id: options.sessionId,
      date_key: mode === "daily"
        ? options.dateKey ?? new Date(options.completedAt).toISOString().slice(0, 10)
        : null,
      mode,
      pack_key: mode === "pack" ? "open-flag-foundations" : null,
      pack_content_version: mode === "pack" ? "pack-content-v2" : null,
      rules_version: RECALL_RULES_VERSION,
      status: "completed",
      current_round: 3,
      total_points: totalPoints,
      rank: recallRank(totalPoints),
      streak: mode === "daily" ? 1 : 0,
      growth_steps_awarded: 0,
      growth_reason: null,
      growth_processed_at: null,
      created_at: createdAt,
      updated_at: options.completedAt,
      completed_at: options.completedAt,
    },
    rounds,
    firstResponseMs: responseMs,
  };
}

async function insertFixture(fixture: CompletedFixture) {
  await getDatabase().insertRecallRun(fixture.run, fixture.rounds);
}

async function seedOwnerHistory(owner: string, completedAt: number) {
  await ensureSession(owner);
  const practice = Array.from({ length: 10 }, (_, index) => completedFixture({
    sessionId: owner,
    completedAt,
    responseMs: index === 0 ? 100 : 2_000 + index * 1_111,
  }));
  const daily = completedFixture({
    sessionId: owner,
    completedAt: completedAt - 100_000,
    mode: "daily",
    responseMs: 17_777,
    dateKey: "2026-07-18",
  });
  const pack = completedFixture({
    sessionId: owner,
    completedAt: completedAt - 200_000,
    mode: "pack",
    responseMs: 18_888,
  });
  for (const fixture of [...practice, daily, pack]) await insertFixture(fixture);
  return { practice, daily, pack, all: [...practice, daily, pack] };
}

function historyIdentity(run: RecallAnalysisHistoryRun) {
  return [
    run.completedAt,
    run.mode,
    run.dateKey ?? "",
    run.packKey ?? "",
    run.rounds[0]?.responseMs ?? -1,
  ].join("|");
}

function deepKeys(value: unknown, keys = new Set<string>()) {
  if (Array.isArray(value)) {
    value.forEach((item) => deepKeys(item, keys));
    return keys;
  }
  if (!value || typeof value !== "object") return keys;
  Object.entries(value as Record<string, unknown>).forEach(([key, item]) => {
    keys.add(key);
    deepKeys(item, keys);
  });
  return keys;
}

async function assertInvalidCursor(action: () => Promise<unknown>) {
  await assert.rejects(
    action,
    (error) =>
      error instanceof RecallAnalysisServiceError &&
      error.status === 400 &&
      error.code === "INVALID_RECALL_ANALYSIS_CURSOR",
  );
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

test("private Recall analysis isolates owners, filters modes, and paginates an immutable same-millisecond snapshot", async () => {
  const owner = randomUUID();
  const outsider = randomUUID();
  const completedAt = Date.parse("2026-07-18T12:00:00.000Z");
  const firstRequestAt = new Date("2026-07-18T20:00:00.000Z");
  const seeded = await seedOwnerHistory(owner, completedAt);
  await ensureSession(outsider);
  const outsiderRun = completedFixture({
    sessionId: outsider,
    completedAt,
    responseMs: 33_333,
  });
  await insertFixture(outsiderRun);

  const first = await getRecallAnalysis(owner, { mode: "all" }, firstRequestAt);
  assert.equal(first.privacy, "private");
  assert.equal(first.summary.analyzedRuns, 12);
  assert.equal(first.pagination.pageSize, 8);
  assert.equal(first.pagination.returned, 8);
  assert.equal(first.pagination.total, 12);
  assert.equal(first.pagination.hasMore, true);
  assert.ok(first.pagination.nextCursor);

  const expectedSameMillisecondOrder = [...seeded.practice]
    .sort((left, right) => right.run.id.localeCompare(left.run.id))
    .slice(0, 8)
    .map((fixture) => fixture.firstResponseMs);
  assert.deepEqual(
    first.history.map((run) => run.rounds[0]?.responseMs),
    expectedSameMillisecondOrder,
  );

  const newRun = completedFixture({
    sessionId: owner,
    completedAt: firstRequestAt.getTime() + 100,
    responseMs: 44_444,
  });
  await insertFixture(newRun);
  const later = new Date(firstRequestAt.getTime() + 1_000);
  const second = await getRecallAnalysis(owner, {
    mode: "all",
    cursor: first.pagination.nextCursor ?? undefined,
  }, later);
  assert.equal(second.summary.analyzedRuns, 12);
  assert.equal(second.pagination.returned, 4);
  assert.equal(second.pagination.hasMore, false);
  const identities = [...first.history, ...second.history].map(historyIdentity);
  assert.equal(identities.length, 12);
  assert.equal(new Set(identities).size, 12);
  assert.equal(identities.some((identity) => identity.includes("44444")), false);

  const refreshed = await getRecallAnalysis(owner, { mode: "all", limit: 24 }, later);
  assert.equal(refreshed.summary.analyzedRuns, 13);
  assert.equal(refreshed.history[0]?.rounds[0]?.responseMs, 44_444);
  assert.equal(
    refreshed.history.some((run) => run.rounds[0]?.responseMs === 100),
    true,
    "a fast but internally consistent private run must remain visible",
  );

  const practice = await getRecallAnalysis(owner, { mode: "practice", limit: 24 }, later);
  const daily = await getRecallAnalysis(owner, { mode: "daily", limit: 24 }, later);
  const packs = await getRecallAnalysis(owner, { mode: "packs", limit: 24 }, later);
  assert.equal(practice.summary.analyzedRuns, 11);
  assert.equal(daily.summary.analyzedRuns, 1);
  assert.equal(packs.summary.analyzedRuns, 1);
  assert.deepEqual(daily.history.map((run) => run.mode), ["daily"]);
  assert.deepEqual(packs.history.map((run) => run.mode), ["pack"]);

  const outsiderAnalysis = await getRecallAnalysis(outsider, { mode: "all" }, later);
  assert.equal(outsiderAnalysis.summary.analyzedRuns, 1);
  assert.equal(outsiderAnalysis.history[0]?.rounds[0]?.responseMs, 33_333);
  assert.equal(JSON.stringify(first).includes(outsider), false);

  const keys = deepKeys(first);
  for (const forbidden of [
    "id",
    "runId",
    "run_id",
    "sessionId",
    "session_id",
    "selectedTemplateId",
    "selected_template_id",
    "templateChoices",
    "template_choices",
    "colorsByRegion",
    "colors_by_region",
    "flagModelVersion",
    "flag_model_version",
    "canonicalAssetHash",
    "canonical_asset_hash",
    "growth",
    "growthAward",
    "growth_steps_awarded",
    "archiveKeys",
    "pendingClaims",
    "accessGrants",
    "stickerEarned",
    "trophyEarned",
  ]) {
    assert.equal(keys.has(forbidden), false, `${forbidden} leaked from analysis`);
  }
  const serialized = JSON.stringify(first);
  assert.equal(serialized.includes(owner), false);
  assert.equal(serialized.includes(outsider), false);
  for (const fixture of seeded.all) assert.equal(serialized.includes(fixture.run.id), false);
  assert.doesNotMatch(serialized, /sha256:|#[0-9a-f]{6}/i);
});

test("Recall analysis cursors reject payload, signature, filter, and owner tampering", async () => {
  const owner = randomUUID();
  const outsider = randomUUID();
  const completedAt = Date.parse("2026-07-18T12:00:00.000Z");
  const now = new Date("2026-07-18T20:00:00.000Z");
  await seedOwnerHistory(owner, completedAt);
  await ensureSession(outsider);
  const first = await getRecallAnalysis(owner, { mode: "all" }, now);
  const cursor = first.pagination.nextCursor;
  assert.ok(cursor);
  const [payload, signature] = cursor.split(".");
  assert.ok(payload && signature);

  const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<string, unknown>;
  const alteredPayload = Buffer.from(JSON.stringify({ ...decoded, offset: 9 })).toString("base64url");
  await assertInvalidCursor(() => getRecallAnalysis(owner, {
    mode: "all",
    cursor: `${alteredPayload}.${signature}`,
  }, now));

  const last = signature.at(-1) ?? "A";
  const alteredSignature = `${signature.slice(0, -1)}${last === "A" ? "B" : "A"}`;
  await assertInvalidCursor(() => getRecallAnalysis(owner, {
    mode: "all",
    cursor: `${payload}.${alteredSignature}`,
  }, now));
  await assertInvalidCursor(() => getRecallAnalysis(owner, {
    mode: "practice",
    cursor,
  }, now));
  await assertInvalidCursor(() => getRecallAnalysis(outsider, {
    mode: "all",
    cursor,
  }, now));
});

test("Recall analysis cursors reject eligibility-field changes inside the saved snapshot", async () => {
  const owner = randomUUID();
  const completedAt = Date.parse("2026-07-18T12:00:00.000Z");
  const now = new Date("2026-07-18T20:00:00.000Z");
  await ensureSession(owner);
  const fixtures = Array.from({ length: 9 }, (_, index) => completedFixture({
    sessionId: owner,
    completedAt,
    responseMs: 2_000 + index * 1_000,
  }));
  for (const fixture of fixtures) await insertFixture(fixture);

  const first = await getRecallAnalysis(owner, { mode: "all" }, now);
  assert.equal(first.pagination.returned, 8);
  assert.equal(first.pagination.total, 9);
  assert.ok(first.pagination.nextCursor);

  const firstPageFixture = [...fixtures]
    .sort((left, right) => right.run.id.localeCompare(left.run.id))[0];
  assert.ok(firstPageFixture);
  await getDatabase().updateRecallRun(owner, firstPageFixture.run.id, {
    updated_at: completedAt - 1,
  });

  await assertInvalidCursor(() => getRecallAnalysis(owner, {
    mode: "all",
    cursor: first.pagination.nextCursor ?? undefined,
  }, now));
  const refreshed = await getRecallAnalysis(owner, { mode: "all" }, now);
  assert.equal(refreshed.summary.analyzedRuns, 8);
  assert.equal(refreshed.pagination.total, 8);
});

test("reading an unprocessed completed Pack run performs zero Growth, Pack, or Archive writes", async () => {
  const owner = randomUUID();
  const completedAt = Date.parse("2026-07-18T12:00:00.000Z");
  await ensureSession(owner);
  const pack = completedFixture({
    sessionId: owner,
    completedAt,
    mode: "pack",
    responseMs: 1_000,
  });
  await insertFixture(pack);
  const database = getDatabase();
  assert.equal((await database.findRecallRun(owner, pack.run.id))?.growth_processed_at, null);
  const before = await entitlementSnapshot(owner);

  const mutatorNames = [
    "updateRecallRun",
    "awardGrowthSteps",
    "claimGrowthReward",
    "recordPackScore",
    "unlockArchiveDaily",
    "completeArchiveUnlock",
  ] as const;
  const originals = new Map<string, unknown>();
  const calls = new Map(mutatorNames.map((name) => [name, 0]));
  for (const name of mutatorNames) {
    const original = Reflect.get(database, name);
    originals.set(name, original);
    Reflect.set(database, name, (...args: unknown[]) => {
      calls.set(name, (calls.get(name) ?? 0) + 1);
      return Reflect.apply(original as (...values: unknown[]) => unknown, database, args);
    });
  }

  try {
    const now = new Date("2026-07-18T20:00:00.000Z");
    const first = await getRecallAnalysis(owner, { mode: "packs" }, now);
    const repeated = await getRecallAnalysis(owner, { mode: "packs" }, now);
    assert.equal(first.summary.analyzedRuns, 1);
    assert.deepEqual(repeated, first);
    assert.deepEqual(Object.fromEntries(calls), {
      updateRecallRun: 0,
      awardGrowthSteps: 0,
      claimGrowthReward: 0,
      recordPackScore: 0,
      unlockArchiveDaily: 0,
      completeArchiveUnlock: 0,
    });
    assert.equal((await database.findRecallRun(owner, pack.run.id))?.growth_processed_at, null);
    assert.deepEqual(await entitlementSnapshot(owner), before);
  } finally {
    for (const [name, original] of originals) Reflect.set(database, name, original);
  }
});
