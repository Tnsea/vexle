import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import { findFlag, PRACTICE_FLAG_CODES_V1 } from "@/lib/flag-catalog";
import { GROWTH_STARTER_PACK_KEY, growthPackKeys } from "@/lib/growth-rewards";
import { findPack } from "@/lib/packs";
import { partyWorldPoolSnapshot } from "@/lib/party-pools";
import {
  confirmAccountMerge,
  createRecoveryProfile,
  previewAccountMerge,
} from "@/server/account-service";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import { processGrowthPlay } from "@/server/growth-service";
import {
  createPartyLobby,
  getPartyLobby,
  getPartyRecap,
  getPublicPartyInvite,
  joinPartyByInvite,
  joinPartyByCode,
  listPartyEvents,
  mutatePartyLobby,
  PartyServiceError,
  savePartyDraft,
  submitPartyDrawing,
} from "@/server/party-service";
import { flagPatternPngDataUrl, sampleDrawingTimeline, solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PARTY_SECRET = "test-only-party-secret-with-at-least-thirty-two-characters";

const origin = "https://local.vexle.test";
const host = "43111111-1111-4111-8111-111111111111";
const guest = "43222222-2222-4222-8222-222222222222";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function ensureSessions(...sessionIds: string[]) {
  for (const sessionId of sessionIds) await getDatabase().ensureSession(sessionId, 0);
}

test("Party create/join is idempotent, digest-only and private before round lock", async () => {
  const now = new Date("2026-07-19T10:00:00.000Z");
  await ensureSessions(host, guest);
  const requestId = "43333333-3333-4333-8333-333333333333";
  const created = await createPartyLobby(host, { displayName: "Host flagger", requestId }, origin, now);
  const repeated = await createPartyLobby(host, { displayName: "Host flagger", requestId }, origin, now);
  assert.equal(repeated.lobby.id, created.lobby.id);
  assert.equal(repeated.deduplicated, true);
  assert.match(created.capability.roomCode, /^[A-HJ-NP-Z2-9]{8}$/);
  const token = tokenFrom(created.capability.inviteUrl);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.equal(JSON.stringify(created).includes("sha256:"), false);

  const preview = await getPublicPartyInvite(token, now);
  assert.deepEqual(preview.invite, {
    status: "available",
    hostDisplayName: "Host flagger",
    playerCount: 1,
    maxPlayers: 6,
    mode: "Draw Battle",
    recallDifficulty: null,
    poolTitle: "Classics",
    poolFlagCount: 16,
  });
  const joined = await joinPartyByInvite(
    guest,
    token,
    { displayName: "Guest flagger", requestId: "43444444-4444-4444-8444-444444444444" },
    origin,
    now,
  );
  assert.equal(joined.outcome, "joined");
  assert.equal(joined.players.length, 2);
  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready",
    ready: true,
    requestId: "43555555-5555-4555-8555-555555555555",
  }, origin, now);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready",
    ready: true,
    requestId: "43666666-6666-4666-8666-666666666666",
  }, origin, now);
  const active = await mutatePartyLobby(host, created.lobby.id, {
    action: "start",
    requestId: "43777777-7777-4777-8777-777777777777",
  }, origin, now);
  assert.equal(active.lobby.status, "round-active");
  assert.ok(active.round?.submissionNonce);

  const flag = findFlag(active.round!.puzzle!.flagCode)!;
  const hostSubmitted = await submitPartyDrawing(host, created.lobby.id, {
    roundId: active.round!.id,
    requestId: "43888888-8888-4888-8888-888888888888",
    submissionNonce: active.round!.submissionNonce!,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, origin, new Date(now.getTime() + 2_000));
  assert.equal(hostSubmitted.round?.viewerSubmitted, true);
  assert.deepEqual(hostSubmitted.round?.submissions, []);
  const guestBeforeLock = await getPartyLobby(
    guest,
    created.lobby.id,
    origin,
    new Date(now.getTime() + 2_100),
  );
  assert.equal(guestBeforeLock.round?.viewerSubmitted, false);
  assert.deepEqual(guestBeforeLock.round?.submissions, []);
  assert.equal(JSON.stringify(guestBeforeLock).includes("data:image/png"), false);
});

