import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTemplateForPattern,
  getBuildTemplate,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  FLAG_MODEL_V1_MANIFEST,
  FLAG_MODEL_V2_MANIFEST,
  FLAG_MODEL_V3_MANIFEST,
  FLAG_MODEL_V4_MANIFEST,
  FLAG_MODEL_V5_MANIFEST,
  FLAG_MODEL_V6_MANIFEST,
} from "@/lib/flag-model-manifest";
import { buildRecallDeepAnalysis } from "@/lib/recall-deep-analysis";
import {
  RECALL_RULES_VERSION,
  recallRank,
  recallRoundRules,
  recallTemplateChoices,
  scoreRecallRound,
} from "@/lib/recall-mode";
import type { RecallRoundRow, RecallRunRow } from "@/server/db";

type Fixture = { run: RecallRunRow; rounds: RecallRoundRow[] };

interface FixtureOptions {
  id: string;
  mode?: "daily" | "practice" | "pack";
  startedAt?: number;
  responseMs?: number | readonly [number, number, number];
  modelVersion?: "flag-model-v1" | "flag-model-v2" | "flag-model-v3" | "flag-model-v4" | "flag-model-v5" | "flag-model-v6" | "flag-model-v7";
  packKey?: string;
  contentVersion?: string | null;
  wrongRounds?: readonly number[];
}

const DEFAULT_START = Date.parse("2026-07-18T08:00:00.000Z");
const FLAG_CODES = ["fr", "de", "jp"] as const;

function provenanceFor(code: string, version: NonNullable<FixtureOptions["modelVersion"]>) {
  if (version === "flag-model-v7") return currentFlagModelProvenance(code);
  const manifest = version === "flag-model-v1"
    ? FLAG_MODEL_V1_MANIFEST
    : version === "flag-model-v2"
      ? FLAG_MODEL_V2_MANIFEST
      : version === "flag-model-v3"
        ? FLAG_MODEL_V3_MANIFEST
        : version === "flag-model-v4"
          ? FLAG_MODEL_V4_MANIFEST
          : version === "flag-model-v5"
            ? FLAG_MODEL_V5_MANIFEST
            : FLAG_MODEL_V6_MANIFEST;
  const hash = (manifest as Record<string, string>)[code];
  assert.ok(hash, `${code} must exist in ${version}`);
  return { flagModelVersion: version, canonicalAssetHash: hash };
}

function responseFor(options: FixtureOptions, index: number) {
  return Array.isArray(options.responseMs)
    ? options.responseMs[index]!
    : options.responseMs ?? 1_000;
}

