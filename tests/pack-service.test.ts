import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { after } from "node:test";

import {
  buildTemplateForPattern,
  targetBuildColors,
} from "@/lib/build-mode";
import { findFlag, PRACTICE_FLAG_CODES_V1 } from "@/lib/flag-catalog";
import { GROWTH_STARTER_PACK_KEY, growthPackKeys } from "@/lib/growth-rewards";
import { packCatalog, parsePackPuzzleId } from "@/lib/packs";
import { createBuildRun, submitBuildAttempt } from "@/server/build-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import { getPackPuzzle, submitResult } from "@/server/game-service";
import { processGrowthPlay } from "@/server/growth-service";
import {
  getPackDetail,
  getPackList,
  PackServiceError,
  recordPackScore,
  requirePackAccess,
} from "@/server/pack-service";
import {
  createRecallRun,
  selectRecallRoundTemplate,
  startRecallRound,
  submitRecallRound,
} from "@/server/recall-service";
import type { RecallRunResponse } from "@/types/api";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

after(() => resetDatabaseForTests());

test("Pack puzzle parsing rejects positions outside the frozen content manifest", () => {
  assert.equal(parsePackPuzzleId("pack:open-flag-foundations:999:bs"), null);
  assert.equal(parsePackPuzzleId("pack:open-flag-foundations:2:fr"), null);
  assert.equal(parsePackPuzzleId("pack:open-flag-foundations:1:fr")?.flag.code, "fr");
});

