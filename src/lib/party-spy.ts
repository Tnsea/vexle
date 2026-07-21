import { createHash } from "node:crypto";

import {
  flagPatternColors,
  flagPatternTemplateId,
  type FlagCatalogEntry,
} from "@/lib/flag-catalog";
import { getFlagTemplate } from "@/lib/flag-templates";
import type {
  PartySpyColourHint,
  PartySpyLayoutHint,
  PartySpyPhase,
  PartySpyRegionRect,
} from "@/types/api";

export const PARTY_SPY_RULES_VERSION = "party-spy-v1" as const;
export const PARTY_SPY_PLAYER_COUNT = 4 as const;
export const PARTY_SPY_MAX_ROUNDS = 4 as const;
export const PARTY_SPY_PREPARE_MS = 900;
export const PARTY_SPY_BRIEFING_MS = 3_500;
export const PARTY_SPY_TURN_MS = 45_000;
export const PARTY_SPY_VOTING_MS = 30_000;
export const PARTY_SPY_CANVAS_WIDTH = 900 as const;
export const PARTY_SPY_CANVAS_HEIGHT = 540 as const;

export const PARTY_SPY_REGIONS = Object.freeze([
  { x: 0, y: 0, width: 450, height: 270 },
  { x: 450, y: 0, width: 450, height: 270 },
  { x: 0, y: 270, width: 450, height: 270 },
  { x: 450, y: 270, width: 450, height: 270 },
] satisfies PartySpyRegionRect[]);

export const PARTY_SPY_REGION_LABELS = Object.freeze([
  "Top left",
  "Top right",
  "Bottom left",
  "Bottom right",
] as const);

export interface PartySpyTurnTimeline {
  turnIndex: number;
  startsAt: number;
  locksAt: number;
}

export interface PartySpyTimeline {
  preparedAt: number;
  prepareEndsAt: number;
  briefingStartsAt: number;
  briefingEndsAt: number;
  turns: PartySpyTurnTimeline[];
  votingStartsAt: number;
  votingEndsAt: number;
}

export function partySpyTimeline(preparedAt: number): PartySpyTimeline {
  if (!Number.isSafeInteger(preparedAt) || preparedAt < 0) {
    throw new TypeError("The Party Spy timestamp is invalid.");
  }
  const prepareEndsAt = preparedAt + PARTY_SPY_PREPARE_MS;
  const briefingStartsAt = prepareEndsAt;
  const briefingEndsAt = briefingStartsAt + PARTY_SPY_BRIEFING_MS;
  const turns = Array.from({ length: PARTY_SPY_PLAYER_COUNT }, (_, turnIndex) => {
    const startsAt = briefingEndsAt + turnIndex * PARTY_SPY_TURN_MS;
    return { turnIndex, startsAt, locksAt: startsAt + PARTY_SPY_TURN_MS };
  });
  const votingStartsAt = turns.at(-1)!.locksAt;
  return {
    preparedAt,
    prepareEndsAt,
    briefingStartsAt,
    briefingEndsAt,
    turns,
    votingStartsAt,
    votingEndsAt: votingStartsAt + PARTY_SPY_VOTING_MS,
  };
}

export function partySpyPhase(
  timeline: PartySpyTimeline,
  now: number,
  status: "active" | "result" = "active",
): PartySpyPhase {
  if (!Number.isSafeInteger(now) || now < 0) {
    throw new TypeError("The Party Spy clock is invalid.");
  }
  if (status === "result" || now >= timeline.votingEndsAt) return "result";
  if (now < timeline.briefingStartsAt) return "prepare";
  if (now < timeline.briefingEndsAt) return "briefing";
  if (now < timeline.votingStartsAt) return "drawing";
  return "voting";
}

export function partySpyCurrentTurn(timeline: PartySpyTimeline, now: number) {
  if (partySpyPhase(timeline, now) !== "drawing") return null;
  return timeline.turns.find((turn) => now >= turn.startsAt && now < turn.locksAt)?.turnIndex ?? null;
}

function deterministicShuffle(seed: string, values: readonly string[]) {
  const output = [...values];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const digest = createHash("sha256")
      .update(`party-spy-order-v1:${seed}:${index}`)
      .digest();
    const swapIndex = digest.readUInt32BE(0) % (index + 1);
    [output[index], output[swapIndex]] = [output[swapIndex]!, output[index]!];
  }
  return output;
}

export interface PartySpyAssignment {
  playerId: string;
  role: "operative" | "spy";
  turnIndex: number;
  regionIndex: number;
}

