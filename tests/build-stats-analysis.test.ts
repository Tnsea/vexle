import assert from "node:assert/strict";
import test from "node:test";

import {
  buildTemplateForPattern,
  evaluateBuild,
  targetBuildColors,
} from "@/lib/build-mode";
import { analyzeBuildStatsRows } from "@/lib/build-stats-analysis";
import { findFlag } from "@/lib/flag-catalog";
import {
  FLAG_MODEL_V1_MANIFEST,
  FLAG_MODEL_V2_MANIFEST,
  FLAG_MODEL_V3_MANIFEST,
} from "@/lib/flag-model-manifest";
import type {
  BuildAttemptRow,
  BuildStatsRowsRecord,
  BuildStatsRunRow,
} from "@/server/db";

const flag = findFlag("fr")!;
const WRONG_TEMPLATE = "horizontal-3" as const;
const WRONG_COLORS = {
  "region-1": "#111111",
  "region-2": "#111111",
  "region-3": "#111111",
};

function provenance(version: "flag-model-v1" | "flag-model-v2" | "flag-model-v3") {
  const manifest = version === "flag-model-v1"
    ? FLAG_MODEL_V1_MANIFEST
    : version === "flag-model-v2"
      ? FLAG_MODEL_V2_MANIFEST
      : FLAG_MODEL_V3_MANIFEST;
  return { version, hash: (manifest as Record<string, string>).fr! };
}

function fixture(input: {
  id: string;
  status?: "won" | "failed";
  attemptsUsed?: number;
  mode?: "daily" | "practice" | "pack" | "archive";
  version?: "flag-model-v1" | "flag-model-v2" | "flag-model-v3";
  createdAt?: number;
  spacing?: number;
  packKey?: string;
  packVersion?: string;
  packPosition?: number;
}): { run: BuildStatsRunRow; attempts: BuildAttemptRow[] } {
  const status = input.status ?? "won";
  const attemptsUsed = input.attemptsUsed ?? (status === "won" ? 1 : 6);
  const mode = input.mode ?? "practice";
  const model = provenance(input.version ?? "flag-model-v3");
  const createdAt = input.createdAt ?? 1_000;
  const spacing = input.spacing ?? 1_000;
  const attempts: BuildAttemptRow[] = Array.from({ length: attemptsUsed }, (_, index) => {
    const isWin = status === "won" && index === attemptsUsed - 1;
    const templateId = isWin ? buildTemplateForPattern(flag.pattern) : WRONG_TEMPLATE;
    const colors = isWin ? targetBuildColors(flag.pattern) : WRONG_COLORS;
    const evaluated = evaluateBuild(flag.pattern, templateId, colors);
    return {
      id: `${input.id}-attempt-${index + 1}`,
      run_id: input.id,
      attempt_index: index + 1,
      template_id: templateId,
      colors_by_region: { ...colors },
      score: evaluated.score,
      shape_correct: evaluated.shapeCorrect,
      feedback: evaluated.feedback.map((entry) => ({ ...entry })),
      submitted_at: createdAt + spacing * (index + 1),
    };
  });
  const completedAt = attempts.at(-1)!.submitted_at;
  const dateKey = mode === "daily" || mode === "archive" ? "2026-01-01" : null;
  const packKey = mode === "pack" ? input.packKey ?? "open-flag-foundations" : null;
  return {
    run: {
      id: input.id,
      puzzle_id: mode === "daily"
        ? `daily:${dateKey}:fr`
        : mode === "archive"
          ? `archive:${dateKey}:fr`
        : mode === "practice"
          ? "practice:fr"
          : `pack:${packKey}:${input.packPosition ?? 1}:fr`,
      date_key: dateKey,
      mode,
      pack_key: packKey,
      flag_code: "fr",
      flag_model_version: model.version,
      canonical_asset_hash: model.hash,
      pack_content_version: mode === "pack" ? input.packVersion ?? "pack-content-v2" : null,
      rules_version: "classic-build-v1",
      status,
      attempts_used: attemptsUsed,
      created_at: createdAt,
      updated_at: completedAt,
      completed_at: completedAt,
    },
    attempts,
  };
}

function source(...fixtures: Array<{ run: BuildStatsRunRow; attempts: BuildAttemptRow[] }>): BuildStatsRowsRecord {
  return {
    runs: fixtures.map((entry) => entry.run),
    attempts: fixtures.flatMap((entry) => entry.attempts),
  };
}

test("strict Build analysis independently verifies wins, failures, best score, and private history", () => {
  const won = fixture({ id: "won", status: "won", attemptsUsed: 3, spacing: 100 });
  const failed = fixture({ id: "failed", status: "failed", attemptsUsed: 6, spacing: 10_000_000 });
  failed.attempts[0]!.score = failed.attempts[0]!.score;
  const analysis = analyzeBuildStatsRows(source(won, failed));

  assert.equal(analysis.validRuns.length, 2);
  assert.equal(analysis.excludedRuns, 0);
  assert.equal(analysis.legacyRuns, 0);
  assert.equal(analysis.validRuns.find((run) => run.id === "won")?.finalScore, 100);
  const failedRun = analysis.validRuns.find((run) => run.id === "failed");
  assert.ok(failedRun);
  assert.equal(failedRun.finalScore < 100, true);
  assert.equal(failedRun.bestScore >= failedRun.finalScore, true);
  assert.equal(failedRun.history.attempts.length, 6);
  assert.equal(
    failedRun.history.attempts[0]!.feedback.correct +
      failedRun.history.attempts[0]!.feedback.misplaced +
      failedRun.history.attempts[0]!.feedback.absent,
    failed.attempts[0]!.feedback.length,
  );
});