test("Party flag pools are Host-filtered, reset Ready atomically and drive the round snapshot", async () => {
  const now = new Date("2026-07-19T10:30:00.000Z");
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Pool host",
    requestId: randomUUID(),
  }, origin, now);
  assert.equal(created.lobby.pool.id, "classics");
  assert.deepEqual(
    created.viewer.poolOptions.map((pool) => pool.id),
    ["classics", "world"],
  );
  assert.equal(JSON.stringify(created).includes("pool_flag_codes"), false);
  assert.equal(JSON.stringify(created).includes("pool_digest"), false);

  const joined = await joinPartyByInvite(guest, tokenFrom(created.capability.inviteUrl), {
    displayName: "Pool guest",
    requestId: randomUUID(),
  }, origin, now);
  assert.deepEqual(joined.viewer.poolOptions, []);
  assert.deepEqual(joined.lobby.pool, created.lobby.pool);

  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, now);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, now);
  const beforeConfigure = await getPartyLobby(host, created.lobby.id, origin, now);
  const configured = await mutatePartyLobby(host, created.lobby.id, {
    action: "configure",
    mode: "draw",
    poolId: "world",
    requestId: randomUUID(),
  }, origin, now);
  assert.equal(configured.lobby.pool.id, "world");
  assert.equal(configured.lobby.pool.flagCount, PRACTICE_FLAG_CODES_V1.length);
  assert.equal(configured.serverSequence, beforeConfigure.serverSequence + 1);
  assert.equal(configured.players.every((player) => !player.ready), true);
  const configuredEvents = await listPartyEvents(host, created.lobby.id, 0, now);
  const poolEvent = configuredEvents.find((event) =>
    event.type === "lobby.configured" && event.payload.poolId === "world"
  );
  assert.ok(poolEvent);
  assert.equal(JSON.stringify(poolEvent).includes("flagCodes"), false);
  assert.equal(JSON.stringify(poolEvent).includes("digest"), false);

  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, now);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, now);
  const beforeNoop = await getPartyLobby(host, created.lobby.id, origin, now);
  const noOp = await mutatePartyLobby(host, created.lobby.id, {
    action: "configure",
    mode: "draw",
    poolId: "world",
    requestId: randomUUID(),
  }, origin, now);
  assert.equal(noOp.serverSequence, beforeNoop.serverSequence);
  assert.equal(noOp.players.every((player) => player.ready), true);

  const active = await mutatePartyLobby(host, created.lobby.id, {
    action: "start",
    requestId: randomUUID(),
  }, origin, now);
  assert.ok(active.round?.puzzle?.flagCode);
  assert.equal(
    partyWorldPoolSnapshot().flagCodes.includes(active.round!.puzzle!.flagCode),
    true,
  );
});

test("Party exposes permanent play-earned Pack pools but rejects locked and temporary sources", async () => {
  const now = new Date("2026-07-19T11:30:00.000Z");
  await ensureSessions(host, guest);
  for (let index = 0; index < 6; index += 1) {
    await processGrowthPlay(host, {
      sourceKey: `party-pool-eligibility:${index}`,
      sourceType: "practice_build",
      mode: "practice",
      dateKey: "2026-07-19",
      requestedSteps: 1,
      reason: "counted",
      rollBasisPoints: 9_999,
      candidateKeys: [...growthPackKeys],
    }, new Date(now.getTime() + index));
  }
  const poolId = `pack:${GROWTH_STARTER_PACK_KEY}`;
  const created = await createPartyLobby(host, {
    displayName: "Earned pool host",
    requestId: randomUUID(),
    poolId,
  }, origin, new Date(now.getTime() + 10));
  assert.equal(created.lobby.pool.id, poolId);
  assert.equal(created.viewer.poolOptions.some((pool) => pool.id === poolId), true);
  assert.equal((await getDatabase().listAccessGrants(guest)).length, 0);

  await assert.rejects(
    () => createPartyLobby(guest, {
      displayName: "Locked pool host",
      requestId: randomUUID(),
      poolId: "pack:growth-circle-focus",
    }, origin, now),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_POOL_UNAVAILABLE",
  );
  assert.equal((await getDatabase().listAccessGrants(guest)).length, 0);
});

