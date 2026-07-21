import { randomInt, randomUUID } from "node:crypto";

import {
  findGrowthPack,
  GROWTH_GUARANTEE_STEPS,
  GROWTH_PRACTICE_DAILY_CAP,
  GROWTH_RULES_VERSION,
  GROWTH_STARTER_PACK_KEY,
  growthPackKeys,
  nextGrowthChancePercent,
  type GrowthPackDefinition,
} from "@/lib/growth-rewards";
import {
  DatabaseConflictError,
  getDatabase,
  type AccessGrantRow,
  type GrowthAwardRow,
  type GrowthClaimRow,
  type GrowthProgressRow,
} from "@/server/db";
import type {
  GrowthAccessGrant,
  GrowthAwardReason,
  GrowthClaimResponse,
  GrowthPackSummary,
  GrowthPlayAward,
  GrowthProgress,
  GrowthRewardClaim,
  GrowthSourceType,
  GrowthStateResponse,
} from "@/types/api";

export class GrowthServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export function emptyGrowthProgressRow(sessionId: string, now: Date): GrowthProgressRow {
  return {
    session_id: sessionId,
    eligible_play_count: 0,
    total_growth_steps: 0,
    growth_steps_since_unlock: 0,
    counted_date_key: now.toISOString().slice(0, 10),
    practice_steps_today: 0,
    archive_play_remainder: 0,
    archive_keys: 0,
    starter_pack_granted: false,
    rule_version: GROWTH_RULES_VERSION,
    updated_at: now.getTime(),
  };
}

function packSummary(pack: GrowthPackDefinition): GrowthPackSummary {
  return {
    key: pack.key,
    slug: pack.key,
    title: pack.title,
    description: pack.description,
    flagCount: pack.flagCodes.length,
    accent: pack.accent,
  };
}

function requirePackSummary(key: string) {
  const pack = findGrowthPack(key);
  if (!pack) throw new Error(`Unknown Growth Pack: ${key}`);
  return packSummary(pack);
}

function claimView(row: GrowthClaimRow): GrowthRewardClaim {
  return {
    id: row.id,
    status: row.status,
    candidates: row.candidate_keys.map(requirePackSummary),
    selectedPack: row.selected_pack_key ? requirePackSummary(row.selected_pack_key) : null,
    sourceType: row.source_type,
    createdAt: new Date(row.created_at).toISOString(),
    claimedAt: row.claimed_at === null ? null : new Date(row.claimed_at).toISOString(),
  };
}

function grantView(row: AccessGrantRow): GrowthAccessGrant {
  return {
    id: row.id,
    pack: requirePackSummary(row.entitlement_key),
    source: row.source_type,
    grantedAt: new Date(row.granted_at).toISOString(),
    endsAt: row.ends_at === null ? null : new Date(row.ends_at).toISOString(),
  };
}

export function growthProgressView(
  progress: GrowthProgressRow,
  pendingClaimCount: number,
  now: Date,
): GrowthProgress {
  const dateKey = now.toISOString().slice(0, 10);
  const growthSteps = Math.max(0, progress.growth_steps_since_unlock);
  return {
    eligiblePlayCount: Math.max(0, progress.eligible_play_count),
    totalGrowthSteps: Math.max(0, progress.total_growth_steps),
    growthStepsSinceUnlock: growthSteps,
    practiceStepsToday:
      progress.counted_date_key === dateKey ? Math.max(0, progress.practice_steps_today) : 0,
    practiceDailyCap: GROWTH_PRACTICE_DAILY_CAP,
    nextAccessChancePercent: nextGrowthChancePercent(growthSteps),
    stepsToGuarantee: Math.max(0, GROWTH_GUARANTEE_STEPS - growthSteps),
    archivePlayRemainder: Math.max(0, progress.archive_play_remainder),
    archiveKeys: Math.max(0, progress.archive_keys),
    starterPackGranted: progress.starter_pack_granted,
    pendingClaimCount,
    ruleVersion: GROWTH_RULES_VERSION,
  };
}

