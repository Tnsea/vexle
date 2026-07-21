import { createHash } from "node:crypto";

import {
  DAILY_FLAG_CODES_V1,
  findFlag,
} from "@/lib/flag-catalog";
import {
  normalizePublicDisplayName,
  publicDisplayNameKey,
  DisplayNameValidationError,
} from "@/lib/daily-ranking";
import type {
  PartyConnectionState,
  PartyMode,
  PartyRecallDifficulty,
  PartyRulesVersion,
} from "@/types/api";
import {
  PARTY_SPY_MAX_ROUNDS,
  PARTY_SPY_PLAYER_COUNT,
  PARTY_SPY_RULES_VERSION,
} from "@/lib/party-spy";

export const PARTY_DRAW_RULES_VERSION = "party-draw-v1" as const;
export const PARTY_RECALL_RULES_VERSION = "party-recall-v1" as const;
export const PARTY_CLASSICS_VERSION = "party-classics-v1" as const;
export const PARTY_MAX_PLAYERS = 6 as const;
export const PARTY_MAX_ROUNDS = 10 as const;
export const PARTY_ROUND_DURATION_MS = 90_000;
export const PARTY_RECALL_PREPARE_MS = 900;
export const PARTY_RECALL_DEFAULT_DIFFICULTY = "medium" as const;
export const PARTY_RECALL_FLASH_MS: Readonly<Record<PartyRecallDifficulty, number>> = {
  easy: 3_500,
  medium: 2_500,
  hard: 1_500,
};
export const PARTY_CONNECTED_WINDOW_MS = 15_000;
export const PARTY_RECONNECT_GRACE_MS = 45_000;
export const PARTY_LOBBY_TTL_MS = 2 * 60 * 60 * 1_000;
export const PARTY_COMPLETED_TTL_MS = 30 * 60 * 1_000;
export const PARTY_SHORT_CODE_PATTERN = /^[A-HJ-NP-Z2-9]{8}$/;
export const PARTY_INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export const PARTY_CLASSIC_FLAG_CODES = Object.freeze([...DAILY_FLAG_CODES_V1]);

export function partyRulesVersionForMode(mode: PartyMode): PartyRulesVersion {
  if (mode === "recall") return PARTY_RECALL_RULES_VERSION;
  if (mode === "spy") return PARTY_SPY_RULES_VERSION;
  return PARTY_DRAW_RULES_VERSION;
}

export function normalizePartyMode(input: unknown): PartyMode {
  if (input === "draw" || input === "recall" || input === "spy") return input;
  throw new TypeError("The Party mode is invalid.");
}

export function partyMaxPlayersForMode(mode: PartyMode): 4 | 6 {
  return mode === "spy" ? PARTY_SPY_PLAYER_COUNT : PARTY_MAX_PLAYERS;
}

export function partyMaxRoundsForMode(mode: PartyMode): 4 | 10 {
  return mode === "spy" ? PARTY_SPY_MAX_ROUNDS : PARTY_MAX_ROUNDS;
}

export function normalizePartyRecallDifficulty(
  input: unknown,
  mode: PartyMode,
): PartyRecallDifficulty | null {
  if (mode !== "recall") {
    if (input === undefined || input === null) return null;
    throw new TypeError(`${mode === "spy" ? "Spy" : "Draw Battle"} does not use a Recall difficulty.`);
  }
  if (input === undefined || input === null) return PARTY_RECALL_DEFAULT_DIFFICULTY;
  if (input === "easy" || input === "medium" || input === "hard") return input;
  throw new TypeError("The Party Recall difficulty is invalid.");
}

export function partyRoundTimeline(
  mode: PartyMode,
  recallDifficulty: PartyRecallDifficulty | null,
  preparedAt: number,
) {
  if (!Number.isSafeInteger(preparedAt) || preparedAt < 0) {
    throw new TypeError("The Party round timestamp is invalid.");
  }
  if (mode === "spy") {
    throw new TypeError("Party Spy uses its own sequential round timeline.");
  }
  if (mode === "draw") {
    if (recallDifficulty !== null) {
      throw new TypeError("Draw Battle cannot have a Recall difficulty.");
    }
    return {
      flashStartsAt: null,
      flashEndsAt: null,
      startsAt: preparedAt,
      locksAt: preparedAt + PARTY_ROUND_DURATION_MS,
    };
  }
  if (!recallDifficulty || !(recallDifficulty in PARTY_RECALL_FLASH_MS)) {
    throw new TypeError("Party Recall requires a valid difficulty.");
  }
  const flashStartsAt = preparedAt + PARTY_RECALL_PREPARE_MS;
  const flashEndsAt = flashStartsAt + PARTY_RECALL_FLASH_MS[recallDifficulty];
  return {
    flashStartsAt,
    flashEndsAt,
    startsAt: flashEndsAt,
    locksAt: flashEndsAt + PARTY_ROUND_DURATION_MS,
  };
}

export class PartyDisplayNameError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PartyDisplayNameError";
  }
}

export function normalizePartyDisplayName(input: string) {
  try {
    return normalizePublicDisplayName(input);
  } catch (error) {
    if (error instanceof DisplayNameValidationError) {
      throw new PartyDisplayNameError(error.message);
    }
    throw error;
  }
}

