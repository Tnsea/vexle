import assert from "node:assert/strict";
import test from "node:test";

import { findFlag } from "@/lib/flag-catalog";
import {
  orderPartySpyStandings,
  PARTY_SPY_REGIONS,
  partySpyAssignments,
  partySpyCurrentTurn,
  partySpyHint,
  partySpyMatchShouldEnd,
  partySpyPhase,
  partySpyTimeline,
  scorePartySpyRound,
} from "@/lib/party-spy";

test("Party Spy timeline has one prepare, briefing, four fixed turns and voting window", () => {
  const timeline = partySpyTimeline(1_000);
  assert.equal(timeline.prepareEndsAt, 1_900);
  assert.equal(timeline.briefingStartsAt, 1_900);
  assert.equal(timeline.briefingEndsAt, 5_400);
  assert.deepEqual(
    timeline.turns.map(({ turnIndex, startsAt, locksAt }) => ({ turnIndex, startsAt, locksAt })),
    [
      { turnIndex: 0, startsAt: 5_400, locksAt: 50_400 },
      { turnIndex: 1, startsAt: 50_400, locksAt: 95_400 },
      { turnIndex: 2, startsAt: 95_400, locksAt: 140_400 },
      { turnIndex: 3, startsAt: 140_400, locksAt: 185_400 },
    ],
  );
  assert.equal(timeline.votingStartsAt, 185_400);
  assert.equal(timeline.votingEndsAt, 215_400);
  assert.equal(partySpyPhase(timeline, 1_899), "prepare");
  assert.equal(partySpyPhase(timeline, 1_900), "briefing");
  assert.equal(partySpyPhase(timeline, 5_400), "drawing");
  assert.equal(partySpyCurrentTurn(timeline, 5_400), 0);
  assert.equal(partySpyCurrentTurn(timeline, 50_400), 1);
  assert.equal(partySpyPhase(timeline, 185_400), "voting");
  assert.equal(partySpyPhase(timeline, 215_400), "result");
});

test("Party Spy regions cover the immutable 900 by 540 canvas without overlap", () => {
  assert.deepEqual(PARTY_SPY_REGIONS, [
    { x: 0, y: 0, width: 450, height: 270 },
    { x: 450, y: 0, width: 450, height: 270 },
    { x: 0, y: 270, width: 450, height: 270 },
    { x: 450, y: 270, width: 450, height: 270 },
  ]);
  assert.equal(
    PARTY_SPY_REGIONS.reduce((area, region) => area + region.width * region.height, 0),
    900 * 540,
  );
});

test("Party Spy assignment gives every player each role and region exactly once", () => {
  const players = ["a", "b", "c", "d"];
  const rounds = Array.from({ length: 4 }, (_, index) =>
    partySpyAssignments("private-room-seed", players, index + 1),
  );
  assert.deepEqual(
    partySpyAssignments("private-room-seed", players, 1),
    rounds[0],
  );
  for (const playerId of players) {
    assert.equal(rounds.filter((round) => round.spyPlayerId === playerId).length, 1);
    assert.deepEqual(
      rounds
        .map((round) => round.assignments.find((assignment) => assignment.playerId === playerId)!.regionIndex)
        .sort(),
      [0, 1, 2, 3],
    );
  }
  for (const round of rounds) {
    assert.deepEqual(round.assignments.map((assignment) => assignment.turnIndex).sort(), [0, 1, 2, 3]);
    assert.deepEqual(round.assignments.map((assignment) => assignment.regionIndex).sort(), [0, 1, 2, 3]);
  }
  assert.deepEqual(
    rounds.map((round) =>
      round.assignments.map(({ playerId, turnIndex, regionIndex }) => ({
        playerId,
        turnIndex,
        regionIndex,
      }))),
    [
      [
        { playerId: "a", turnIndex: 0, regionIndex: 0 },
        { playerId: "b", turnIndex: 1, regionIndex: 1 },
        { playerId: "c", turnIndex: 2, regionIndex: 2 },
        { playerId: "d", turnIndex: 3, regionIndex: 3 },
      ],
      [
        { playerId: "a", turnIndex: 1, regionIndex: 1 },
        { playerId: "b", turnIndex: 2, regionIndex: 2 },
        { playerId: "c", turnIndex: 3, regionIndex: 3 },
        { playerId: "d", turnIndex: 0, regionIndex: 0 },
      ],
      [
        { playerId: "a", turnIndex: 2, regionIndex: 2 },
        { playerId: "b", turnIndex: 3, regionIndex: 3 },
        { playerId: "c", turnIndex: 0, regionIndex: 0 },
        { playerId: "d", turnIndex: 1, regionIndex: 1 },
      ],
      [
        { playerId: "a", turnIndex: 3, regionIndex: 3 },
        { playerId: "b", turnIndex: 0, regionIndex: 0 },
        { playerId: "c", turnIndex: 1, regionIndex: 1 },
        { playerId: "d", turnIndex: 2, regionIndex: 2 },
      ],
    ],
  );
});

