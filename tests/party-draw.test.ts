import assert from "node:assert/strict";
import test from "node:test";

import {
  normalizePartyMode,
  normalizePartyRecallDifficulty,
  normalizePartyShortCode,
  orderPartyStandings,
  PARTY_MAX_ROUNDS,
  partyConnectionState,
  partyFlagForRound,
  partyMatchShouldEnd,
  partyRoundTimeline,
  scorePartyRound,
} from "@/lib/party-draw";

test("Party mode and Recall timelines keep Draw compatibility and fixed server windows", () => {
  assert.equal(normalizePartyMode("draw"), "draw");
  assert.equal(normalizePartyMode("recall"), "recall");
  assert.equal(normalizePartyMode("spy"), "spy");
  assert.throws(() => normalizePartyMode("unknown"), /mode is invalid/);
  assert.equal(normalizePartyRecallDifficulty(undefined, "recall"), "medium");
  assert.equal(normalizePartyRecallDifficulty("easy", "recall"), "easy");
  assert.equal(normalizePartyRecallDifficulty(undefined, "draw"), null);
  assert.throws(
    () => normalizePartyRecallDifficulty("hard", "draw"),
    /does not use a Recall difficulty/,
  );
  assert.equal(normalizePartyRecallDifficulty(undefined, "spy"), null);
  assert.throws(
    () => normalizePartyRecallDifficulty("easy", "spy"),
    /does not use a Recall difficulty/,
  );

  assert.deepEqual(partyRoundTimeline("draw", null, 1_000), {
    flashStartsAt: null,
    flashEndsAt: null,
    startsAt: 1_000,
    locksAt: 91_000,
  });
  assert.deepEqual(partyRoundTimeline("recall", "easy", 1_000), {
    flashStartsAt: 1_900,
    flashEndsAt: 5_400,
    startsAt: 5_400,
    locksAt: 95_400,
  });
  assert.deepEqual(partyRoundTimeline("recall", "medium", 1_000), {
    flashStartsAt: 1_900,
    flashEndsAt: 4_400,
    startsAt: 4_400,
    locksAt: 94_400,
  });
  assert.deepEqual(partyRoundTimeline("recall", "hard", 1_000), {
    flashStartsAt: 1_900,
    flashEndsAt: 3_400,
    startsAt: 3_400,
    locksAt: 93_400,
  });
  assert.throws(
    () => partyRoundTimeline("spy", null, 1_000),
    /sequential round timeline/,
  );
});

test("Party Classics selection is deterministic and bounded", () => {
  const first = Array.from({ length: PARTY_MAX_ROUNDS }, (_, index) =>
    partyFlagForRound("room-seed", index + 1).code,
  );
  const repeated = Array.from({ length: PARTY_MAX_ROUNDS }, (_, index) =>
    partyFlagForRound("room-seed", index + 1).code,
  );
  assert.deepEqual(repeated, first);
  assert.equal(first.every((code) => /^[a-z]{2}$/.test(code)), true);
  assert.throws(() => partyFlagForRound("room-seed", 0), /seed is invalid/);
  assert.throws(() => partyFlagForRound("room-seed", 11), /seed is invalid/);
});

test("Party room codes normalize without accepting ambiguous characters", () => {
  assert.equal(normalizePartyShortCode("ABCD-EF23"), "ABCDEF23");
  assert.throws(() => normalizePartyShortCode("ABCD-0F23"), /code is invalid/);
  assert.throws(() => normalizePartyShortCode("ABCD-IF23"), /code is invalid/);
});

test("Party damage, ties and stable placement follow the battle rules", () => {
  const result = scorePartyRound([
    { playerId: "a", joinOrder: 0, health: 100, points: 0, score: 90 },
    { playerId: "b", joinOrder: 1, health: 80, points: 2, score: 90 },
    { playerId: "c", joinOrder: 2, health: 50, points: 1, score: 55 },
    { playerId: "d", joinOrder: 3, health: 20, points: 0, score: null },
  ]);
  assert.deepEqual(
    result.map(({ playerId, damage, nextHealth, nextPoints, roundPlacement, roundWinner }) => ({
      playerId,
      damage,
      nextHealth,
      nextPoints,
      roundPlacement,
      roundWinner,
    })),
    [
      { playerId: "a", damage: 0, nextHealth: 100, nextPoints: 1, roundPlacement: 1, roundWinner: true },
      { playerId: "b", damage: 0, nextHealth: 80, nextPoints: 3, roundPlacement: 1, roundWinner: true },
      { playerId: "c", damage: 35, nextHealth: 15, nextPoints: 1, roundPlacement: 3, roundWinner: false },
      { playerId: "d", damage: 90, nextHealth: 0, nextPoints: 0, roundPlacement: 4, roundWinner: false },
    ],
  );
});

test("Party connection windows and final tie breakers are explicit", () => {
  assert.equal(partyConnectionState(1_000, 16_000), "connected");
  assert.equal(partyConnectionState(1_000, 16_001), "reconnecting");
  assert.equal(partyConnectionState(1_000, 46_000), "reconnecting");
  assert.equal(partyConnectionState(1_000, 46_001), "disconnected");
  assert.equal(partyMatchShouldEnd(1, [100, 0]), true);
  assert.equal(partyMatchShouldEnd(9, [100, 20]), false);
  assert.equal(partyMatchShouldEnd(10, [100, 20]), true);
  assert.deepEqual(
    orderPartyStandings([
      { playerId: "late", joinOrder: 2, points: 2, health: 50, lastRoundScore: 80 },
      { playerId: "score", joinOrder: 1, points: 2, health: 50, lastRoundScore: 90 },
      { playerId: "points", joinOrder: 0, points: 3, health: 1, lastRoundScore: 1 },
    ]).map((player) => player.playerId),
    ["points", "score", "late"],
  );
  assert.deepEqual(
    orderPartyStandings([
      { playerId: "eliminated-leader", joinOrder: 0, points: 8, health: 0, lastRoundScore: 95 },
      { playerId: "survivor", joinOrder: 1, points: 1, health: 1, lastRoundScore: 20 },
      { playerId: "eliminated", joinOrder: 2, points: 2, health: 0, lastRoundScore: 60 },
    ]).map((player) => player.playerId),
    ["survivor", "eliminated-leader", "eliminated"],
  );
});