test("a Live Event pool freezes at selection and remains playable after the exact end boundary", async () => {
  const selectedAt = new Date("2026-07-18T23:59:50.000Z");
  const afterEnd = new Date("2026-07-19T00:00:00.000Z");
  const eventId = "event:vexle-colour-relay-2026";
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Event pool host",
    requestId: randomUUID(),
  }, origin, selectedAt);
  assert.equal(created.viewer.poolOptions.some((pool) => pool.id === eventId), true);
  const configured = await mutatePartyLobby(host, created.lobby.id, {
    action: "configure",
    mode: "draw",
    poolId: eventId,
    requestId: randomUUID(),
  }, origin, selectedAt);
  assert.equal(configured.lobby.pool.id, eventId);

  const joined = await joinPartyByInvite(guest, tokenFrom(created.capability.inviteUrl), {
    displayName: "Event pool guest",
    requestId: randomUUID(),
  }, origin, afterEnd);
  assert.equal(joined.lobby.pool.id, eventId);
  assert.deepEqual(joined.viewer.poolOptions, []);
  const afterEndHost = await getPartyLobby(host, created.lobby.id, origin, afterEnd);
  assert.equal(afterEndHost.viewer.poolOptions.some((pool) => pool.id === eventId), false);

  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, afterEnd);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, afterEnd);
  const active = await mutatePartyLobby(host, created.lobby.id, {
    action: "start", requestId: randomUUID(),
  }, origin, afterEnd);
  const eventPack = findPack("growth-tricolour-studio");
  assert.ok(eventPack);
  assert.equal(eventPack.flagCodes.includes(active.round!.puzzle!.flagCode), true);

  const secondRoom = await createPartyLobby(host, {
    displayName: "Ended event host",
    requestId: randomUUID(),
  }, origin, afterEnd);
  assert.equal(secondRoom.viewer.poolOptions.some((pool) => pool.id === eventId), false);
  await assert.rejects(
    () => mutatePartyLobby(host, secondRoom.lobby.id, {
      action: "configure",
      mode: "draw",
      poolId: eventId,
      requestId: randomUUID(),
    }, origin, afterEnd),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_POOL_UNAVAILABLE",
  );
});

