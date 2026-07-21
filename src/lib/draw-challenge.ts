export const DRAW_CHALLENGE_RULES_VERSION = "draw-challenge-v1" as const;
export const DRAW_CHALLENGE_REMATCH_RULES_VERSION = "draw-challenge-rematch-v1" as const;
export const DRAW_CHALLENGE_TTL_MS = 7 * 24 * 60 * 60 * 1_000;
export const DRAW_CHALLENGE_TOKEN_BYTES = 32;

export type DrawChallengeRulesVersion =
  | typeof DRAW_CHALLENGE_RULES_VERSION
  | typeof DRAW_CHALLENGE_REMATCH_RULES_VERSION;
export type DrawChallengeKind = "source" | "rematch";
export type DrawChallengeSourceMode = "daily" | "practice";
export type DrawChallengeStoredStatus = "open" | "accepted" | "completed" | "cancelled";
export type DrawChallengeEntryMode = "daily" | "challenge";

export function challengeSourceIsCurrentDaily(
  sourceMode: DrawChallengeSourceMode,
  sourceDateKey: string | null,
  now: Date,
) {
  return sourceMode === "daily" && sourceDateKey === now.toISOString().slice(0, 10);
}

export function challengeHasExpired(expiresAt: number, now: Date) {
  return expiresAt <= now.getTime();
}