async function completePackRecall(sessionId: string, initial: RecallRunResponse) {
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

test("Pack catalogue searches countries and keeps Growth access server-authoritative", async () => {
  const sessionId = "66bc8c66-0daa-4d41-9c40-ad22a93dde01";
  const now = new Date("2026-07-17T10:00:00.000Z");
  await ensureSession(sessionId);
  const allPacks = await getPackList(sessionId, "", now);
  assert.equal(allPacks.sections.find((section) => section.key === "open")?.packs.length, 5);
  assert.equal(allPacks.packs.length, 12);
  const assignedCodes = packCatalog.flatMap((pack) => [...pack.flagCodes]);
  assert.deepEqual(
    [...new Set(assignedCodes)].sort(),
    [...PRACTICE_FLAG_CODES_V1].sort(),
  );
  for (const pack of packCatalog) {
    assert.equal(new Set(pack.flagCodes).size, pack.flagCodes.length, pack.key);
  }
  const catalogue = await getPackList(sessionId, "Japan", now);
  assert.ok(catalogue.packs.some((pack) => pack.slug === "flag-foundations"));
  assert.ok(catalogue.packs.every((pack) => pack.countries.includes("Japan")));
  const open = await getPackDetail(sessionId, "flag-foundations", now);
  assert.equal(open.pack.accessStatus, "open");
  assert.equal(open.pack.contentVersion, "pack-content-v2");
  assert.equal(open.pack.progress.stickerCount, 0);
  const symbols = await getPackDetail(sessionId, "world-symbols", now);
  assert.equal(symbols.pack.accessStatus, "open");
  assert.equal(symbols.pack.contentVersion, "pack-content-v1");
  assert.equal(symbols.pack.flagCount, 12);
  assert.deepEqual(
    symbols.pack.flags.map((flag) => flag.flagCode),
    ["ca", "in", "ar", "es", "co", "gh", "sn", "cm", "il", "sg", "ph", "do"],
  );
  const canada = await getPackList(sessionId, "Canada", now);
  assert.deepEqual(canada.packs.map((pack) => pack.slug), ["world-symbols"]);
  const bands = await getPackDetail(sessionId, "bands-and-stars", now);
  assert.equal(bands.pack.key, "open-bands-and-stars");
  assert.equal(bands.pack.accessStatus, "open");
  assert.equal(bands.pack.contentVersion, "pack-content-v1");
  assert.equal(bands.pack.flagCount, 8);
  assert.deepEqual(
    bands.pack.flags.map((flag) => flag.flagCode),
    ["ye", "bo", "pe", "bf", "jo", "ne", "la", "mm"],
  );
  const yemen = await getPackList(sessionId, "Yemen", now);
  assert.deepEqual(yemen.packs.map((pack) => pack.slug), ["bands-and-stars"]);
  const curves = await getPackDetail(sessionId, "curves-and-constellations", now);
  assert.equal(curves.pack.key, "open-curves-and-constellations");
  assert.equal(curves.pack.accessStatus, "open");
  assert.equal(curves.pack.contentVersion, "pack-content-v1");
  assert.deepEqual(
    curves.pack.flags.map((flag) => flag.flagCode),
    ["cn", "us", "za", "tr", "pk", "ma", "dz", "kr"],
  );
  const algeria = await getPackList(sessionId, "Algeria", now);
  assert.deepEqual(algeria.packs.map((pack) => pack.slug), ["curves-and-constellations"]);
  const heraldry = await getPackDetail(sessionId, "heraldry-and-shapes", now);
  assert.equal(heraldry.pack.key, "open-heraldry-and-shapes");
  assert.equal(heraldry.pack.accessStatus, "open");
  assert.equal(heraldry.pack.contentVersion, "pack-content-v1");
  assert.deepEqual(
    heraldry.pack.flags.map((flag) => flag.flagCode),
    ["pt", "hr", "np"],
  );
  const nepal = await getPackList(sessionId, "Nepal", now);
  assert.deepEqual(nepal.packs.map((pack) => pack.slug), ["heraldry-and-shapes"]);
  const locked = await getPackDetail(sessionId, GROWTH_STARTER_PACK_KEY, now);
  assert.equal(locked.pack.accessStatus, "locked");
  await assert.rejects(
    () => requirePackAccess(sessionId, GROWTH_STARTER_PACK_KEY, now),
    (error) => error instanceof PackServiceError && error.code === "PACK_LOCKED",
  );
});

test("six growth steps turn the starter entitlement into usable Pack access", async () => {
  const sessionId = "77bc8c66-0daa-4d41-9c40-ad22a93dde02";
  const now = new Date("2026-07-17T11:00:00.000Z");
  await ensureSession(sessionId);
  for (let index = 0; index < 3; index += 1) {
    await processGrowthPlay(sessionId, {
      sourceKey: `pack-access:${index}`,
      sourceType: "daily_draw",
      mode: "daily",
      dateKey: "2026-07-17",
      requestedSteps: 2,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [...growthPackKeys],
    }, new Date(now.getTime() + index));
  }
  const detail = await getPackDetail(sessionId, GROWTH_STARTER_PACK_KEY, now);
  assert.equal(detail.pack.accessStatus, "unlocked");
  assert.equal(detail.pack.accessSource, "progress_milestone");
  const puzzle = await getPackPuzzle(sessionId, GROWTH_STARTER_PACK_KEY, 1, now);
  assert.equal(puzzle.puzzle.mode, "pack");
  assert.equal(puzzle.puzzle.packKey, GROWTH_STARTER_PACK_KEY);
});

test("Pack Draw and Build save best scores, award Stickers, and count valid play once", async () => {
  const sessionId = "88bc8c66-0daa-4d41-9c40-ad22a93dde03";
  const now = new Date("2026-07-17T12:00:00.000Z");
  await ensureSession(sessionId);
  const drawPuzzle = await getPackPuzzle(sessionId, "flag-foundations", 1, now);
  assert.equal(drawPuzzle.puzzle.flagCode, "fr");
  assert.equal(drawPuzzle.puzzle.modelDetail, "complete");
  const drawFlag = findFlag(drawPuzzle.puzzle.flagCode);
  assert.ok(drawFlag);
  const draw = await submitResult(sessionId, {
    puzzleId: drawPuzzle.puzzle.id,
    mode: "pack",
    drawingDataUrl: flagPatternPngDataUrl(drawFlag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, new Date(now.getTime() + 1_200));
  assert.equal(draw.result.mode, "pack");
  assert.equal(draw.result.score, 100);
  assert.equal(draw.growthAward?.steps, 1);
  assert.equal(draw.packProgress?.latestStickerEarned, true);
  assert.equal(draw.packProgress?.stickerCount, 1);

  const buildPuzzle = await getPackPuzzle(sessionId, "flag-foundations", 9, now);
  assert.equal(buildPuzzle.puzzle.flagCode, "br");
  assert.equal(buildPuzzle.puzzle.modelDetail, "complete");
  const buildFlag = findFlag(buildPuzzle.puzzle.flagCode);
  assert.ok(buildFlag);
  const buildRunId = randomUUID();
  const created = await createBuildRun(
    sessionId,
    "pack",
    buildPuzzle.puzzle.id,
    now,
    buildRunId,
  );
  const duplicate = await createBuildRun(
    sessionId,
    "pack",
    buildPuzzle.puzzle.id,
    now,
    buildRunId,
  );
  assert.equal(duplicate.deduplicated, true);
  const built = await submitBuildAttempt(sessionId, created.run.id, {
    clientAttemptId: randomUUID(),
    templateId: buildTemplateForPattern(buildFlag.pattern),
    colorsByRegion: targetBuildColors(buildFlag.pattern),
  }, new Date(now.getTime() + 1_000));
  assert.equal(built.run.status, "won");
  assert.equal(built.run.growthAward?.steps, 1);
  assert.equal(built.run.packProgress?.stickerCount, 2);
});

test("Pack Recall uses only Pack flags and completing every 85% Sticker awards the Trophy", async () => {
  const sessionId = "99bc8c66-0daa-4d41-9c40-ad22a93dde04";
  const now = new Date("2026-07-17T13:00:00.000Z");
  await ensureSession(sessionId);
  const runId = randomUUID();
  const created = await createRecallRun(
    sessionId,
    "pack",
    now,
    "flag-foundations",
    runId,
  );
  const duplicate = await createRecallRun(
    sessionId,
    "pack",
    now,
    "flag-foundations",
    runId,
  );
  assert.equal(duplicate.deduplicated, true);
  const allowed = new Set(["fr", "de", "jp", "se", "cz", "ch", "jm", "tt", "br", "bs"]);
  assert.ok(allowed.has(created.run.rounds[0]?.flashTarget?.flagCode ?? ""));
  const completed = await completePackRecall(sessionId, created);
  assert.equal(completed.run.status, "completed");
  assert.equal(completed.run.totalPoints, 450);
  assert.ok(
    completed.run.rounds.every((round) => allowed.has(round.result?.flagCode ?? "")),
  );
  assert.equal(completed.run.growthAward?.steps, 1);
  assert.equal(completed.run.packProgress?.stickerCount, 3);

  const beforeFinal = await getPackDetail(sessionId, "flag-foundations", now);
  const missingFlags = beforeFinal.pack.flags.filter((flag) => !flag.stickerEarned);
  assert.ok(missingFlags.length > 0);
  let final = completed.run.packProgress!;
  for (const [index, missingFlag] of missingFlags.entries()) {
    final = await recordPackScore(sessionId, {
      packKey: "open-flag-foundations",
      flagCode: missingFlag.flagCode,
      score: 100,
      activity: "draw",
      sourceKey: `pack-final-sticker:${missingFlag.flagCode}`,
    }, new Date(now.getTime() + 20_000 + index));
  }
  assert.equal(final.stickerCount, 10);
  assert.equal(final.trophyEarned, true);
  assert.equal(final.latestTrophyEarned, true);
  const lastMissingFlag = missingFlags.at(-1)!;
  const repeated = await recordPackScore(sessionId, {
    packKey: "open-flag-foundations",
    flagCode: lastMissingFlag.flagCode,
    score: 100,
    activity: "draw",
    sourceKey: `pack-final-sticker:${lastMissingFlag.flagCode}`,
  }, new Date(now.getTime() + 21_000));
  assert.equal(repeated.stickerCount, 10);
  assert.equal(repeated.latestTrophyEarned, true);
});

test("Pack content v2 keeps an earlier Trophy but requires the expanded Sticker Book for the current Trophy", async () => {
  const sessionId = "aabc8c66-0daa-4d41-9c40-ad22a93dde05";
  const now = new Date("2026-07-17T14:00:00.000Z");
  await ensureSession(sessionId);
  const legacyFlags = ["fr", "de", "jp", "se"];
  for (const [index, flagCode] of legacyFlags.entries()) {
    await getDatabase().recordPackScore({
      sessionId,
      packKey: "open-flag-foundations",
      flagCode,
      score: 100,
      activity: "draw",
      sourceKey: `legacy-pack:${flagCode}`,
      stickerThreshold: 85,
      packFlagCount: legacyFlags.length,
      contentVersion: "pack-content-v1",
      now: now.getTime() + index,
    });
  }

  const expanded = await getPackDetail(sessionId, "flag-foundations", now);
  assert.equal(expanded.pack.contentVersion, "pack-content-v2");
  assert.equal(expanded.pack.progress.stickerCount, 4);
  assert.equal(expanded.pack.progress.trophyEarned, false);
  assert.equal(expanded.pack.progress.legacyTrophyEarned, true);

  let current = expanded.pack.progress;
  for (const [index, flag] of expanded.pack.flags.filter((item) => !item.stickerEarned).entries()) {
    current = await recordPackScore(sessionId, {
      packKey: "open-flag-foundations",
      flagCode: flag.flagCode,
      score: 100,
      activity: "build",
      sourceKey: `expanded-pack:${flag.flagCode}`,
    }, new Date(now.getTime() + 1_000 + index));
  }
  assert.equal(current.stickerCount, 10);
  assert.equal(current.trophyEarned, true);
  assert.equal(current.legacyTrophyEarned, false);
});