test("Party Recall synchronizes one flash, resets Ready on configuration, and never replays the reference", async () => {
  const createdAt = new Date("2026-07-19T11:00:00.000Z");
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Recall host",
    requestId: randomUUID(),
    mode: "recall",
  }, origin, createdAt);
  assert.equal(created.rulesVersion, "party-recall-v1");
  assert.equal(created.lobby.mode, "recall");
  assert.equal(created.lobby.recallDifficulty, "medium");

  const token = tokenFrom(created.capability.inviteUrl);
  const preview = await getPublicPartyInvite(token, createdAt);
  assert.equal(preview.invite.mode, "Recall Battle");
  assert.equal(preview.invite.recallDifficulty, "medium");
  await joinPartyByInvite(guest, token, {
    displayName: "Recall guest",
    requestId: randomUUID(),
  }, origin, createdAt);

  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, createdAt);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, createdAt);
  const beforeNoop = await getPartyLobby(host, created.lobby.id, origin, createdAt);
  const noOp = await mutatePartyLobby(host, created.lobby.id, {
    action: "configure",
    mode: "recall",
    recallDifficulty: "medium",
    requestId: randomUUID(),
  }, origin, createdAt);
  assert.equal(noOp.serverSequence, beforeNoop.serverSequence);
  assert.equal(noOp.players.every((player) => player.ready), true);

  await assert.rejects(
    () => mutatePartyLobby(guest, created.lobby.id, {
      action: "configure",
      mode: "recall",
      recallDifficulty: "hard",
      requestId: randomUUID(),
    }, origin, createdAt),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_FORBIDDEN",
  );
  const configured = await mutatePartyLobby(host, created.lobby.id, {
    action: "configure",
    mode: "recall",
    recallDifficulty: "hard",
    requestId: randomUUID(),
  }, origin, createdAt);
  assert.equal(configured.lobby.recallDifficulty, "hard");
  assert.equal(configured.players.every((player) => !player.ready), true);
  const configurationEvents = await listPartyEvents(host, created.lobby.id, 0, createdAt);
  assert.equal(configurationEvents.filter((event) => event.type === "lobby.configured").length, 1);
  assert.equal(JSON.stringify(configurationEvents).includes("flagCode"), false);

  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, createdAt);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, createdAt);
  const roundPreparedAt = new Date(createdAt.getTime() + 100);
  const prepared = await mutatePartyLobby(host, created.lobby.id, {
    action: "start", requestId: randomUUID(),
  }, origin, roundPreparedAt);
  assert.equal(prepared.round?.flashStartsAt, new Date(roundPreparedAt.getTime() + 900).toISOString());
  assert.equal(prepared.round?.startsAt, new Date(roundPreparedAt.getTime() + 2_400).toISOString());
  assert.equal(prepared.round?.flashTarget, null);
  assert.equal(prepared.round?.submissionNonce, null);

  const flag = findFlag(prepared.round!.puzzle!.flagCode)!;
  await assert.rejects(
    () => savePartyDraft(host, created.lobby.id, {
      roundId: prepared.round!.id,
      requestId: randomUUID(),
      drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
      drawingTimeline: sampleDrawingTimeline(),
    }, origin, new Date(roundPreparedAt.getTime() + 1_000)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECALL_FLASH_ACTIVE",
  );

  const hostFlash = await getPartyLobby(
    host,
    created.lobby.id,
    origin,
    new Date(roundPreparedAt.getTime() + 1_000),
  );
  const guestFlash = await getPartyLobby(
    guest,
    created.lobby.id,
    origin,
    new Date(roundPreparedAt.getTime() + 1_000),
  );
  assert.deepEqual(hostFlash.round?.flashTarget, guestFlash.round?.flashTarget);
  assert.equal(hostFlash.round?.flashTarget?.flagCode, prepared.round?.puzzle?.flagCode);
  assert.equal(hostFlash.round?.submissionNonce, null);

  const drawingAt = new Date(roundPreparedAt.getTime() + 2_500);
  const hostDrawing = await getPartyLobby(host, created.lobby.id, origin, drawingAt);
  const guestDrawing = await getPartyLobby(guest, created.lobby.id, origin, drawingAt);
  assert.equal(hostDrawing.round?.flashTarget, null);
  assert.equal(guestDrawing.round?.flashTarget, null);
  assert.ok(hostDrawing.round?.submissionNonce);
  assert.ok(guestDrawing.round?.submissionNonce);
  await assert.rejects(
    () => mutatePartyLobby(host, created.lobby.id, {
      action: "configure",
      mode: "draw",
      requestId: randomUUID(),
    }, origin, drawingAt),
    (error) => error instanceof PartyServiceError && error.status === 409,
  );

  const submittedAt = new Date(roundPreparedAt.getTime() + 3_900);
  await submitPartyDrawing(host, created.lobby.id, {
    roundId: prepared.round!.id,
    requestId: randomUUID(),
    submissionNonce: hostDrawing.round!.submissionNonce!,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, origin, submittedAt);
  const result = await submitPartyDrawing(guest, created.lobby.id, {
    roundId: prepared.round!.id,
    requestId: randomUUID(),
    submissionNonce: guestDrawing.round!.submissionNonce!,
    drawingDataUrl: solidPngDataUrl(900, 540, 0, 0, 0),
    drawingTimeline: sampleDrawingTimeline(),
  }, origin, new Date(submittedAt.getTime() + 1));
  assert.equal(result.lobby.status, "round-result");
  assert.equal(result.round?.flashTarget, null);
  assert.equal(result.round?.submissions.length, 2);
  assert.equal(result.round?.submissions.every((submission) => submission.score >= 0 && submission.score <= 100), true);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "leave",
    requestId: randomUUID(),
  }, origin, new Date(submittedAt.getTime() + 2));
  const completed = await mutatePartyLobby(host, created.lobby.id, {
    action: "advance",
    requestId: randomUUID(),
  }, origin, new Date(submittedAt.getTime() + 3));
  assert.equal(completed.lobby.status, "completed");
  const recap = await getPartyRecap(
    host,
    created.lobby.id,
    origin,
    new Date(submittedAt.getTime() + 4),
  );
  assert.equal(recap.recap.mode, "recall");
  assert.equal(recap.recap.recallDifficulty, "hard");
  assert.equal(recap.recap.roundCount, 1);
  assert.equal(recap.recap.rounds[0]?.spy, null);
  assert.equal(recap.recap.rounds[0]?.submissions.length, 2);
  assert.equal(JSON.stringify(recap).includes("flashTarget"), false);
});