function completedFixture(options: FixtureOptions): Fixture {
  const mode = options.mode ?? "practice";
  const modelVersion = options.modelVersion ?? "flag-model-v7";
  const createdAt = options.startedAt ?? DEFAULT_START;
  let cursor = createdAt + 1_000;
  const rounds = recallRoundRules.map((rule, index): RecallRoundRow => {
    const flag = findFlag(FLAG_CODES[index]);
    assert.ok(flag);
    const provenance = provenanceFor(flag.code, modelVersion);
    const choices = recallTemplateChoices(flag.code);
    const correctTemplate = buildTemplateForPattern(flag.pattern);
    const selectedTemplate = options.wrongRounds?.includes(rule.round)
      ? choices.find((choice) => choice !== correctTemplate) ?? correctTemplate
      : correctTemplate;
    const colors = selectedTemplate === correctTemplate
      ? targetBuildColors(flag.pattern)
      : Object.fromEntries(
          getBuildTemplate(selectedTemplate).regions.map((region) => [region.id, "#d7141a"]),
        );
    const responseMs = responseFor(options, index);
    const scored = scoreRecallRound(
      { ...rule, flag, templateChoices: choices },
      selectedTemplate,
      colors,
      responseMs,
    );
    const flashStartedAt = cursor;
    const flashStartsAt = flashStartedAt + 900;
    const flashEndsAt = flashStartsAt + rule.flashMs;
    const submittedAt = flashEndsAt + responseMs;
    cursor = submittedAt + 1_000;
    return {
      run_id: options.id,
      round_index: rule.round,
      flag_code: flag.code,
      flag_model_version: provenance.flagModelVersion,
      canonical_asset_hash: provenance.canonicalAssetHash,
      difficulty: rule.difficulty,
      flash_ms: rule.flashMs,
      multiplier: rule.multiplier,
      template_choices: choices,
      flash_started_at: flashStartedAt,
      flash_starts_at: flashStartsAt,
      flash_ends_at: flashEndsAt,
      selected_template_id: selectedTemplate,
      colors_by_region: colors,
      accuracy: scored.accuracy,
      memory_strength: scored.memoryStrength,
      base_points: scored.basePoints,
      final_points: scored.points,
      response_ms: scored.responseMs,
      shape_correct: scored.evaluation.shapeCorrect,
      submitted_at: submittedAt,
    };
  });
  const completedAt = cursor;
  const totalPoints = rounds.reduce((sum, round) => sum + (round.final_points ?? 0), 0);
  const packKey = mode === "pack" ? options.packKey ?? "open-flag-foundations" : null;
  const contentVersion = mode === "pack"
    ? options.contentVersion === undefined ? "pack-content-v2" : options.contentVersion
    : null;
  return {
    run: {
      id: options.id,
      session_id: "private-owner-session",
      date_key: mode === "daily" ? new Date(createdAt).toISOString().slice(0, 10) : null,
      mode,
      pack_key: packKey,
      pack_content_version: contentVersion,
      rules_version: RECALL_RULES_VERSION,
      status: "completed",
      current_round: 3,
      total_points: totalPoints,
      rank: recallRank(totalPoints),
      streak: mode === "daily" ? 4 : 0,
      growth_steps_awarded: 2,
      growth_reason: "sensitive-growth-reason",
      growth_processed_at: completedAt,
      created_at: createdAt,
      updated_at: completedAt,
      completed_at: completedAt,
    },
    rounds,
  };
}

function cloneFixture(source: Fixture, id: string): Fixture {
  return {
    run: { ...source.run, id },
    rounds: source.rounds.map((round) => ({
      ...round,
      run_id: id,
      template_choices: [...round.template_choices],
      colors_by_region: round.colors_by_region ? { ...round.colors_by_region } : null,
    })),
  };
}