export async function growthAwardView(
  sessionId: string,
  award: GrowthAwardRow,
  now: Date,
): Promise<GrowthPlayAward> {
  const pendingClaims = (await getDatabase().listGrowthClaims(sessionId)).filter(
    (claim) => claim.status === "pending",
  );
  return {
    counted: award.counted,
    steps: award.awarded_steps,
    reason: award.reason as GrowthAwardReason,
    deduplicated: award.deduplicated,
    chancePercent:
      award.chance_basis_points === null ? null : award.chance_basis_points / 100,
    rollPercent: award.roll_basis_points === null ? null : award.roll_basis_points / 100,
    unlockTriggered: award.unlock_triggered,
    triggerReason: award.trigger_reason,
    starterGrant: award.starter_pack_key ? requirePackSummary(award.starter_pack_key) : null,
    archiveKeysEarned: award.archive_keys_earned,
    claim: award.claim ? claimView(award.claim) : null,
    progress: growthProgressView(award.progress, pendingClaims.length, now),
  };
}

export function secureGrowthCandidateOrder() {
  const keys = growthPackKeys.filter((key) => key !== GROWTH_STARTER_PACK_KEY);
  for (let index = keys.length - 1; index > 0; index -= 1) {
    const swapIndex = randomInt(index + 1);
    [keys[index], keys[swapIndex]] = [keys[swapIndex], keys[index]];
  }
  return keys;
}

export async function processGrowthPlay(
  sessionId: string,
  input: {
    sourceKey: string;
    sourceType: GrowthSourceType;
    mode: "daily" | "practice" | "bounty";
    dateKey: string;
    requestedSteps: number;
    reason: GrowthAwardReason;
    rollBasisPoints?: number;
    candidateKeys?: string[];
  },
  now = new Date(),
) {
  const award = await getDatabase().awardGrowthSteps({
    sessionId,
    sourceKey: input.sourceKey,
    sourceType: input.sourceType,
    mode: input.mode,
    dateKey: input.dateKey,
    requestedSteps: input.requestedSteps,
    reason: input.reason,
    rollBasisPoints: input.rollBasisPoints ?? randomInt(10_000),
    candidateKeys: input.candidateKeys ?? secureGrowthCandidateOrder(),
    claimId: randomUUID(),
    starterGrantId: randomUUID(),
    starterPackKey: GROWTH_STARTER_PACK_KEY,
    now: now.getTime(),
  });
  return growthAwardView(sessionId, award, now);
}

export async function getGrowthAwardForSource(
  sessionId: string,
  sourceKey: string,
  now = new Date(),
) {
  const award = await getDatabase().findGrowthAward(sessionId, sourceKey);
  return award ? growthAwardView(sessionId, award, now) : null;
}

export async function getGrowthState(
  sessionId: string,
  now = new Date(),
): Promise<GrowthStateResponse> {
  const database = getDatabase();
  const [storedProgress, claims, grants] = await Promise.all([
    database.getGrowthProgress(sessionId),
    database.listGrowthClaims(sessionId),
    database.listAccessGrants(sessionId),
  ]);
  const progress = storedProgress ?? emptyGrowthProgressRow(sessionId, now);
  return {
    serverNow: now.toISOString(),
    progress: growthProgressView(
      progress,
      claims.filter((claim) => claim.status === "pending").length,
      now,
    ),
    pendingClaims: claims.filter((claim) => claim.status === "pending").map(claimView),
    accessGrants: grants
      .filter((grant) => grant.ends_at === null || grant.ends_at > now.getTime())
      .map(grantView),
  };
}

export async function claimGrowthReward(
  sessionId: string,
  claimId: string,
  packKey: string,
  now = new Date(),
): Promise<GrowthClaimResponse> {
  if (!findGrowthPack(packKey) || packKey === GROWTH_STARTER_PACK_KEY) {
    throw new GrowthServiceError(400, "INVALID_GROWTH_PACK", "Choose one of the saved Growth Pack candidates.");
  }
  let claimed;
  try {
    claimed = await getDatabase().claimGrowthReward({
      sessionId,
      claimId,
      packKey,
      grantId: randomUUID(),
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      throw new GrowthServiceError(409, "GROWTH_PACK_UNAVAILABLE", error.message);
    }
    if (error instanceof Error && /does not exist/i.test(error.message)) {
      throw new GrowthServiceError(404, "GROWTH_CLAIM_NOT_FOUND", "This Growth reward is no longer available.");
    }
    if (error instanceof Error && /not one of/i.test(error.message)) {
      throw new GrowthServiceError(400, "INVALID_GROWTH_PACK", error.message);
    }
    throw error;
  }
  const state = await getGrowthState(sessionId, now);
  return {
    ...state,
    claimed: claimView(claimed.claim),
    grant: grantView(claimed.grant),
    deduplicated: claimed.deduplicated,
  };
}