test("Party battle advances until a survivor and awards every valid participant once", async () => {
  const start = new Date("2026-07-19T12:00:00.000Z");
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Host player",
    requestId: "43999999-9999-4999-8999-999999999999",
  }, origin, start);
  const token = tokenFrom(created.capability.inviteUrl);
  await joinPartyByInvite(guest, token, {
    displayName: "Guest player",
    requestId: "43aaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  }, origin, start);
  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: "43bbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  }, origin, start);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: "43cccccc-cccc-4ccc-8ccc-cccccccccccc",
  }, origin, start);
  let state = await mutatePartyLobby(host, created.lobby.id, {
    action: "start", requestId: "43dddddd-dddd-4ddd-8ddd-dddddddddddd",
  }, origin, start);
  let clock = start.getTime();
  for (let roundIndex = 1; roundIndex <= 10 && state.lobby.status !== "completed"; roundIndex += 1) {
    const hostState = await getPartyLobby(host, created.lobby.id, origin, new Date(clock + 1_500));
    const guestState = await getPartyLobby(guest, created.lobby.id, origin, new Date(clock + 1_500));
    assert.ok(hostState.round?.submissionNonce);
    assert.ok(guestState.round?.submissionNonce);
    const flag = findFlag(hostState.round!.puzzle!.flagCode)!;
    await submitPartyDrawing(host, created.lobby.id, {
      roundId: hostState.round!.id,
      requestId: `44${roundIndex.toString(16).padStart(6, "0")}-1111-4111-8111-111111111111`,
      submissionNonce: hostState.round!.submissionNonce!,
      drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
      drawingTimeline: sampleDrawingTimeline(),
    }, origin, new Date(clock + 1_500));
    state = await submitPartyDrawing(guest, created.lobby.id, {
      roundId: guestState.round!.id,
      requestId: `45${roundIndex.toString(16).padStart(6, "0")}-2222-4222-8222-222222222222`,
      submissionNonce: guestState.round!.submissionNonce!,
      drawingDataUrl: solidPngDataUrl(900, 540, 0, 0, 0),
      drawingTimeline: sampleDrawingTimeline(),
    }, origin, new Date(clock + 1_600));
    assert.equal(state.lobby.status, "round-result");
    assert.equal(state.round?.submissions.length, 2);
    clock += 2_000;
    state = await mutatePartyLobby(host, created.lobby.id, {
      action: "advance",
      requestId: `46${roundIndex.toString(16).padStart(6, "0")}-3333-4333-8333-333333333333`,
    }, origin, new Date(clock));
  }
  assert.equal(state.lobby.status, "completed");
  assert.equal(state.players[0]?.placement, 1);
  assert.equal(state.growthAward?.steps, 1);
  const guestCompleted = await getPartyLobby(guest, created.lobby.id, origin, new Date(clock + 1));
  assert.equal(guestCompleted.growthAward?.steps, 1);
  const repeated = await mutatePartyLobby(host, created.lobby.id, {
    action: "advance",
    requestId: `46${state.lobby.currentRound.toString(16).padStart(6, "0")}-3333-4333-8333-333333333333`,
  }, origin, new Date(clock + 2));
  assert.equal(repeated.growthAward?.deduplicated, true);
  const progress = await getDatabase().getGrowthProgress(host);
  assert.equal(progress?.total_growth_steps, 1);
});

test("Party enforces unique names, capacity, host controls and private drafts", async () => {
  const now = new Date("2026-07-19T14:00:00.000Z");
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Room host",
    requestId: "47111111-1111-4111-8111-111111111111",
  }, origin, now);
  const token = tokenFrom(created.capability.inviteUrl);
  await assert.rejects(
    () => joinPartyByInvite(guest, token, {
      displayName: "room HOST",
      requestId: "47222222-2222-4222-8222-222222222222",
    }, origin, now),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_UNAVAILABLE",
  );
  await joinPartyByInvite(guest, token, {
    displayName: "Guest artist",
    requestId: "47333333-3333-4333-8333-333333333333",
  }, origin, now);
  await assert.rejects(
    () => mutatePartyLobby(guest, created.lobby.id, {
      action: "start", requestId: "47444444-4444-4444-8444-444444444444",
    }, origin, now),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_FORBIDDEN",
  );
  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: "47555555-5555-4555-8555-555555555555",
  }, origin, now);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: "47666666-6666-4666-8666-666666666666",
  }, origin, now);
  const active = await mutatePartyLobby(host, created.lobby.id, {
    action: "start", requestId: "47777777-7777-4777-8777-777777777777",
  }, origin, now);
  const flag = findFlag(active.round!.puzzle!.flagCode)!;
  await savePartyDraft(host, created.lobby.id, {
    roundId: active.round!.id,
    requestId: "47888888-8888-4888-8888-888888888888",
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, origin, new Date(now.getTime() + 2_000));
  const ownerView = await getPartyLobby(host, created.lobby.id, origin, new Date(now.getTime() + 2_100));
  const guestView = await getPartyLobby(guest, created.lobby.id, origin, new Date(now.getTime() + 2_100));
  assert.ok(ownerView.round?.viewerDraft);
  assert.equal(guestView.round?.viewerDraft, null);
  assert.equal(JSON.stringify(guestView).includes(ownerView.round!.viewerDraft!.drawingDataUrl), false);
});

