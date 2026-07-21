import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { dailyFlagEntry, findFlag, utcDateKey } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  confirmAccountMerge,
  createRecoveryProfile,
  previewAccountMerge,
} from "@/server/account-service";
import {
  acceptDrawChallenge,
  ChallengeServiceError,
  createDrawChallenge,
  createDrawChallengeRematch,
  drawChallengeTokenHash,
  getDrawChallenge,
  submitDrawChallengeEntry,
} from "@/server/challenge-service";
import { getGallery, getWorldMap } from "@/server/collection-service";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import { getStats } from "@/server/game-service";
import { createResultShare, ShareServiceError } from "@/server/share-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_CHALLENGE_SECRET = "test-only-draw-challenge-secret-with-more-than-32-characters";

const creator = "18111111-1111-4111-8111-111111111111";
const opponent = "18222222-2222-4222-8222-222222222222";
const outsider = "18333333-3333-4333-8333-333333333333";
const origin = "https://local.vexle.test";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

function primitiveValues(value: unknown): unknown[] {
  if (value === null || typeof value !== "object") return [value];
  return Object.values(value).flatMap((item) => primitiveValues(item));
}

async function sourceResult(
  sessionId: string,
  input: { mode?: "daily" | "practice"; dateKey?: string; flagCode?: string; now: Date } ,
) {
  const mode = input.mode ?? "practice";
  const flag = findFlag(input.flagCode ?? "fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await getDatabase().ensureSession(sessionId, input.now.getTime());
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: mode === "daily"
      ? `daily:${input.dateKey}:${flag.code}`
      : `practice:${flag.code}`,
    date_key: input.dateKey ?? null,
    mode,
    flag_code: flag.code,
    score: 88,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: sampleDrawingTimeline(),
    drawing_png_base64: Buffer.from(`creator:${flag.code}`).toString("base64"),
    created_at: input.now.getTime(),
  });
}