function combine(fixtures: readonly Fixture[]) {
  return {
    runs: fixtures.map((fixture) => fixture.run),
    rounds: fixtures.flatMap((fixture) => fixture.rounds),
  };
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

test("deep analysis aggregates valid runs, keeps mode filters separate, and sorts private projections deterministically", () => {
  const daily = completedFixture({
    id: "daily-a",
    mode: "daily",
    startedAt: DEFAULT_START,
    responseMs: [1_000, 3_000, 5_000],
  });
  const practice = completedFixture({
    id: "practice-b",
    startedAt: DEFAULT_START + 100_000,
    wrongRounds: [2],
  });
  const pack = completedFixture({
    id: "pack-c",
    mode: "pack",
    startedAt: DEFAULT_START + 200_000,
    contentVersion: "pack-content-v99",
  });
  const source = combine([practice, daily, pack]);

  const all = buildRecallDeepAnalysis(source.runs, source.rounds, "all");
  assert.equal(all.summary.analyzedRuns, 3);
  assert.equal(all.summary.analyzedRounds, 9);
  assert.equal(all.summary.excludedRuns, 0);
  assert.equal(all.roundBreakdown.length, 3);
  assert.deepEqual(all.roundBreakdown.map(({ round, attempts, maxPoints }) => [round, attempts, maxPoints]), [
    [1, 3, 100],
    [2, 3, 150],
    [3, 3, 200],
  ]);
  assert.equal(all.flags.every((flag) => flag.attempts === 3), true);
  assert.deepEqual(all.flags.map((flag) => flag.country), ["France", "Germany", "Japan"]);
  assert.deepEqual(all.eligibleRunIds, ["pack-c", "practice-b", "daily-a"]);
  assert.deepEqual(all.history.map((run) => run.mode), ["pack", "practice", "daily"]);
  assert.equal(all.summary.shapeCorrectPercent, 88.9);

  const dailyOnly = buildRecallDeepAnalysis(source.runs, source.rounds, "daily");
  assert.equal(dailyOnly.summary.analyzedRuns, 1);
  assert.deepEqual(dailyOnly.history.map((run) => run.mode), ["daily"]);
  assert.deepEqual(dailyOnly.packs, []);

  const packsOnly = buildRecallDeepAnalysis(source.runs, source.rounds, "packs");
  assert.equal(packsOnly.summary.analyzedRuns, 1);
  assert.equal(packsOnly.packs[0]?.packKey, "open-flag-foundations");
  assert.equal(packsOnly.packs[0]?.contentVersion, "pack-content-v99");
  assert.equal(packsOnly.packs[0]?.packTitle, "Flag Foundations");
});

test("unknown, legacy, incomplete, mistimed, and internally inconsistent runs fail closed", () => {
  const valid = completedFixture({ id: "valid" });
  const active = cloneFixture(valid, "bad-active");
  active.run.status = "active";
  const wrongCurrentRound = cloneFixture(valid, "bad-current-round");
  wrongCurrentRound.run.current_round = 2;
  const wrongRules = cloneFixture(valid, "bad-rules");
  wrongRules.run.rules_version = "recall-v2";
  const missingRound = cloneFixture(valid, "bad-missing-round");
  missingRound.rounds.pop();
  const duplicateRound = cloneFixture(valid, "bad-duplicate-round");
  duplicateRound.rounds.push({ ...duplicateRound.rounds[2]! });
  const wrongRule = cloneFixture(valid, "bad-round-rule");
  wrongRule.rounds[1]!.difficulty = "Hard";
  const mistimed = cloneFixture(valid, "bad-time");
  mistimed.rounds[0]!.submitted_at = mistimed.rounds[0]!.flash_ends_at! + 2_000;
  const unknownModel = cloneFixture(valid, "bad-model");
  unknownModel.rounds[0]!.canonical_asset_hash = `sha256:${"0".repeat(64)}`;
  const legacyModel = cloneFixture(valid, "bad-legacy");
  legacyModel.rounds[0]!.flag_model_version = null;
  legacyModel.rounds[0]!.canonical_asset_hash = null;
  const wrongScore = cloneFixture(valid, "bad-score");
  wrongScore.rounds[0]!.accuracy = 99;
  const wrongTotal = cloneFixture(valid, "bad-total");
  wrongTotal.run.total_points -= 1;
  wrongTotal.run.rank = recallRank(wrongTotal.run.total_points);
  const wrongRank = cloneFixture(valid, "bad-rank");
  wrongRank.run.rank = "Fading Memory";
  const overflowTimestamp = cloneFixture(valid, "bad-overflow-timestamp");
  overflowTimestamp.run.completed_at = 8_640_000_000_000_001;
  overflowTimestamp.run.updated_at = 8_640_000_000_000_001;
  const fixtures = [
    valid,
    active,
    wrongCurrentRound,
    wrongRules,
    missingRound,
    duplicateRound,
    wrongRule,
    mistimed,
    unknownModel,
    legacyModel,
    wrongScore,
    wrongTotal,
    wrongRank,
    overflowTimestamp,
  ];
  const source = combine(fixtures);

  const analysis = buildRecallDeepAnalysis(source.runs, source.rounds, "all");
  assert.equal(analysis.summary.analyzedRuns, 1);
  assert.equal(analysis.summary.excludedRuns, fixtures.length - 1);
  assert.deepEqual(analysis.eligibleRunIds, ["valid"]);
  assert.equal(analysis.history.length, 1);
});

test("fast and slow but internally consistent completed runs remain in private history", () => {
  const fast = completedFixture({ id: "fast", responseMs: 100 });
  const slow = completedFixture({
    id: "slow",
    startedAt: DEFAULT_START + 1_000_000,
    responseMs: 360_001,
  });
  const source = combine([fast, slow]);
  const analysis = buildRecallDeepAnalysis(source.runs, source.rounds, "all");

  assert.equal(analysis.summary.analyzedRuns, 2);
  assert.equal(analysis.summary.excludedRuns, 0);
  assert.equal(analysis.summary.averageResponseMs, 180_051);
  assert.deepEqual(
    analysis.history.map((run) => run.rounds.map((round) => round.responseMs)),
    [[360_001, 360_001, 360_001], [100, 100, 100]],
  );
});

test("historical models resolve exactly and Pack history buckets by key plus saved content version", () => {
  const historicalV1 = completedFixture({
    id: "historical-v1",
    mode: "pack",
    modelVersion: "flag-model-v1",
    contentVersion: "pack-content-v1",
  });
  const historicalV2 = completedFixture({
    id: "historical-v2",
    mode: "pack",
    modelVersion: "flag-model-v2",
    startedAt: DEFAULT_START + 100_000,
    contentVersion: "pack-content-v2",
  });
  const archivedPack = completedFixture({
    id: "archived-pack",
    mode: "pack",
    modelVersion: "flag-model-v1",
    startedAt: DEFAULT_START + 200_000,
    packKey: "retired-memory-pack",
    contentVersion: "legacy-content-v7",
  });
  const source = combine([historicalV1, historicalV2, archivedPack]);
  const analysis = buildRecallDeepAnalysis(source.runs, source.rounds, "packs");

  assert.equal(analysis.summary.analyzedRuns, 3);
  assert.equal(analysis.packs.length, 3);
  assert.equal(
    analysis.packs.some((pack) =>
      pack.packKey === "open-flag-foundations" && pack.contentVersion === "pack-content-v1"),
    true,
  );
  assert.equal(
    analysis.packs.some((pack) =>
      pack.packKey === "open-flag-foundations" && pack.contentVersion === "pack-content-v2"),
    true,
  );
  assert.equal(
    analysis.packs.find((pack) => pack.packKey === "retired-memory-pack")?.packTitle,
    "Archived Pack",
  );
});

test("public analysis projections use exact private-product fields without internal IDs or stored answer mechanics", () => {
  const fixture = completedFixture({
    id: "internal-run-id-must-not-leak",
    mode: "pack",
    packKey: "retired-memory-pack",
    contentVersion: "legacy-content-v7",
  });
  fixture.run.session_id = "internal-session-id-must-not-leak";
  const analysis = buildRecallDeepAnalysis([fixture.run], fixture.rounds, "all");
  const { eligibleRunIds, ...projection } = analysis;
  assert.deepEqual(eligibleRunIds, [fixture.run.id]);

  const keys = deepKeys(projection);
  for (const forbidden of [
    "id",
    "runId",
    "run_id",
    "sessionId",
    "session_id",
    "accountId",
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
    "growth_reason",
    "growth_steps_awarded",
  ]) {
    assert.equal(keys.has(forbidden), false, `${forbidden} leaked into the projection`);
  }
  const serialized = JSON.stringify(projection);
  assert.equal(serialized.includes(fixture.run.id), false);
  assert.equal(serialized.includes(fixture.run.session_id), false);
  assert.equal(serialized.includes("sensitive-growth-reason"), false);
  assert.equal(serialized.includes("sha256:"), false);
  assert.equal(serialized.includes("#d7141a"), false);
});