test("Party capacity and short-code rate limits stay generic", async () => {
  const now = new Date("2026-07-19T16:00:00.000Z");
  const guests = Array.from({ length: 6 }, (_, index) =>
    `48${String(index + 1).repeat(6)}-${String(index + 1).repeat(4)}-4${String(index + 1).repeat(3)}-8${String(index + 1).repeat(3)}-${String(index + 1).repeat(12)}`,
  );
  await ensureSessions(host, ...guests);
  const created = await createPartyLobby(host, {
    displayName: "Capacity host",
    requestId: randomUUID(),
  }, origin, now);
  const token = tokenFrom(created.capability.inviteUrl);
  for (let index = 0; index < 5; index += 1) {
    const joined = await joinPartyByInvite(guests[index]!, token, {
      displayName: `Guest player ${index + 1}`,
      requestId: randomUUID(),
    }, origin, now);
    assert.equal(joined.players.filter((player) => player.status === "active").length, index + 2);
  }
  assert.equal((await getPublicPartyInvite(token, now)).invite.status, "full");
  await assert.rejects(
    () => joinPartyByInvite(guests[5]!, token, {
      displayName: "Overflow player",
      requestId: randomUUID(),
    }, origin, now),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_UNAVAILABLE",
  );

  resetDatabaseForTests();
  const rateHost = "48999999-9999-4999-8999-999999999999";
  const limited = "48aaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const fresh = "48bbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  await ensureSessions(rateHost, limited, fresh);
  const rateRoom = await createPartyLobby(rateHost, {
    displayName: "Rate limit host",
    requestId: randomUUID(),
  }, origin, now);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await assert.rejects(
      () => joinPartyByCode(limited, "ABCDEFG2", {
        displayName: "Limited player",
        requestId: randomUUID(),
      }, origin, new Date(now.getTime() + attempt)),
      (error) => error instanceof PartyServiceError && error.code === "PARTY_UNAVAILABLE",
    );
  }
  await assert.rejects(
    () => joinPartyByCode(limited, rateRoom.capability.roomCode, {
      displayName: "Limited player",
      requestId: randomUUID(),
    }, origin, new Date(now.getTime() + 21)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_UNAVAILABLE",
  );
  const freshJoin = await joinPartyByCode(fresh, rateRoom.capability.roomCode, {
    displayName: "Fresh player",
    requestId: randomUUID(),
  }, origin, new Date(now.getTime() + 21));
  assert.equal(freshJoin.outcome, "joined");
});

test("Party reconnect, leave and close preserve the authoritative seat lifecycle", async () => {
  const start = new Date("2026-07-19T18:00:00.000Z");
  await ensureSessions(host, guest);
  const created = await createPartyLobby(host, {
    displayName: "Reconnect host",
    requestId: randomUUID(),
  }, origin, start);
  await joinPartyByInvite(guest, tokenFrom(created.capability.inviteUrl), {
    displayName: "Reconnect guest",
    requestId: randomUUID(),
  }, origin, start);
  await mutatePartyLobby(host, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, start);
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "ready", ready: true, requestId: randomUUID(),
  }, origin, start);
  await mutatePartyLobby(host, created.lobby.id, {
    action: "start", requestId: randomUUID(),
  }, origin, start);

  const reconnecting = await getPartyLobby(
    guest,
    created.lobby.id,
    origin,
    new Date(start.getTime() + 16_001),
  );
  assert.equal(reconnecting.players.find((player) => player.isViewer)?.connectionState, "reconnecting");
  const reconnected = await mutatePartyLobby(guest, created.lobby.id, {
    action: "heartbeat", requestId: randomUUID(),
  }, origin, new Date(start.getTime() + 20_000));
  assert.equal(reconnected.players.find((player) => player.isViewer)?.connectionState, "connected");
  assert.equal(
    (await listPartyEvents(guest, created.lobby.id, 0, new Date(start.getTime() + 20_001)))
      .some((event) => event.type === "player.reconnected"),
    true,
  );

  const afterGrace = await getPartyLobby(
    guest,
    created.lobby.id,
    origin,
    new Date(start.getTime() + 46_001),
  );
  assert.equal(afterGrace.players.find((player) => player.role === "host")?.status, "eliminated");
  const left = await mutatePartyLobby(guest, created.lobby.id, {
    action: "leave", requestId: randomUUID(),
  }, origin, new Date(start.getTime() + 47_000));
  assert.equal(left.viewer.status, "left");
  assert.equal(left.round?.viewerDraft, null);
  await assert.rejects(
    () => mutatePartyLobby(guest, created.lobby.id, {
      action: "close", requestId: randomUUID(),
    }, origin, new Date(start.getTime() + 47_001)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_FORBIDDEN",
  );
  const closed = await mutatePartyLobby(host, created.lobby.id, {
    action: "close", requestId: randomUUID(),
  }, origin, new Date(start.getTime() + 47_002));
  assert.equal(closed.lobby.status, "closed");
});