test("Party Spy clues expose only a coarse family and colour bucket", () => {
  const japan = findFlag("jp")!;
  const france = findFlag("fr")!;
  const jordan = findFlag("jo")!;
  assert.deepEqual(partySpyHint(japan), { layout: "focus", colours: "two" });
  assert.deepEqual(partySpyHint(france), { layout: "bands", colours: "three" });
  assert.deepEqual(partySpyHint(jordan), { layout: "split", colours: "four-plus" });
  assert.deepEqual(Object.keys(partySpyHint(japan)).sort(), ["colours", "layout"]);
});

test("Party Spy outcome counts only operative ballots and applies the fixed majority", () => {
  const caught = scorePartySpyRound(["a", "b", "c", "d"], "d", [
    { voterPlayerId: "a", targetPlayerId: "d" },
    { voterPlayerId: "b", targetPlayerId: "d" },
    { voterPlayerId: "c", targetPlayerId: "a" },
    { voterPlayerId: "d", targetPlayerId: "a" },
  ]);
  assert.deepEqual(caught, {
    caught: true,
    operativeVotesForSpy: 2,
    pointWinners: ["a", "b", "c"],
  });
  const escaped = scorePartySpyRound(["a", "b", "c", "d"], "d", [
    { voterPlayerId: "a", targetPlayerId: "d" },
    { voterPlayerId: "b", targetPlayerId: "a" },
    { voterPlayerId: "c", targetPlayerId: null },
    { voterPlayerId: "d", targetPlayerId: "a" },
  ]);
  assert.deepEqual(escaped, {
    caught: false,
    operativeVotesForSpy: 1,
    pointWinners: ["d"],
  });
  assert.throws(
    () => scorePartySpyRound(["a", "b", "c", "d"], "d", [
      { voterPlayerId: "a", targetPlayerId: "a" },
    ]),
    /ballot is invalid/,
  );
});

test("Party Spy final standings and early-completion rule use Spy-specific facts", () => {
  assert.deepEqual(
    orderPartySpyStandings([
      { playerId: "join", joinOrder: 0, points: 2, spyEscapes: 0, correctSpyVotes: 1 },
      { playerId: "vote", joinOrder: 3, points: 2, spyEscapes: 0, correctSpyVotes: 2 },
      { playerId: "escape", joinOrder: 2, points: 2, spyEscapes: 1, correctSpyVotes: 0 },
      { playerId: "points", joinOrder: 1, points: 3, spyEscapes: 0, correctSpyVotes: 0 },
    ]).map((player) => player.playerId),
    ["points", "escape", "vote", "join"],
  );
  assert.equal(partySpyMatchShouldEnd(1, 4), false);
  assert.equal(partySpyMatchShouldEnd(1, 3), true);
  assert.equal(partySpyMatchShouldEnd(4, 4), true);
});