test("Practice Challenge is idempotent, no-spoiler, participant-only, and isolated from public projections", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const source = await sourceResult(creator, { now });
  await getDatabase().ensureSession(opponent, now.getTime());
  await getDatabase().ensureSession(outsider, now.getTime());
  const requestId = "18444444-4444-4444-8444-444444444444";

  const beforeGrowth = await getDatabase().getGrowthProgress(opponent);
  const created = await createDrawChallenge(creator, source.id, requestId, origin, now);
  const repeated = await createDrawChallenge(creator, source.id, requestId, origin, now);
  assert.equal(repeated.challenge.url, created.challenge.url);
  assert.equal(repeated.challenge.deduplicated, true);
  const token = tokenFrom(created.challenge.url);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const anonymousOpen = await getDrawChallenge(null, token, now);
  assert.equal(anonymousOpen.challenge.state, "open");
  assert.equal(anonymousOpen.challenge.viewerRole, "guest");
  assert.equal(
    anonymousOpen.challenge.state === "open" ? anonymousOpen.challenge.canAccept : false,
    true,
  );
  const stored = await getDatabase().findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.ok(stored);
  assert.notEqual(stored.challenge.token_hash, token);

  const open = await getDrawChallenge(opponent, token, now);
  assert.equal(open.challenge.state, "open");
  assert.equal(open.challenge.viewerRole, "guest");
  assert.equal(JSON.stringify(open).includes("creator:"), false);
  assert.equal(JSON.stringify(open).includes("88"), false);
  await assert.rejects(
    () => acceptDrawChallenge(creator, token, now),
    (error) => error instanceof ChallengeServiceError && error.code === "CHALLENGE_SELF_ACCEPT",
  );

  const accepted = await acceptDrawChallenge(opponent, token, now);
  assert.equal(accepted.challenge.state, "accepted");
  assert.equal(accepted.challenge.viewerRole, "opponent");
  assert.equal(accepted.challenge.action, "draw_challenge");
  assert.equal(await getDatabase().getGrowthProgress(opponent), beforeGrowth);

  const acceptedRecord = await getDatabase().findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.ok(acceptedRecord?.opponentEntry);
  const acceptedValues = primitiveValues(accepted);
  for (const internalId of [
    acceptedRecord.challenge.id,
    acceptedRecord.creatorEntry.id,
    acceptedRecord.opponentEntry.id,
    acceptedRecord.creatorResult!.id,
  ]) {
    assert.equal(
      acceptedValues.includes(internalId),
      false,
      `Accepted Challenge response leaked internal identifier ${internalId}.`,
    );
  }

  const puzzle = accepted.challenge.state === "accepted" ? accepted.challenge.puzzle : null;
  assert.ok(puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const completed = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18555555-5555-4555-8555-555555555555",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_000));
  assert.equal(completed.challenge.state, "completed");
  assert.equal(completed.challenge.comparison?.opponent.score, 100);
  assert.match(
    completed.challenge.comparison?.referenceDataUrl ?? "",
    /^data:image\/png;base64,[A-Za-z0-9+/=]+$/,
  );
  assert.equal(
    JSON.stringify(completed.challenge.comparison).includes(provenance.canonicalAssetHash),
    false,
  );
  assert.equal(completed.challenge.growthAward?.steps, 1);

  const retry = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18555555-5555-4555-8555-555555555555",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 3_000));
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.challenge.state, "completed");
  if (retry.challenge.state !== "completed") assert.fail("Expected a completed Challenge retry.");
  assert.equal(retry.challenge.growthAward?.deduplicated, true);

  const creatorView = await getDrawChallenge(creator, token, new Date(now.getTime() + 3_000));
  assert.ok(creatorView.challenge.state === "completed" && creatorView.challenge.comparison);
  assert.equal(creatorView.challenge.growthAward, null);
  const afterInviteTtl = await getDrawChallenge(
    creator,
    token,
    new Date(now.getTime() + 8 * 24 * 60 * 60_000),
  );
  assert.equal(afterInviteTtl.challenge.state, "completed");
  assert.ok(afterInviteTtl.challenge.state === "completed" && afterInviteTtl.challenge.comparison);
  const retryAfterInviteTtl = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18555555-5555-4555-8555-555555555555",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 8 * 24 * 60 * 60_000));
  assert.equal(retryAfterInviteTtl.deduplicated, true);
  assert.equal(retryAfterInviteTtl.challenge.state, "completed");
  const outsiderView = await getDrawChallenge(outsider, token, new Date(now.getTime() + 3_000));
  assert.equal(outsiderView.challenge.state, "completed");
  assert.equal(outsiderView.challenge.comparison, null);

  assert.deepEqual(await getStats(opponent, now), {
    today: null,
    best: 0,
    streak: 0,
    playedDaily: 0,
    practiceCount: 0,
  });
  assert.equal((await getGallery(opponent)).total, 0);
  assert.equal((await getWorldMap(opponent)).unlocked, 0);
  const completedRecord = await getDatabase().findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.ok(completedRecord?.opponentResult);
  await assert.rejects(
    () => createResultShare(opponent, completedRecord.opponentResult!.id, origin, now),
    (error) => error instanceof ShareServiceError && error.code === "RESULT_NOT_FOUND",
  );
});

