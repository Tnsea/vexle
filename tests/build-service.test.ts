import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import {
  buildTemplateForPattern,
  targetBuildColors,
} from "@/lib/build-mode";
import { dailyFlagEntry, findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { findPack, packPuzzleId } from "@/lib/packs";
import {
  BuildServiceError,
  createBuildRun,
  getBuildRun,
  submitBuildAttempt,
} from "@/server/build-service";
import {
  ensureSession,
  getDatabase,
  resetDatabaseForTests,
  type BuildRunInsert,
} from "@/server/db";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

function buildRunFixture(
  sessionId: string,
  id: string,
  now: number,
): BuildRunInsert {
  const flag = findFlag("fr");
  assert.ok(flag);
  const provenance = currentFlagModelProvenance(flag);
  return {
    id,
    session_id: sessionId,
    puzzle_id: "practice:fr",
    date_key: null,
    mode: "practice",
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
    created_at: now,
    updated_at: now,
    completed_at: null,
  };
}

test("Daily Classic Build is idempotent, keeps the answer hidden for five attempts, and reveals after the sixth", async () => {
  const sessionId = "e4d23aef-dc9d-443d-b9b0-4e4579e3a629";
  const now = new Date("2026-07-17T14:00:00.000Z");
  const flag = dailyFlagEntry("2026-07-17");
  const puzzleId = `daily:2026-07-17:${flag.code}`;
  await ensureSession(sessionId);
  const created = await createBuildRun(sessionId, "daily", puzzleId, now);
  const duplicate = await createBuildRun(sessionId, "daily", puzzleId, now);
  assert.equal(duplicate.run.id, created.run.id);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(created.run.answer, null);
  assert.equal(created.run.rulesVersion, "classic-build-v1");
  assert.equal(created.run.flagModelVersion, "flag-model-v6");
  assert.match(created.run.canonicalAssetHash ?? "", /^sha256:[0-9a-f]{64}$/);
  assert.equal(created.run.packContentVersion, null);
  const storedRun = await getDatabase().findBuildRun(sessionId, created.run.id);
  assert.equal(storedRun?.flag_model_version, created.run.flagModelVersion);
  assert.equal(storedRun?.canonical_asset_hash, created.run.canonicalAssetHash);

  let response = created;
  for (let index = 1; index <= 6; index += 1) {
    response = await submitBuildAttempt(sessionId, created.run.id, {
      clientAttemptId: randomUUID(),
      templateId: "horizontal-2",
      colorsByRegion: { "region-1": "#111111", "region-2": "#111111" },
    }, new Date(now.getTime() + index * 1_000));
    assert.equal(response.run.attemptsUsed, index);
    assert.equal(response.run.attempts.at(-1)?.feedback.length, 2);
    if (index < 6) {
      assert.equal(response.run.status, "active");
      assert.equal(response.run.answer, null);
    }
  }
  assert.equal(response.run.status, "failed");
  assert.ok(response.run.answer);
  assert.equal(response.run.growthAward?.steps, 2);
  assert.equal(response.run.growthAward?.counted, true);
  const restored = await getBuildRun(sessionId, created.run.id, new Date(now.getTime() + 7_000));
  assert.equal(restored.run.attempts.length, 6);
  assert.deepEqual(restored.run.answer, response.run.answer);
});

test("a perfect Practice Build wins without exposing the answer before submission and attempt IDs are idempotent", async () => {
  const sessionId = "7ec0df50-a541-4daa-9a0c-6ec3012cb55d";
  const now = new Date("2026-07-17T15:00:00.000Z");
  const flag = dailyFlagEntry("2026-07-17");
  await ensureSession(sessionId);
  const created = await createBuildRun(sessionId, "practice", `practice:${flag.code}`, now);
  assert.equal(created.run.answer, null);
  const clientAttemptId = randomUUID();
  const input = {
    clientAttemptId,
    templateId: buildTemplateForPattern(flag.pattern),
    colorsByRegion: targetBuildColors(flag.pattern),
  };
  const won = await submitBuildAttempt(
    sessionId,
    created.run.id,
    input,
    new Date(now.getTime() + 1_000),
  );
  assert.equal(won.run.status, "won");
  assert.equal(won.run.attemptsUsed, 1);
  assert.equal(won.run.attempts[0]?.score, 100);
  assert.ok(won.run.answer);
  assert.equal(won.run.growthAward?.steps, 1);
  const duplicate = await submitBuildAttempt(
    sessionId,
    created.run.id,
    input,
    new Date(now.getTime() + 2_000),
  );
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.run.attempts.length, 1);
});

test("Practice Build rejects Greece while the v1 template pool remains frozen", async () => {
  const sessionId = "da8ab4cb-5829-4378-9cb7-b9b306ea8de6";
  await ensureSession(sessionId);
  await assert.rejects(
    () => createBuildRun(
      sessionId,
      "practice",
      "practice:gr",
      new Date("2026-07-20T12:00:00.000Z"),
    ),
    (error) =>
      error instanceof BuildServiceError &&
      error.status === 400 &&
      error.code === "INVALID_BUILD_PUZZLE",
  );
});