test("Growth timing windows do not change private Stats eligibility", () => {
  const tooFast = fixture({ id: "fast", spacing: 100 });
  const tooSlow = fixture({ id: "slow", spacing: 31 * 60_000 });
  const analysis = analyzeBuildStatsRows(source(tooFast, tooSlow));
  assert.deepEqual(analysis.validRuns.map((run) => run.id).sort(), ["fast", "slow"]);
});

test("v1, v2, v3 and registered Pack provenance remain exactly verifiable without current access", () => {
  const v1 = fixture({ id: "v1", version: "flag-model-v1" });
  const v2 = fixture({ id: "v2", version: "flag-model-v2" });
  const v3 = fixture({ id: "v3", version: "flag-model-v3" });
  const pack = fixture({
    id: "pack",
    mode: "pack",
  });
  const unregisteredPack = fixture({
    id: "unregistered-pack",
    mode: "pack",
    packKey: "retired-pack",
    packVersion: "retired-content-v4",
  });
  const analysis = analyzeBuildStatsRows(source(v1, v2, v3, pack, unregisteredPack));

  assert.equal(analysis.validRuns.length, 4);
  assert.equal(analysis.excludedRuns, 1);
  assert.equal(analysis.validRuns.find((run) => run.id === "pack")?.history.packTitle, "Flag Foundations");
  assert.equal(analysis.validRuns.find((run) => run.id === "pack")?.history.contentVersion, "pack-content-v2");
});

test("Daily and Pack provenance must match their frozen date and content positions", () => {
  const wrongDailyFlag = fixture({ id: "wrong-daily", mode: "daily" });
  wrongDailyFlag.run.date_key = "2026-07-17";
  wrongDailyFlag.run.puzzle_id = "daily:2026-07-17:fr";
  const wrongPackPosition = fixture({ id: "wrong-position", mode: "pack", packPosition: 2 });
  const wrongPackVersion = fixture({
    id: "wrong-version",
    mode: "pack",
    packVersion: "pack-content-v1",
  });

  const analysis = analyzeBuildStatsRows(source(
    wrongDailyFlag,
    wrongPackPosition,
    wrongPackVersion,
  ));
  assert.equal(analysis.validRuns.length, 0);
  assert.equal(analysis.excludedRuns, 3);
});

test("legacy provenance is reported separately while malformed nonlegacy runs fail closed", () => {
  const legacy = fixture({ id: "legacy" });
  legacy.run.flag_model_version = null;
  legacy.run.canonical_asset_hash = null;
  const wrongScore = fixture({ id: "score" });
  wrongScore.attempts[0]!.score -= 1;
  const wrongFeedback = fixture({ id: "feedback" });
  wrongFeedback.attempts[0]!.feedback[0]!.status = "absent";
  const missingAttempt = fixture({ id: "missing", attemptsUsed: 2 });
  missingAttempt.attempts.pop();
  const wrongTime = fixture({ id: "time" });
  wrongTime.attempts[0]!.submitted_at -= 1;
  const wrongMetadata = fixture({ id: "metadata" });
  wrongMetadata.run.puzzle_id = "practice:de";
  const unknownModel = fixture({ id: "model" });
  unknownModel.run.canonical_asset_hash = `sha256:${"0".repeat(64)}`;
  const contradiction = fixture({ id: "status", status: "failed" });
  contradiction.run.status = "won";

  const analysis = analyzeBuildStatsRows(source(
    legacy,
    wrongScore,
    wrongFeedback,
    missingAttempt,
    wrongTime,
    wrongMetadata,
    unknownModel,
    contradiction,
  ));
  assert.equal(analysis.validRuns.length, 0);
  assert.equal(analysis.legacyRuns, 1);
  assert.equal(analysis.excludedRuns, 7);
});

test("scope filtering is applied before integrity counters and never mixes Pack into Practice", () => {
  const daily = fixture({ id: "daily", mode: "daily" });
  const practice = fixture({ id: "practice", mode: "practice" });
  const pack = fixture({ id: "pack", mode: "pack" });
  const archive = fixture({ id: "archive", mode: "archive" });
  const damagedPack = fixture({ id: "damaged-pack", mode: "pack" });
  damagedPack.attempts[0]!.shape_correct = false;
  const all = source(daily, practice, pack, archive, damagedPack);

  assert.equal(analyzeBuildStatsRows(all, "daily").validRuns.length, 1);
  assert.equal(analyzeBuildStatsRows(all, "practice").validRuns.length, 1);
  assert.equal(analyzeBuildStatsRows(all, "packs").validRuns.length, 1);
  assert.equal(analyzeBuildStatsRows(all, "packs").excludedRuns, 1);
  assert.equal(analyzeBuildStatsRows(all, "archive").validRuns.length, 1);
});
