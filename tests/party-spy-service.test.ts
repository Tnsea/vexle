import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";
import { PNG } from "pngjs";

import { getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  createPartyLobby,
  getPartyLobby,
  getPartyRecap,
  joinPartyByInvite,
  mutatePartyLobby,
  PartyServiceError,
  savePartyDraft,
  submitPartyDrawing,
  submitPartySpyVote,
} from "@/server/party-service";
import { sampleDrawingTimeline, solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PARTY_SECRET = "test-only-party-secret-with-at-least-thirty-two-characters";

const origin = "https://local.vexle.test";
const sessions = [
  "50111111-1111-4111-8111-111111111111",
  "50222222-2222-4222-8222-222222222222",
  "50333333-3333-4333-8333-333333333333",
  "50444444-4444-4444-8444-444444444444",
] as const;

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

test("Party Spy configuration rejects an existing fifth active seat atomically", async () => {
  const at = new Date("2026-07-19T21:00:00.000Z");
  const fiveSessions = [
    ...sessions,
    "50555555-5555-4555-8555-555555555555",
  ];
  for (const sessionId of fiveSessions) await getDatabase().ensureSession(sessionId, 0);
  const created = await createPartyLobby(fiveSessions[0]!, {
    displayName: "Capacity host",
    requestId: randomUUID(),
    mode: "draw",
  }, origin, at);
  const token = tokenFrom(created.capability.inviteUrl);
  for (let index = 1; index < fiveSessions.length; index += 1) {
    await joinPartyByInvite(fiveSessions[index]!, token, {
      displayName: `Capacity ${index + 1}`,
      requestId: randomUUID(),
    }, origin, at);
  }

  await assert.rejects(
    () => mutatePartyLobby(fiveSessions[0]!, created.lobby.id, {
      action: "configure",
      mode: "spy",
      requestId: randomUUID(),
    }, origin, at),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_SPY_CAPACITY",
  );
  const unchanged = await getPartyLobby(
    fiveSessions[0]!,
    created.lobby.id,
    origin,
    at,
  );
  assert.equal(unchanged.lobby.mode, "draw");
  assert.equal(unchanged.lobby.maxPlayers, 6);
  assert.equal(unchanged.players.filter((player) => player.status === "active").length, 5);
});

test("Party Spy preserves the fixed seat as blank after leave and ends before another round", async () => {
  const at = new Date("2026-07-19T21:30:00.000Z");
  for (const sessionId of sessions) await getDatabase().ensureSession(sessionId, 0);
  const created = await createPartyLobby(sessions[0], {
    displayName: "Early host",
    requestId: randomUUID(),
    mode: "spy",
  }, origin, at);
  const token = tokenFrom(created.capability.inviteUrl);
  for (let index = 1; index < sessions.length; index += 1) {
    await joinPartyByInvite(sessions[index]!, token, {
      displayName: `Early player ${index + 1}`,
      requestId: randomUUID(),
    }, origin, at);
  }
  for (const sessionId of sessions) {
    await mutatePartyLobby(sessionId, created.lobby.id, {
      action: "ready",
      ready: true,
      requestId: randomUUID(),
    }, origin, at);
  }
  const startedAt = at.getTime() + 100;
  const started = await mutatePartyLobby(sessions[0], created.lobby.id, {
    action: "start",
    requestId: randomUUID(),
  }, origin, new Date(startedAt));
  const leavingState = await getPartyLobby(
    sessions[1],
    created.lobby.id,
    origin,
    new Date(startedAt),
  );
  const leavingPlayerId = leavingState.viewer.playerId;
  await mutatePartyLobby(sessions[1], created.lobby.id, {
    action: "leave",
    requestId: randomUUID(),
  }, origin, new Date(startedAt + 1_000));

  const resultAt = startedAt + 900 + 3_500 + 4 * 45_000 + 30_001;
  for (let tick = startedAt + 30_000; tick < resultAt; tick += 30_000) {
    for (const sessionId of [sessions[0], sessions[2], sessions[3]]) {
      await mutatePartyLobby(sessionId, created.lobby.id, {
        action: "heartbeat",
        requestId: randomUUID(),
      }, origin, new Date(tick));
    }
  }
  const result = await getPartyLobby(
    sessions[0],
    created.lobby.id,
    origin,
    new Date(resultAt),
  );
  assert.equal(result.lobby.status, "round-result");
  assert.equal(
    result.round?.spy?.regions.find((region) => region.playerId === leavingPlayerId)?.status,
    "timed-out",
  );
  assert.equal(
    result.round?.spy?.regions.find((region) => region.playerId === leavingPlayerId)?.drawingDataUrl,
    null,
  );
  const completed = await mutatePartyLobby(sessions[0], created.lobby.id, {
    action: "advance",
    requestId: randomUUID(),
  }, origin, new Date(resultAt + 100));
  assert.equal(completed.lobby.status, "completed");
  assert.equal(completed.lobby.currentRound, 1);
});

async function heartbeatAll(lobbyId: string, at: number) {
  for (const sessionId of sessions) {
    await mutatePartyLobby(sessionId, lobbyId, {
      action: "heartbeat",
      requestId: randomUUID(),
    }, origin, new Date(at));
  }
}

async function keepConnected(lobbyId: string, from: number, to: number) {
  for (let tick = from + 30_000; tick < to; tick += 30_000) {
    await heartbeatAll(lobbyId, tick);
  }
}

test("Party Spy keeps roles private through four turns, locks ballots and balances four rounds", async () => {
  const createdAt = new Date("2026-07-19T22:00:00.000Z");
  for (const sessionId of sessions) await getDatabase().ensureSession(sessionId, 0);
  const created = await createPartyLobby(sessions[0], {
    displayName: "Spy host",
    requestId: randomUUID(),
    mode: "spy",
  }, origin, createdAt);
  assert.equal(created.rulesVersion, "party-spy-v1");
  assert.equal(created.lobby.maxPlayers, 4);
  assert.equal(created.lobby.maxRounds, 4);
  assert.equal(created.lobby.recallDifficulty, null);
  const token = tokenFrom(created.capability.inviteUrl);
  for (let index = 1; index < sessions.length; index += 1) {
    await joinPartyByInvite(sessions[index]!, token, {
      displayName: `Spy player ${index + 1}`,
      requestId: randomUUID(),
    }, origin, createdAt);
  }
  await assert.rejects(
    () => mutatePartyLobby(sessions[0], created.lobby.id, {
      action: "start",
      requestId: randomUUID(),
    }, origin, createdAt),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_NOT_READY",
  );
  for (const sessionId of sessions) {
    await mutatePartyLobby(sessionId, created.lobby.id, {
      action: "ready",
      ready: true,
      requestId: randomUUID(),
    }, origin, createdAt);
  }
  const startedAt = createdAt.getTime() + 100;
  const started = await mutatePartyLobby(sessions[0], created.lobby.id, {
    action: "start",
    requestId: randomUUID(),
  }, origin, new Date(startedAt));
  assert.equal(started.round?.mode, "spy");
  assert.equal(started.round?.puzzle, null);
  assert.equal(started.round?.spy?.phase, "prepare");
  assert.equal(started.round?.spy?.regions.length, 4);

  const briefingAt = startedAt + 1_000;
  const briefingStates = await Promise.all(
    sessions.map((sessionId) => getPartyLobby(sessionId, created.lobby.id, origin, new Date(briefingAt))),
  );
  const spyState = briefingStates.find((state) => state.round?.spy?.viewerRole === "spy")!;
  const operativeStates = briefingStates.filter((state) => state.round?.spy?.viewerRole === "operative");
  assert.equal(operativeStates.length, 3);
  assert.ok(spyState.round?.spy?.viewerHint);
  assert.equal(spyState.round?.spy?.viewerBriefingTarget, null);
  assert.equal(spyState.round?.puzzle, null);
  assert.equal(operativeStates.every((state) => Boolean(state.round?.spy?.viewerBriefingTarget)), true);
  const selectedFlagCode = operativeStates[0]!.round!.spy!.viewerBriefingTarget!.flagCode;
  assert.equal(
    JSON.stringify(spyState).includes(`\"flagCode\":\"${selectedFlagCode}\"`),
    false,
  );
  assert.equal(JSON.stringify(spyState.round?.spy?.viewerHint).includes("flagCode"), false);

  const playerSession = new Map<string, string>();
  for (let index = 0; index < sessions.length; index += 1) {
    playerSession.set(briefingStates[index]!.viewer.playerId, sessions[index]!);
  }
  const firstRoundId = started.round!.id;
  let connectedThrough = startedAt;
  for (let turnIndex = 0; turnIndex < 4; turnIndex += 1) {
    const turnAt = startedAt + 900 + 3_500 + turnIndex * 45_000 + 1_500;
    await keepConnected(created.lobby.id, connectedThrough, turnAt);
    connectedThrough = turnAt;
    const observer = await getPartyLobby(sessions[0], created.lobby.id, origin, new Date(turnAt));
    const ownerId = observer.round!.spy!.regions.find((region) => region.turnIndex === turnIndex)!.playerId;
    const ownerSession = playerSession.get(ownerId)!;
    const owner = await getPartyLobby(ownerSession, created.lobby.id, origin, new Date(turnAt));
    assert.equal(owner.round?.spy?.currentTurn, turnIndex);
    assert.equal(owner.round?.spy?.viewerCanDraw, true);
    assert.ok(owner.round?.submissionNonce);
    const otherSession = sessions.find((sessionId) => sessionId !== ownerSession)!;
    const other = await getPartyLobby(otherSession, created.lobby.id, origin, new Date(turnAt));
    assert.equal(other.round?.submissionNonce, null);
    assert.equal(other.round?.viewerDraft, null);

    if (turnIndex === 0) {
      const saved = await savePartyDraft(ownerSession, created.lobby.id, {
        roundId: firstRoundId,
        requestId: randomUUID(),
        drawingDataUrl: solidPngDataUrl(900, 540, 20, 80, 180),
        drawingTimeline: sampleDrawingTimeline(),
      }, origin, new Date(turnAt));
      assert.ok(saved.round?.viewerDraft);
      const privateObserver = await getPartyLobby(otherSession, created.lobby.id, origin, new Date(turnAt));
      assert.equal(privateObserver.round?.viewerDraft, null);
      assert.equal(
        JSON.stringify(privateObserver).includes(saved.round!.viewerDraft!.drawingDataUrl),
        false,
      );
    }
    const submitted = await submitPartyDrawing(ownerSession, created.lobby.id, {
      roundId: firstRoundId,
      requestId: randomUUID(),
      submissionNonce: owner.round!.submissionNonce!,
      drawingDataUrl: solidPngDataUrl(900, 540, 20 + turnIndex * 30, 80, 180),
      drawingTimeline: sampleDrawingTimeline(),
    }, origin, new Date(turnAt + 1));
    assert.equal(submitted.lobby.status, "round-active");
    assert.equal(
      submitted.round?.spy?.regions.find((region) => region.turnIndex === turnIndex)?.status,
      "submitted",
    );
    if (turnIndex === 0) {
      const committedRegion = submitted.round!.spy!.regions.find(
        (region) => region.turnIndex === turnIndex,
      )!;
      assert.ok(committedRegion.drawingDataUrl);
      const cropped = PNG.sync.read(
        Buffer.from(committedRegion.drawingDataUrl.split(",")[1]!, "base64"),
      );
      const insideOffset =
        (committedRegion.rect.y * cropped.width + committedRegion.rect.x) * 4 + 3;
      const outsideX = committedRegion.rect.x === 0 ? cropped.width - 1 : 0;
      const outsideY = committedRegion.rect.y === 0 ? cropped.height - 1 : 0;
      const outsideOffset = (outsideY * cropped.width + outsideX) * 4 + 3;
      assert.equal(cropped.data[insideOffset], 255);
      assert.equal(cropped.data[outsideOffset], 0);
    }
  }

  const votingAt = startedAt + 900 + 3_500 + 4 * 45_000 + 1_000;
  await keepConnected(created.lobby.id, connectedThrough, votingAt);
  connectedThrough = votingAt;
  const votingStates = await Promise.all(
    sessions.map((sessionId) => getPartyLobby(sessionId, created.lobby.id, origin, new Date(votingAt))),
  );
  assert.equal(votingStates.every((state) => state.round?.spy?.phase === "voting"), true);
  const spyPlayerId = votingStates.find((state) => state.round?.spy?.viewerRole === "spy")!.viewer.playerId;
  const spySession = playerSession.get(spyPlayerId)!;
  const operativePlayerIds = votingStates
    .filter((state) => state.round?.spy?.viewerRole === "operative")
    .map((state) => state.viewer.playerId);
  await assert.rejects(
    () => submitPartySpyVote(sessions[0], created.lobby.id, {
      roundId: firstRoundId,
      targetPlayerId: votingStates[0]!.viewer.playerId,
      requestId: randomUUID(),
    }, origin, new Date(votingAt)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_SELF_VOTE",
  );
  const firstVoterSession = playerSession.get(operativePlayerIds[0]!)!;
  const firstVoteRequestId = randomUUID();
  const firstVote = await submitPartySpyVote(firstVoterSession, created.lobby.id, {
    roundId: firstRoundId,
    targetPlayerId: spyPlayerId,
    requestId: firstVoteRequestId,
  }, origin, new Date(votingAt + 1));
  assert.deepEqual(firstVote.round?.spy?.viewerVote, { submitted: true, targetPlayerId: spyPlayerId });
  const retriedVote = await submitPartySpyVote(firstVoterSession, created.lobby.id, {
    roundId: firstRoundId,
    targetPlayerId: spyPlayerId,
    requestId: firstVoteRequestId,
  }, origin, new Date(votingAt + 2));
  assert.deepEqual(retriedVote.round?.spy?.viewerVote, {
    submitted: true,
    targetPlayerId: spyPlayerId,
  });
  await assert.rejects(
    () => submitPartySpyVote(firstVoterSession, created.lobby.id, {
      roundId: firstRoundId,
      targetPlayerId: spyPlayerId,
      requestId: randomUUID(),
    }, origin, new Date(votingAt + 2)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_ALREADY_VOTED",
  );
  const privateVoteView = await getPartyLobby(
    playerSession.get(operativePlayerIds[1]!)!,
    created.lobby.id,
    origin,
    new Date(votingAt + 2),
  );
  assert.deepEqual(privateVoteView.round?.spy?.viewerVote, { submitted: false, targetPlayerId: null });
  assert.deepEqual(privateVoteView.round?.spy?.votes, []);

  await submitPartySpyVote(playerSession.get(operativePlayerIds[1]!)!, created.lobby.id, {
    roundId: firstRoundId,
    targetPlayerId: spyPlayerId,
    requestId: randomUUID(),
  }, origin, new Date(votingAt + 3));
  await submitPartySpyVote(playerSession.get(operativePlayerIds[2]!)!, created.lobby.id, {
    roundId: firstRoundId,
    targetPlayerId: operativePlayerIds[0]!,
    requestId: randomUUID(),
  }, origin, new Date(votingAt + 4));
  const roundResult = await submitPartySpyVote(spySession, created.lobby.id, {
    roundId: firstRoundId,
    targetPlayerId: operativePlayerIds[0]!,
    requestId: randomUUID(),
  }, origin, new Date(votingAt + 5));
  assert.equal(roundResult.lobby.status, "round-result");
  assert.equal(roundResult.round?.spy?.caught, true);
  assert.equal(roundResult.round?.spy?.operativeVotesForSpy, 2);
  assert.equal(roundResult.round?.spy?.spyPlayerId, spyPlayerId);
  assert.equal(roundResult.round?.puzzle?.flagCode, selectedFlagCode);
  assert.equal(
    roundResult.players.filter((player) => player.id !== spyPlayerId).every((player) => player.points === 1),
    true,
  );
  assert.equal(roundResult.players.find((player) => player.id === spyPlayerId)?.points, 0);

  const spies = [spyPlayerId];
  let current = roundResult;
  for (let roundIndex = 2; roundIndex <= 4; roundIndex += 1) {
    const nextPreparedAt = connectedThrough + 100;
    current = await mutatePartyLobby(sessions[0], created.lobby.id, {
      action: "advance",
      requestId: randomUUID(),
    }, origin, new Date(nextPreparedAt));
    assert.equal(current.lobby.currentRound, roundIndex);
    const nextBriefingAt = nextPreparedAt + 1_000;
    const nextBriefings = await Promise.all(
      sessions.map((sessionId) => getPartyLobby(sessionId, created.lobby.id, origin, new Date(nextBriefingAt))),
    );
    spies.push(nextBriefings.find((state) => state.round?.spy?.viewerRole === "spy")!.viewer.playerId);
    const resultAt = nextPreparedAt + 900 + 3_500 + 4 * 45_000 + 30_000 + 1;
    await keepConnected(created.lobby.id, connectedThrough, resultAt);
    connectedThrough = resultAt;
    current = await getPartyLobby(sessions[0], created.lobby.id, origin, new Date(resultAt));
    assert.equal(current.lobby.status, "round-result");
    assert.equal(current.round?.spy?.caught, false);
  }
  assert.equal(new Set(spies).size, 4);
  current = await mutatePartyLobby(sessions[0], created.lobby.id, {
    action: "advance",
    requestId: randomUUID(),
  }, origin, new Date(connectedThrough + 100));
  assert.equal(current.lobby.status, "completed");
  assert.deepEqual(current.players.map((player) => player.placement).sort(), [1, 2, 3, 4]);
  assert.equal(current.growthAward?.steps, 1);
  const exported = await getDatabase().exportAccountData(sessions[0]);
  const match = (exported.data.partyMatches as Array<Record<string, unknown>>)[0]!;
  assert.equal(match.spyEscapes, current.players.find((player) => player.isViewer)?.spyEscapes);
  assert.equal(
    match.correctSpyVotes,
    current.players.find((player) => player.isViewer)?.correctSpyVotes,
  );
  assert.equal((match.spyRoundOutcomes as unknown[]).length, 4);
  const exportJson = JSON.stringify(match);
  assert.doesNotMatch(exportJson, /"(?:flagCode|country|flagModelVersion|canonicalAssetHash)":/);
  assert.equal(exportJson.includes(created.lobby.id), false);
  assert.equal(exportJson.includes("drawingDataUrl"), false);
  const recap = await getPartyRecap(
    sessions[0],
    created.lobby.id,
    origin,
    new Date(connectedThrough + 101),
  );
  assert.equal(recap.recap.mode, "spy");
  assert.equal(recap.recap.roundCount, 4);
  assert.equal(recap.recap.rounds.every((round) => round.submissions.length === 0), true);
  assert.equal(recap.recap.rounds.every((round) => round.spy?.regions.length === 4), true);
  assert.equal(JSON.stringify(recap).includes("targetPlayerId"), false);
  assert.equal(JSON.stringify(recap).includes("viewerVote"), false);
});