test("participant-only Rematch creates one child with two fresh immutable drawings", async () => {
  const now = new Date("2026-07-18T14:00:00.000Z");
  const database = getDatabase();
  const source = await sourceResult(creator, { now });
  await database.ensureSession(opponent, now.getTime());
  await database.ensureSession(outsider, now.getTime());
  const parent = await createDrawChallenge(
    creator,
    source.id,
    "29111111-1111-4111-8111-111111111111",
    origin,
    now,
  );
  const parentToken = tokenFrom(parent.challenge.url);
  const parentAccepted = await acceptDrawChallenge(
    opponent,
    parentToken,
    new Date(now.getTime() + 100),
  );
  assert.equal(parentAccepted.challenge.state, "accepted");
  const parentPuzzle = parentAccepted.challenge.state === "accepted"
    ? parentAccepted.challenge.puzzle
    : null;
  assert.ok(parentPuzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await submitDrawChallengeEntry(opponent, parentToken, {
    kind: "draw_challenge",
    submissionRequestId: "29222222-2222-4222-8222-222222222222",
    puzzleId: parentPuzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_100));

  const [creatorCreate, opponentCreate] = await Promise.all([
    createDrawChallengeRematch(
      creator,
      parentToken,
      "29333333-3333-4333-8333-333333333333",
      origin,
      new Date(now.getTime() + 3_000),
    ),
    createDrawChallengeRematch(
      opponent,
      parentToken,
      "29444444-4444-4444-8444-444444444444",
      origin,
      new Date(now.getTime() + 3_000),
    ),
  ]);
  assert.equal(opponentCreate.challenge.url, creatorCreate.challenge.url);
  assert.equal(creatorCreate.challenge.kind, "rematch");
  assert.notEqual(creatorCreate.challenge.url, parent.challenge.url);
  const childToken = tokenFrom(creatorCreate.challenge.url);
  const child = await database.findDrawChallengeByTokenHash(drawChallengeTokenHash(childToken));
  assert.ok(child);
  assert.equal(child.challenge.challenge_kind, "rematch");
  assert.equal(child.challenge.parent_challenge_id !== null, true);
  assert.equal(child.challenge.flag_code, "fr");
  assert.equal(child.challenge.flag_model_version, provenance.flagModelVersion);
  assert.equal(child.challenge.canonical_asset_hash, provenance.canonicalAssetHash);
  assert.equal(child.creatorEntry.result_id, null);
  assert.equal(child.creatorResult, null);
  assert.equal(child.opponentEntry, null);

  const childCreator = child.creatorEntry.session_id;
  const intendedOpponent = child.challenge.intended_opponent_session_id;
  assert.ok(intendedOpponent);
  assert.notEqual(childCreator, intendedOpponent);
  assert.deepEqual(new Set([childCreator, intendedOpponent]), new Set([creator, opponent]));

  const pendingOpponentExport = await database.exportAccountData(intendedOpponent);
  const pendingRematches = pendingOpponentExport.data.drawChallenges as Array<Record<string, unknown>>;
  const pendingRematch = pendingRematches.find((item) => item.challengeKind === "rematch");
  assert.ok(pendingRematch);
  assert.equal(pendingRematch.parentChallengeId, child.challenge.parent_challenge_id);
  assert.equal(pendingRematch.role, "opponent");
  assert.equal(pendingRematch.ownEntry, null);
  const pendingExportJson = JSON.stringify(pendingRematch);
  assert.equal(pendingExportJson.includes(child.challenge.token_hash), false);
  assert.equal(pendingExportJson.includes(childCreator), false);
  assert.equal(pendingExportJson.includes(intendedOpponent), false);
  assert.equal(pendingExportJson.includes("drawingDataUrl"), false);

  const outsiderView = await getDrawChallenge(outsider, childToken, new Date(now.getTime() + 3_100));
  assert.equal(outsiderView.challenge.state, "accepted");
  assert.equal(outsiderView.challenge.viewerRole, "guest");
  assert.equal(outsiderView.challenge.state === "accepted" ? outsiderView.challenge.action : null, "claimed");
  assert.equal(JSON.stringify(outsiderView).includes("France"), false);
  assert.equal(JSON.stringify(outsiderView).includes("sourceMode"), false);
  assert.equal(JSON.stringify(outsiderView).includes("prompt"), false);
  await assert.rejects(
    () => acceptDrawChallenge(outsider, childToken, new Date(now.getTime() + 3_200)),
    (error) => error instanceof ChallengeServiceError && error.code === "CHALLENGE_NOT_FOUND",
  );

  const creatorView = await getDrawChallenge(childCreator, childToken, new Date(now.getTime() + 3_200));
  assert.equal(creatorView.challenge.state, "accepted");
  const creatorPuzzle = creatorView.challenge.state === "accepted" ? creatorView.challenge.puzzle : null;
  assert.ok(creatorPuzzle);
  const creatorSubmitted = await submitDrawChallengeEntry(childCreator, childToken, {
    kind: "draw_challenge",
    submissionRequestId: "29555555-5555-4555-8555-555555555555",
    puzzleId: creatorPuzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 5_100));
  assert.equal(creatorSubmitted.challenge.state, "accepted");
  if (creatorSubmitted.challenge.state !== "accepted") assert.fail("Expected a waiting Rematch.");
  assert.equal(creatorSubmitted.challenge.action, "wait_for_opponent");
  assert.equal(creatorSubmitted.challenge.waitingFor, "acceptance");
  assert.equal(JSON.stringify(creatorSubmitted).includes("drawingDataUrl"), false);

  const intendedOpen = await getDrawChallenge(intendedOpponent, childToken, new Date(now.getTime() + 5_200));
  assert.equal(intendedOpen.challenge.state, "open");
  assert.equal(intendedOpen.challenge.viewerRole, "opponent");
  const intendedAccepted = await acceptDrawChallenge(
    intendedOpponent,
    childToken,
    new Date(now.getTime() + 5_300),
  );
  assert.equal(intendedAccepted.challenge.state, "accepted");
  const opponentPuzzle = intendedAccepted.challenge.state === "accepted"
    ? intendedAccepted.challenge.puzzle
    : null;
  assert.ok(opponentPuzzle);
  const completed = await submitDrawChallengeEntry(intendedOpponent, childToken, {
    kind: "draw_challenge",
    submissionRequestId: "29666666-6666-4666-8666-666666666666",
    puzzleId: opponentPuzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 7_400));
  assert.equal(completed.challenge.state, "completed");
  if (completed.challenge.state !== "completed") assert.fail("Expected a completed Rematch.");
  assert.equal(completed.challenge.kind, "rematch");
  assert.ok(completed.challenge.comparison);
  assert.equal(completed.challenge.comparison.creator.score, 100);
  assert.equal(completed.challenge.comparison.opponent.score, 100);
  assert.equal(completed.challenge.growthAward?.steps, 1);

  const completedChild = await database.findDrawChallengeByTokenHash(drawChallengeTokenHash(childToken));
  assert.ok(completedChild?.creatorResult);
  assert.ok(completedChild.opponentResult);
  assert.equal(completedChild.creatorResult.mode, "challenge");
  assert.equal(completedChild.opponentResult.mode, "challenge");
  assert.notEqual(completedChild.creatorResult.id, source.id);
  assert.notEqual(completedChild.opponentResult.id, source.id);

  const retryExistingChild = await createDrawChallengeRematch(
    intendedOpponent,
    parentToken,
    "29777777-7777-4777-8777-777777777777",
    origin,
    new Date(now.getTime() + 8_000),
  );
  assert.equal(retryExistingChild.challenge.url, creatorCreate.challenge.url);
  assert.equal(retryExistingChild.challenge.deduplicated, true);
  const parentAfter = await getDrawChallenge(creator, parentToken, new Date(now.getTime() + 8_000));
  assert.equal(parentAfter.challenge.state, "completed");
  assert.equal(parentAfter.challenge.kind, "source");

  const nextRound = await createDrawChallengeRematch(
    intendedOpponent,
    childToken,
    "2ddddddd-dddd-4ddd-8ddd-dddddddddddd",
    origin,
    new Date(now.getTime() + 8_100),
  );
  assert.notEqual(nextRound.challenge.url, creatorCreate.challenge.url);
  const nextToken = tokenFrom(nextRound.challenge.url);
  const nextIntendedOpen = await getDrawChallenge(
    childCreator,
    nextToken,
    new Date(now.getTime() + 8_200),
  );
  assert.equal(nextIntendedOpen.challenge.state, "open");
  const nextIntendedAccepted = await acceptDrawChallenge(
    childCreator,
    nextToken,
    new Date(now.getTime() + 8_300),
  );
  assert.ok(
    nextIntendedAccepted.challenge.state === "accepted" &&
      nextIntendedAccepted.challenge.puzzle,
  );
  const nextOpponentFirst = await submitDrawChallengeEntry(childCreator, nextToken, {
    kind: "draw_challenge",
    submissionRequestId: "2eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    puzzleId: nextIntendedAccepted.challenge.puzzle!.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 10_400));
  assert.equal(nextOpponentFirst.challenge.state, "accepted");
  if (
    nextOpponentFirst.challenge.state !== "accepted" ||
    nextOpponentFirst.challenge.action !== "wait_for_opponent"
  ) assert.fail("Expected the next Rematch to wait.");
  assert.equal(nextOpponentFirst.challenge.waitingFor, "submission");
  const nextCreatorView = await getDrawChallenge(
    intendedOpponent,
    nextToken,
    new Date(now.getTime() + 10_500),
  );
  assert.ok(nextCreatorView.challenge.state === "accepted" && nextCreatorView.challenge.puzzle);
  const nextCompleted = await submitDrawChallengeEntry(intendedOpponent, nextToken, {
    kind: "draw_challenge",
    submissionRequestId: "2fffffff-ffff-4fff-8fff-ffffffffffff",
    puzzleId: nextCreatorView.challenge.puzzle!.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 12_600));
  assert.equal(nextCompleted.challenge.state, "completed");
  assert.equal(nextCompleted.challenge.kind, "rematch");
});

test("an expired unfinished Rematch is replaced only by another explicit participant create", async () => {
  const now = new Date("2026-07-18T16:00:00.000Z");
  const source = await sourceResult(creator, { now });
  await getDatabase().ensureSession(opponent, now.getTime());
  const parent = await createDrawChallenge(
    creator,
    source.id,
    "29888888-8888-4888-8888-888888888888",
    origin,
    now,
  );
  const parentToken = tokenFrom(parent.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, parentToken, new Date(now.getTime() + 100));
  assert.ok(accepted.challenge.state === "accepted" && accepted.challenge.puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await submitDrawChallengeEntry(opponent, parentToken, {
    kind: "draw_challenge",
    submissionRequestId: "29999999-9999-4999-8999-999999999999",
    puzzleId: accepted.challenge.puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_100));
  const first = await createDrawChallengeRematch(
    creator,
    parentToken,
    "2aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    origin,
    new Date(now.getTime() + 3_000),
  );
  const beforeExpiry = await createDrawChallengeRematch(
    opponent,
    parentToken,
    "2bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    origin,
    new Date(now.getTime() + 4_000),
  );
  assert.equal(beforeExpiry.challenge.url, first.challenge.url);
  const afterExpiryAt = new Date(now.getTime() + 8 * 24 * 60 * 60_000);
  const replacement = await createDrawChallengeRematch(
    opponent,
    parentToken,
    "2ccccccc-cccc-4ccc-8ccc-cccccccccccc",
    origin,
    afterExpiryAt,
  );
  assert.notEqual(replacement.challenge.url, first.challenge.url);
  const firstRecord = await getDatabase().findDrawChallengeByTokenHash(
    drawChallengeTokenHash(tokenFrom(first.challenge.url)),
  );
  assert.equal(firstRecord?.challenge.status, "cancelled");
  assert.equal(firstRecord?.challenge.cancel_reason, "expired_replaced");
});

test("current Daily remains hidden before acceptance and binds one saved authoritative result with no Challenge Growth", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const dateKey = utcDateKey(now);
  const flag = dailyFlagEntry(dateKey);
  const source = await sourceResult(creator, {
    now,
    mode: "daily",
    dateKey,
    flagCode: flag.code,
  });
  const saved = await sourceResult(opponent, {
    now: new Date(now.getTime() + 1),
    mode: "daily",
    dateKey,
    flagCode: flag.code,
  });
  assert.ok(saved.id > 0);
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18666666-6666-4666-8666-666666666666",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);
  const open = await getDrawChallenge(outsider, token, now);
  assert.equal(open.challenge.state, "open");
  assert.deepEqual(open.challenge.prompt, { sourceMode: "daily", country: null, usesCurrentDaily: true });

  const accepted = await acceptDrawChallenge(opponent, token, now);
  assert.equal(accepted.challenge.state, "accepted");
  assert.equal(accepted.challenge.action, "bind_saved_daily");
  const before = await getDatabase().getGrowthProgress(opponent);
  const completed = await submitDrawChallengeEntry(opponent, token, {
    kind: "bind_daily",
    submissionRequestId: "18777777-7777-4777-8777-777777777777",
  }, now);
  assert.equal(completed.challenge.state, "completed");
  assert.equal(completed.challenge.growthAward, null);
  assert.deepEqual(await getDatabase().getGrowthProgress(opponent), before);
});

test("server time projects expiry and blocks acceptance without entitlement writes", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const source = await sourceResult(creator, { now });
  await getDatabase().ensureSession(opponent, now.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18888888-8888-4888-8888-888888888888",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);
  const afterExpiry = new Date(Date.parse(created.challenge.expiresAt) + 1);
  assert.equal((await getDrawChallenge(opponent, token, afterExpiry)).challenge.state, "expired");
  assert.equal((await acceptDrawChallenge(opponent, token, afterExpiry)).challenge.state, "expired");
  assert.equal(await getDatabase().getGrowthProgress(opponent), undefined);
});

test("Challenge Growth requires both a meaningful timeline and server-observed play time", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const source = await sourceResult(creator, { now });
  await getDatabase().ensureSession(opponent, now.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18444444-4444-4444-8444-444444444445",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, token, now);
  assert.equal(accepted.challenge.state, "accepted");
  const puzzle = accepted.challenge.state === "accepted" ? accepted.challenge.puzzle : null;
  assert.ok(puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const completed = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18555555-5555-4555-8555-555555555556",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 100));
  assert.equal(completed.challenge.state, "completed");
  assert.equal(completed.challenge.growthAward?.steps, 0);
  assert.equal(completed.challenge.growthAward?.reason, "response_too_fast");
});

test("a UTC reset converts the preserved old Daily canvas into an explicit independent Challenge result", async () => {
  const beforeReset = new Date("2026-07-18T23:59:50.000Z");
  const dateKey = utcDateKey(beforeReset);
  const flag = dailyFlagEntry(dateKey);
  const source = await sourceResult(creator, {
    now: beforeReset,
    mode: "daily",
    dateKey,
    flagCode: flag.code,
  });
  await getDatabase().ensureSession(opponent, beforeReset.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18999999-9999-4999-8999-999999999999",
    origin,
    beforeReset,
  );
  const token = tokenFrom(created.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, token, beforeReset);
  assert.equal(accepted.challenge.state, "accepted");
  assert.equal(accepted.challenge.action, "complete_current_daily");
  assert.ok(accepted.challenge.puzzle);
  const provenance = currentFlagModelProvenance(flag);
  const afterReset = new Date("2026-07-19T00:00:01.000Z");
  const completed = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18000000-0000-4000-8000-000000000001",
    puzzleId: accepted.challenge.puzzle!.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, afterReset);
  assert.equal(completed.challenge.state, "completed");
  const stored = await getDatabase().findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.equal(stored?.opponentResult?.mode, "challenge");
  assert.equal(await getDatabase().findDailyResult(opponent, dateKey), undefined);
  assert.equal(completed.challenge.growthAward?.steps, 1);
});

test("a cross-UTC idempotent retry attributes repaired Challenge Growth to the original result date", async () => {
  const createdAt = new Date("2026-07-18T23:59:50.000Z");
  const completedAt = new Date("2026-07-18T23:59:59.000Z");
  const retryAt = new Date("2026-07-19T00:00:10.000Z");
  const source = await sourceResult(creator, { now: createdAt });
  await getDatabase().ensureSession(opponent, createdAt.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18000000-0000-4000-8000-000000000002",
    origin,
    createdAt,
  );
  const token = tokenFrom(created.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, token, createdAt);
  assert.equal(accepted.challenge.state, "accepted");
  assert.ok(accepted.challenge.puzzle);

  const database = getDatabase();
  const acceptedRecord = await database.findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.ok(acceptedRecord?.opponentEntry);
  const flag = findFlag(acceptedRecord.challenge.flag_code)!;
  const provenance = currentFlagModelProvenance(flag);
  const atomicCompletion = await database.completeDrawChallengeWithNewResult({
    tokenHash: drawChallengeTokenHash(token),
    sessionId: opponent,
    submissionRequestId: "18000000-0000-4000-8000-000000000003",
    result: {
      session_id: opponent,
      puzzle_id: `challenge:${acceptedRecord.challenge.id}:${acceptedRecord.challenge.flag_code}`,
      date_key: null,
      mode: "challenge",
      flag_code: acceptedRecord.challenge.flag_code,
      score: 93,
      algorithm_version: acceptedRecord.challenge.algorithm_version,
      flag_model_version: acceptedRecord.challenge.flag_model_version,
      canonical_asset_hash: acceptedRecord.challenge.canonical_asset_hash,
      score_breakdown: null,
      drawing_timeline: sampleDrawingTimeline(),
      drawing_png_base64: Buffer.from("opponent:fr").toString("base64"),
      created_at: completedAt.getTime(),
    },
    now: completedAt.getTime(),
  });
  assert.equal(atomicCompletion.record.challenge.status, "completed");
  assert.equal(atomicCompletion.result.created_at, completedAt.getTime());
  const growthSourceKey = `challenge-entry:${acceptedRecord.opponentEntry.id}`;
  assert.equal(await database.findGrowthAward(opponent, growthSourceKey), undefined);

  const retry = await submitDrawChallengeEntry(opponent, token, {
    kind: "draw_challenge",
    submissionRequestId: "18000000-0000-4000-8000-000000000004",
    puzzleId: accepted.challenge.puzzle!.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, retryAt);
  assert.equal(retry.deduplicated, true);
  assert.equal(retry.challenge.state, "completed");

  const repairedAward = await database.findGrowthAward(opponent, growthSourceKey);
  assert.equal(repairedAward?.awarded_steps, 1);
  const progress = await database.getGrowthProgress(opponent);
  assert.equal(progress?.counted_date_key, "2026-07-18");
  assert.equal(progress?.practice_steps_today, 1);
  assert.equal(progress?.total_growth_steps, 1);
});

test("self-merge after a completed Challenge retry cannot recreate its voided Growth", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const source = await sourceResult(creator, { now });
  await getDatabase().ensureSession(opponent, now.getTime());
  const created = await createDrawChallenge(
    creator,
    source.id,
    "18000000-0000-4000-8000-000000000005",
    origin,
    now,
  );
  const token = tokenFrom(created.challenge.url);
  const accepted = await acceptDrawChallenge(opponent, token, now);
  assert.equal(accepted.challenge.state, "accepted");
  assert.ok(accepted.challenge.puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  const submission = {
    kind: "draw_challenge" as const,
    submissionRequestId: "18000000-0000-4000-8000-000000000006",
    puzzleId: accepted.challenge.puzzle!.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  };
  const completed = await submitDrawChallengeEntry(
    opponent,
    token,
    submission,
    new Date(now.getTime() + 1_000),
  );
  assert.equal(completed.challenge.state, "completed");

  const database = getDatabase();
  const completedRecord = await database.findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.ok(completedRecord?.opponentEntry);
  const growthSourceKey = `challenge-entry:${completedRecord.opponentEntry.id}`;
  assert.equal((await database.findGrowthAward(opponent, growthSourceKey))?.awarded_steps, 1);

  const mergeAt = new Date(now.getTime() + 2_000);
  const profile = await createRecoveryProfile(creator, mergeAt);
  const preview = await previewAccountMerge(opponent, profile.recoveryCode, mergeAt);
  await confirmAccountMerge(opponent, preview.mergeToken, mergeAt);

  const voided = await database.findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  assert.equal(voided?.challenge.status, "cancelled");
  assert.equal(voided?.challenge.cancel_reason, "void_self_merge");
  assert.equal(await database.findGrowthAward(creator, growthSourceKey), undefined);
  assert.equal((await database.getGrowthProgress(creator))?.total_growth_steps ?? 0, 0);

  await assert.rejects(
    () => submitDrawChallengeEntry(
      opponent,
      token,
      submission,
      new Date(now.getTime() + 3_000),
    ),
    (error) => error instanceof ChallengeServiceError && error.code === "CHALLENGE_UNAVAILABLE",
  );
  assert.equal(await database.findGrowthAward(creator, growthSourceKey), undefined);
  assert.equal((await database.getGrowthProgress(creator))?.total_growth_steps ?? 0, 0);
});