export function partySpyAssignments(
  secretSeed: string,
  playerIds: readonly string[],
  roundIndex: number,
) {
  if (
    !secretSeed ||
    playerIds.length !== PARTY_SPY_PLAYER_COUNT ||
    new Set(playerIds).size !== PARTY_SPY_PLAYER_COUNT ||
    playerIds.some((playerId) => !playerId) ||
    !Number.isSafeInteger(roundIndex) ||
    roundIndex < 1 ||
    roundIndex > PARTY_SPY_MAX_ROUNDS
  ) {
    throw new TypeError("The Party Spy assignment input is invalid.");
  }
  const order = deterministicShuffle(secretSeed, playerIds);
  const roundOffset = roundIndex - 1;
  const spyPlayerId = order[roundOffset]!;
  // Region/turn ownership is intentionally based on the caller's stable join
  // order. The secret permutation chooses only the Spy; it must not make the
  // visible drawing schedule unpredictable or violate the four-round rotation.
  const assignments = playerIds.map<PartySpyAssignment>((playerId, baseIndex) => {
    const regionIndex = (baseIndex + roundOffset) % PARTY_SPY_PLAYER_COUNT;
    return {
      playerId,
      role: playerId === spyPlayerId ? "spy" : "operative",
      turnIndex: regionIndex,
      regionIndex,
    };
  });
  return { order, spyPlayerId, assignments };
}

export function partySpyHint(flag: Pick<FlagCatalogEntry, "pattern">): {
  layout: PartySpyLayoutHint;
  colours: PartySpyColourHint;
} {
  const template = getFlagTemplate(flagPatternTemplateId(flag.pattern));
  const colourCount = new Set(
    flagPatternColors(flag.pattern).map((colour) => colour.toLowerCase()),
  ).size;
  return {
    layout: template.family,
    colours: colourCount <= 2 ? "two" : colourCount === 3 ? "three" : "four-plus",
  };
}

export interface PartySpyBallotInput {
  voterPlayerId: string;
  targetPlayerId: string | null;
}

export function scorePartySpyRound(
  playerIds: readonly string[],
  spyPlayerId: string,
  ballots: readonly PartySpyBallotInput[],
) {
  if (
    playerIds.length !== PARTY_SPY_PLAYER_COUNT ||
    new Set(playerIds).size !== PARTY_SPY_PLAYER_COUNT ||
    !playerIds.includes(spyPlayerId)
  ) {
    throw new TypeError("The Party Spy score input is invalid.");
  }
  const playerSet = new Set(playerIds);
  const seenVoters = new Set<string>();
  for (const ballot of ballots) {
    if (
      !playerSet.has(ballot.voterPlayerId) ||
      (ballot.targetPlayerId !== null && !playerSet.has(ballot.targetPlayerId)) ||
      ballot.targetPlayerId === ballot.voterPlayerId ||
      seenVoters.has(ballot.voterPlayerId)
    ) {
      throw new TypeError("The Party Spy ballot is invalid.");
    }
    seenVoters.add(ballot.voterPlayerId);
  }
  const operativeVotesForSpy = ballots.filter(
    (ballot) =>
      ballot.voterPlayerId !== spyPlayerId && ballot.targetPlayerId === spyPlayerId,
  ).length;
  const caught = operativeVotesForSpy >= 2;
  const pointWinners = caught
    ? playerIds.filter((playerId) => playerId !== spyPlayerId)
    : [spyPlayerId];
  return { caught, operativeVotesForSpy, pointWinners };
}

export interface PartySpyStandingInput {
  playerId: string;
  joinOrder: number;
  points: number;
  spyEscapes: number;
  correctSpyVotes: number;
}

export function orderPartySpyStandings(players: readonly PartySpyStandingInput[]) {
  if (
    players.some(
      (player) =>
        !player.playerId ||
        !Number.isSafeInteger(player.joinOrder) ||
        player.joinOrder < 0 ||
        !Number.isSafeInteger(player.points) ||
        player.points < 0 ||
        !Number.isSafeInteger(player.spyEscapes) ||
        player.spyEscapes < 0 ||
        !Number.isSafeInteger(player.correctSpyVotes) ||
        player.correctSpyVotes < 0,
    )
  ) {
    throw new TypeError("The Party Spy standing is invalid.");
  }
  return [...players].sort(
    (left, right) =>
      right.points - left.points ||
      right.spyEscapes - left.spyEscapes ||
      right.correctSpyVotes - left.correctSpyVotes ||
      left.joinOrder - right.joinOrder,
  );
}

export function partySpyMatchShouldEnd(roundIndex: number, activePlayerCount: number) {
  if (
    !Number.isSafeInteger(roundIndex) ||
    roundIndex < 1 ||
    !Number.isSafeInteger(activePlayerCount) ||
    activePlayerCount < 0 ||
    activePlayerCount > PARTY_SPY_PLAYER_COUNT
  ) {
    throw new TypeError("The Party Spy match state is invalid.");
  }
  return activePlayerCount !== PARTY_SPY_PLAYER_COUNT || roundIndex >= PARTY_SPY_MAX_ROUNDS;
}