export function partyDisplayNameKey(input: string) {
  return publicDisplayNameKey(normalizePartyDisplayName(input));
}

export function normalizePartyShortCode(input: string) {
  const normalized = input.normalize("NFKC").toUpperCase().replace(/[\s-]+/gu, "");
  if (!PARTY_SHORT_CODE_PATTERN.test(normalized)) {
    throw new TypeError("The Party room code is invalid.");
  }
  return normalized;
}

export function partyFlagForRound(seed: string, roundIndex: number) {
  if (!seed || !Number.isSafeInteger(roundIndex) || roundIndex < 1 || roundIndex > PARTY_MAX_ROUNDS) {
    throw new TypeError("The Party round seed is invalid.");
  }
  const digest = createHash("sha256")
    .update(`party-classics-v1:${seed}:${roundIndex}`)
    .digest();
  const offset = digest.readUInt32BE(0) % PARTY_CLASSIC_FLAG_CODES.length;
  const code = PARTY_CLASSIC_FLAG_CODES[offset]!;
  const flag = findFlag(code);
  if (!flag) throw new Error(`Party flag ${code} is unavailable.`);
  return flag;
}

export function partyConnectionState(lastSeenAt: number, now: number): PartyConnectionState {
  if (!Number.isSafeInteger(lastSeenAt) || !Number.isSafeInteger(now) || lastSeenAt < 0 || now < 0) {
    throw new TypeError("Party connection timestamps are invalid.");
  }
  const age = Math.max(0, now - lastSeenAt);
  if (age <= PARTY_CONNECTED_WINDOW_MS) return "connected";
  if (age <= PARTY_RECONNECT_GRACE_MS) return "reconnecting";
  return "disconnected";
}

export interface PartyRoundScoreInput {
  playerId: string;
  joinOrder: number;
  health: number;
  points: number;
  score: number | null;
}

export interface PartyRoundScoreResult extends PartyRoundScoreInput {
  submitted: boolean;
  damage: number;
  nextHealth: number;
  nextPoints: number;
  roundPlacement: number;
  roundWinner: boolean;
}

export function scorePartyRound(players: readonly PartyRoundScoreInput[]) {
  if (players.length < 1 || players.length > PARTY_MAX_PLAYERS) {
    throw new TypeError("A Party round needs one to six eligible players.");
  }
  for (const player of players) {
    if (
      !player.playerId ||
      !Number.isSafeInteger(player.joinOrder) ||
      player.joinOrder < 0 ||
      !Number.isInteger(player.health) ||
      player.health < 1 ||
      player.health > 100 ||
      !Number.isInteger(player.points) ||
      player.points < 0 ||
      (player.score !== null && (!Number.isInteger(player.score) || player.score < 0 || player.score > 100))
    ) {
      throw new TypeError("The Party round score input is invalid.");
    }
  }
  const submitted = players.filter((player) => player.score !== null);
  const highestScore = submitted.length
    ? Math.max(...submitted.map((player) => player.score!))
    : 0;
  const ranked = [...players].sort((left, right) =>
    (right.score ?? 0) - (left.score ?? 0) || left.joinOrder - right.joinOrder,
  );
  const placement = new Map<string, number>();
  let previousScore: number | null = null;
  let previousPlacement = 0;
  ranked.forEach((player, index) => {
    const score = player.score ?? 0;
    const nextPlacement = previousScore === score ? previousPlacement : index + 1;
    placement.set(player.playerId, nextPlacement);
    previousScore = score;
    previousPlacement = nextPlacement;
  });
  return players.map<PartyRoundScoreResult>((player) => {
    const isWinner = player.score !== null && player.score === highestScore;
    const damage = isWinner ? 0 : Math.max(0, highestScore - (player.score ?? 0));
    return {
      ...player,
      submitted: player.score !== null,
      damage,
      nextHealth: Math.max(0, player.health - damage),
      nextPoints: player.points + (isWinner ? 1 : 0),
      roundPlacement: placement.get(player.playerId)!,
      roundWinner: isWinner,
    };
  });
}

export interface PartyStandingInput {
  playerId: string;
  joinOrder: number;
  points: number;
  health: number;
  lastRoundScore: number | null;
}

export function orderPartyStandings(players: readonly PartyStandingInput[]) {
  const survivors = players.filter((player) => player.health > 0);
  const soleSurvivorId = survivors.length === 1 ? survivors[0]!.playerId : null;
  return [...players].sort((left, right) => {
    if (soleSurvivorId) {
      if (left.playerId === soleSurvivorId && right.playerId !== soleSurvivorId) return -1;
      if (right.playerId === soleSurvivorId && left.playerId !== soleSurvivorId) return 1;
    }
    return (
      right.points - left.points ||
      right.health - left.health ||
      (right.lastRoundScore ?? -1) - (left.lastRoundScore ?? -1) ||
      left.joinOrder - right.joinOrder
    );
  });
}

export function partyMatchShouldEnd(roundIndex: number, activeHealth: readonly number[]) {
  if (!Number.isSafeInteger(roundIndex) || roundIndex < 1) {
    throw new TypeError("The Party round index is invalid.");
  }
  const alive = activeHealth.filter((health) => health > 0).length;
  return alive <= 1 || roundIndex >= PARTY_MAX_ROUNDS;
}