test("Party export, deletion and account merge retain only the intended ownership facts", async () => {
  const now = new Date("2026-07-19T20:00:00.000Z");
  const target = "49aaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
  const source = "49bbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
  await ensureSessions(host, target, source);
  const created = await createPartyLobby(host, {
    displayName: "Lifecycle host",
    requestId: randomUUID(),
  }, origin, now);
  const token = tokenFrom(created.capability.inviteUrl);
  await joinPartyByInvite(source, token, {
    displayName: "Earlier source",
    requestId: randomUUID(),
  }, origin, now);
  await joinPartyByInvite(target, token, {
    displayName: "Later target",
    requestId: randomUUID(),
  }, origin, new Date(now.getTime() + 1));

  const recovery = await createRecoveryProfile(target, now);
  const preview = await previewAccountMerge(source, recovery.recoveryCode, now);
  await confirmAccountMerge(source, preview.mergeToken, new Date(now.getTime() + 2));
  const mergedFromSource = await getPartyLobby(source, created.lobby.id, origin, new Date(now.getTime() + 3));
  const mergedFromTarget = await getPartyLobby(target, created.lobby.id, origin, new Date(now.getTime() + 3));
  assert.equal(mergedFromSource.viewer.playerId, mergedFromTarget.viewer.playerId);
  assert.equal(mergedFromSource.players.filter((player) => player.isViewer).length, 1);
  assert.equal(mergedFromSource.players.filter((player) => player.status === "active").length, 2);

  const exported = await getDatabase().exportAccountData(source);
  const matches = exported.data.partyMatches as Array<Record<string, unknown>>;
  assert.equal(matches.length, 1);
  assert.deepEqual(Object.keys(matches[0]!).sort(), [
    "completedAt",
    "correctSpyVotes",
    "createdAt",
    "finalHealth",
    "finalPoints",
    "mode",
    "poolFlagCount",
    "poolTitle",
    "poolType",
    "poolVersion",
    "recallDifficulty",
    "recapConsentStatus",
    "recapPublicationStatus",
    "role",
    "roundCount",
    "rulesVersion",
    "spyEscapes",
    "spyRoundOutcomes",
    "status",
  ]);
  assert.equal(matches[0]!.recapConsentStatus, "not-given");
  assert.equal(matches[0]!.recapPublicationStatus, "unpublished");
  assert.equal(
    Object.keys(matches[0]!).some((key) =>
      [
        "lobbyId", "playerId", "roundId", "token", "roomCode", "drawing", "events",
        "poolFlagCodes", "poolDigest", "poolKey", "poolEventKey",
      ].includes(key),
    ),
    false,
  );

  await getDatabase().deleteSessionData(target);
  const hostView = await getPartyLobby(host, created.lobby.id, origin, new Date(Date.now() + 1));
  const deletedViewerRows = hostView.players.filter((player) => player.displayName === "Earlier source");
  assert.equal(deletedViewerRows[0]?.status, "deleted");
  assert.equal(JSON.stringify(hostView).includes("data:image/png"), false);
  await getDatabase().deleteSessionData(host);
  assert.equal((await getPublicPartyInvite(token, new Date(Date.now() + 2))).invite.status, "unavailable");
});