test("Practice Build creation is idempotent for a client run ID", async () => {
  const sessionId = "6d85d0aa-5c74-45e1-8790-64128a249c9f";
  const now = new Date("2026-07-17T16:00:00.000Z");
  const clientRunId = randomUUID();
  await ensureSession(sessionId);
  const first = await createBuildRun(
    sessionId,
    "practice",
    "practice:nl",
    now,
    clientRunId,
  );
  const duplicate = await createBuildRun(
    sessionId,
    "practice",
    "practice:nl",
    now,
    clientRunId,
  );
  assert.equal(first.run.id, clientRunId);
  assert.equal(duplicate.run.id, clientRunId);
  assert.equal(duplicate.deduplicated, true);
});

test("active Build rejects legacy and unknown model pairs before saving an attempt", async () => {
  const sessionId = "5a2703a5-8448-436e-b5a0-71d8ebd6d02f";
  const now = new Date("2026-07-18T12:00:00.000Z");
  const database = getDatabase();
  await ensureSession(sessionId);

  for (const [suffix, pair] of [
    ["legacy", { flag_model_version: null, canonical_asset_hash: null }],
    ["unknown", {
      flag_model_version: "flag-model-v1",
      canonical_asset_hash: `sha256:${"f".repeat(64)}`,
    }],
  ] as const) {
    const runId = randomUUID();
    await database.insertBuildRun({
      ...buildRunFixture(sessionId, runId, now.getTime()),
      ...pair,
    });
    await assert.rejects(
      () => getBuildRun(sessionId, runId, now),
      (error) =>
        error instanceof BuildServiceError &&
        error.status === 409 &&
        error.code === "RUN_CONTENT_UNAVAILABLE",
      suffix,
    );
    await assert.rejects(
      () => submitBuildAttempt(sessionId, runId, {
        clientAttemptId: randomUUID(),
        templateId: "vertical-3",
        colorsByRegion: {
          "region-1": "#002395",
          "region-2": "#ffffff",
          "region-3": "#ed2939",
        },
      }, new Date(now.getTime() + 1_000)),
      (error) =>
        error instanceof BuildServiceError && error.code === "RUN_CONTENT_UNAVAILABLE",
      suffix,
    );
    assert.equal((await database.listBuildAttempts(runId)).length, 0);
  }
});

test("Pack Build pins its content version and rejects a stale stored Pack", async () => {
  const sessionId = "b96c4304-d8c3-411a-ad29-a92fdc684ff0";
  const now = new Date("2026-07-18T13:00:00.000Z");
  const pack = findPack("open-flag-foundations");
  assert.ok(pack);
  await ensureSession(sessionId);

  const created = await createBuildRun(
    sessionId,
    "pack",
    packPuzzleId(pack, 1),
    now,
    randomUUID(),
  );
  assert.equal(created.run.packContentVersion, pack.contentVersion);
  assert.equal(created.run.flagModelVersion, "flag-model-v6");
  const stored = await getDatabase().findBuildRun(sessionId, created.run.id);
  assert.equal(stored?.pack_content_version, pack.contentVersion);

  const expiredId = randomUUID();
  await getDatabase().insertBuildRun({
    ...buildRunFixture(sessionId, expiredId, now.getTime()),
    puzzle_id: packPuzzleId(pack, 1),
    mode: "pack",
    pack_key: pack.key,
    pack_content_version: "pack-content-v999",
  });
  await assert.rejects(
    () => getBuildRun(sessionId, expiredId, now),
    (error) =>
      error instanceof BuildServiceError &&
      error.status === 409 &&
      error.code === "PACK_CONTENT_EXPIRED",
  );
});

test("completed legacy Build keeps stored feedback while labelling the current reference as non-exact", async () => {
  const sessionId = "033702ec-5eb9-4ef5-a85e-79adbe0c14ef";
  const now = new Date("2026-07-18T14:00:00.000Z");
  const runId = randomUUID();
  const database = getDatabase();
  await ensureSession(sessionId);
  await database.insertBuildRun({
    ...buildRunFixture(sessionId, runId, now.getTime()),
    flag_model_version: null,
    canonical_asset_hash: null,
    status: "failed",
    attempts_used: 1,
    growth_processed_at: now.getTime(),
    completed_at: now.getTime(),
  });
  await database.insertBuildAttempt({
    id: randomUUID(),
    run_id: runId,
    attempt_index: 1,
    template_id: "vertical-3",
    colors_by_region: {
      "region-1": "#002395",
      "region-2": "#ffffff",
      "region-3": "#ed2939",
    },
    score: 73,
    shape_correct: true,
    feedback: [{
      regionId: "region-1",
      label: "Left",
      color: "#002395",
      status: "correct",
    }],
    submitted_at: now.getTime(),
  });

  const restored = await getBuildRun(sessionId, runId, now);
  assert.equal(restored.run.rulesVersion, "classic-build-v1");
  assert.equal(restored.run.attempts[0]?.score, 73);
  assert.equal(restored.run.attempts[0]?.feedback[0]?.status, "correct");
  assert.ok(restored.run.answer);
  assert.equal(restored.run.flagModelVersion, null);
  assert.equal(restored.run.canonicalAssetHash, null);
});
