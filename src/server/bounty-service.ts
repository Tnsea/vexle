import { createHash, randomInt, randomUUID } from "node:crypto";

import {
  DAILY_BOUNTY_RULES_VERSION,
  DAILY_BOUNTY_THRESHOLD,
  dailyBountyDateKeyAt,
  dailyBountyPhaseAt,
  publishDailyBountyBoard,
  type DailyBountyBoard,
  type DailyBountyTarget,
} from "@/lib/bounties";
import { findFlag, flagModelDetail } from "@/lib/flag-catalog";
import { stableCanonicalJson } from "@/lib/flag-model";
import { GROWTH_STARTER_PACK_KEY } from "@/lib/growth-rewards";
import { packCatalog, type PackDefinition } from "@/lib/packs";
import {
  BountyDatabaseError,
  getDatabase,
  type AccessGrantRow,
  type BountyBoardRecord,
  type BountyClaimRow,
  type BountyRewardRow,
  type ResultRow,
} from "@/server/db";
import {
  growthAwardView,
  secureGrowthCandidateOrder,
} from "@/server/growth-service";
import type {
  BountyBoardView,
  BountyClaimRequest,
  BountyClaimResponse,
  BountyResultState,
  BountyRewardView,
  BountyTargetView,
  BountyTodayResponse,
  GrowthPackSummary,
} from "@/types/api";

export class BountyServiceError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "BountyServiceError";
  }
}

const BOUNTY_ERROR_STATUS: Readonly<Record<string, number>> = {
  INVALID_BOUNTY_REQUEST: 400,
  BOUNTY_NOT_FOUND: 404,
  DAILY_DRAW_REQUIRED: 409,
  BOUNTY_RESULT_INELIGIBLE: 409,
  BOUNTY_SCORE_TOO_LOW: 409,
  BOUNTY_TARGET_ALREADY_CLAIMED: 409,
  BOUNTY_RESULT_ALREADY_CLAIMED: 409,
  BOUNTY_REWARD_NOT_READY: 409,
  BOUNTY_PACK_NOT_ELIGIBLE: 409,
  BOUNTY_ALL_OWNED_MISMATCH: 409,
  BOUNTY_REWARD_ALREADY_CLAIMED: 409,
  IDEMPOTENCY_CONFLICT: 409,
  BOUNTY_BOARD_EXPIRED: 410,
  BOUNTY_BOARD_UNAVAILABLE: 503,
};

export function bountyServiceErrorForDatabase(error: BountyDatabaseError) {
  const status = BOUNTY_ERROR_STATUS[error.code] ?? 409;
  const messages: Readonly<Record<string, string>> = {
    BOUNTY_NOT_FOUND: "That Daily Bounty item is not available.",
    DAILY_DRAW_REQUIRED: "Complete today's Daily Draw before playing Daily Bounties.",
    BOUNTY_RESULT_INELIGIBLE: "That result cannot claim this Daily Bounty target.",
    BOUNTY_SCORE_TOO_LOW: "A server score of at least 65 is required to claim this ticket.",
    BOUNTY_TARGET_ALREADY_CLAIMED: "This Daily Bounty target is already claimed.",
    BOUNTY_RESULT_ALREADY_CLAIMED: "That result has already claimed a Daily Bounty target.",
    BOUNTY_REWARD_NOT_READY: "Claim all three target tickets before choosing the Pack reward.",
    BOUNTY_PACK_NOT_ELIGIBLE: "That Pack is no longer eligible for this Daily Bounty reward.",
    BOUNTY_ALL_OWNED_MISMATCH: "At least one eligible Growth Pack is still available.",
    BOUNTY_REWARD_ALREADY_CLAIMED: "This Daily Bounty reward was already completed with another selection.",
    IDEMPOTENCY_CONFLICT: "This request ID was already used for another Daily Bounty action.",
    BOUNTY_BOARD_EXPIRED: "This Daily Bounty board has reset. Load today's new board.",
    BOUNTY_BOARD_UNAVAILABLE: "Today's Daily Bounty board is temporarily unavailable.",
  };
  return new BountyServiceError(
    status,
    error.code,
    messages[error.code] ?? "The Daily Bounty action could not be completed.",
  );
}

function digest(value: unknown) {
  return `sha256:${createHash("sha256").update(stableCanonicalJson(value)).digest("hex")}`;
}

function packSummary(pack: PackDefinition): GrowthPackSummary {
  return {
    key: pack.key,
    slug: pack.slug,
    title: pack.title,
    description: pack.shortDescription,
    flagCount: pack.flagCodes.length,
    accent: pack.accent,
  };
}

function permanentPackKeys(grants: readonly AccessGrantRow[]) {
  return new Set(
    grants
      .filter((grant) =>
        grant.entitlement_type === "growth_pack" &&
        grant.source_type !== "bounty" &&
        grant.ends_at === null &&
        grant.revoked_at === null,
      )
      .map((grant) => grant.entitlement_key),
  );
}

function eligibleGrowthPacks(grants: readonly AccessGrantRow[]) {
  const owned = permanentPackKeys(grants);
  return packCatalog.filter(
    (pack) => pack.accessType === "growth" && !owned.has(pack.key),
  );
}

function boardRecordFor(board: DailyBountyBoard, now: Date): BountyBoardRecord {
  const boardId = randomUUID();
  return {
    board: {
      id: boardId,
      date_key: board.dateKey,
      rules_version: board.rulesVersion,
      content_hash: board.contentHash,
      starts_at: Date.parse(board.startsAt),
      ends_at: Date.parse(board.endsAt),
      threshold: board.threshold,
      created_at: now.getTime(),
    },
    targets: board.targets.map((target) => ({
      board_id: boardId,
      target_key: target.targetKey,
      position: target.position,
      flag_code: target.flagCode,
      flag_catalog_version: target.flagCatalogVersion,
      model_version: target.flagModelVersion,
      model_hash: target.canonicalAssetHash,
      scoring_version: target.algorithmVersion,
      grade_rules_version: target.gradeConfigVersion,
      threshold: target.threshold,
    })),
  };
}

function assertPersistedBoard(
  record: BountyBoardRecord,
  expected: DailyBountyBoard,
) {
  const boardMatches =
    record.board.date_key === expected.dateKey &&
    record.board.rules_version === expected.rulesVersion &&
    record.board.content_hash === expected.contentHash &&
    record.board.starts_at === Date.parse(expected.startsAt) &&
    record.board.ends_at === Date.parse(expected.endsAt) &&
    record.board.threshold === expected.threshold;
  const ordered = [...record.targets].sort((left, right) => left.position - right.position);
  const targetsMatch = ordered.length === expected.targets.length && ordered.every((row, index) => {
    const target = expected.targets[index];
    return Boolean(target) &&
      row.board_id === record.board.id &&
      row.target_key === target.targetKey &&
      row.position === target.position &&
      row.flag_code === target.flagCode &&
      row.flag_catalog_version === target.flagCatalogVersion &&
      row.model_version === target.flagModelVersion &&
      row.model_hash === target.canonicalAssetHash &&
      row.scoring_version === target.algorithmVersion &&
      row.grade_rules_version === target.gradeConfigVersion &&
      row.threshold === target.threshold;
  });
  if (!boardMatches || !targetsMatch) {
    throw new BountyServiceError(
      503,
      "BOUNTY_BOARD_UNAVAILABLE",
      "Today's frozen Daily Bounty board could not be verified.",
    );
  }
  return record;
}

async function materializeBoard(board: DailyBountyBoard, now: Date) {
  const database = getDatabase();
  let record = await database.findBountyBoard(board.dateKey);
  if (!record) {
    try {
      record = await database.materializeBountyBoard(boardRecordFor(board, now));
    } catch (error) {
      if (error instanceof BountyDatabaseError) throw bountyServiceErrorForDatabase(error);
      throw error;
    }
  }
  return assertPersistedBoard(record, board);
}

export function bountyPuzzleId(board: DailyBountyBoard, target: DailyBountyTarget) {
  return `bounty:${board.dateKey}:${target.targetKey}:${target.flagCode}`;
}

export async function resolveBountyPuzzle(
  sessionId: string,
  input: {
    puzzleId: string;
    dateKey: string;
    targetKey: string;
    rulesVersion: string;
  },
  now = new Date(),
) {
  const currentDateKey = dailyBountyDateKeyAt(now);
  if (input.dateKey !== currentDateKey) {
    const requestedStart = Date.parse(`${input.dateKey}T00:00:00.000Z`);
    throw new BountyServiceError(
      Number.isFinite(requestedStart) && requestedStart < now.getTime() ? 410 : 404,
      Number.isFinite(requestedStart) && requestedStart < now.getTime()
        ? "BOUNTY_BOARD_EXPIRED"
        : "BOUNTY_NOT_FOUND",
      "This Daily Bounty board is not active.",
    );
  }
  const board = publishDailyBountyBoard(currentDateKey);
  if (dailyBountyPhaseAt(board, now) !== "active") {
    throw new BountyServiceError(410, "BOUNTY_BOARD_EXPIRED", "This Daily Bounty board has reset.");
  }
  if (input.rulesVersion !== DAILY_BOUNTY_RULES_VERSION) {
    throw new BountyServiceError(409, "BOUNTY_RESULT_INELIGIBLE", "The Daily Bounty rules changed. Reload the board.");
  }
  const target = board.targets.find((candidate) => candidate.targetKey === input.targetKey);
  if (!target || input.puzzleId !== bountyPuzzleId(board, target)) {
    throw new BountyServiceError(404, "BOUNTY_NOT_FOUND", "That Daily Bounty target is not available.");
  }
  const flag = findFlag(target.flagCode);
  if (!flag || flagModelDetail(flag) !== "complete") {
    throw new BountyServiceError(503, "BOUNTY_BOARD_UNAVAILABLE", "That Daily Bounty target is unavailable.");
  }
  const record = await materializeBoard(board, now);
  const [dailyResult, claims] = await Promise.all([
    getDatabase().findDailyResult(sessionId, currentDateKey),
    getDatabase().listBountyClaims(sessionId, record.board.id),
  ]);
  if (!dailyResult) {
    throw new BountyServiceError(
      409,
      "DAILY_DRAW_REQUIRED",
      "Complete today's Daily Draw before playing Daily Bounties.",
    );
  }
  if (claims.some((claim) => claim.target_key === target.targetKey)) {
    throw new BountyServiceError(
      409,
      "BOUNTY_TARGET_ALREADY_CLAIMED",
      "This Daily Bounty target is already claimed.",
    );
  }
  return { board, record, target, flag };
}

function targetView(
  board: DailyBountyBoard,
  target: DailyBountyTarget,
  claim: BountyClaimRow | undefined,
  results: readonly ResultRow[],
): BountyTargetView {
  const flag = findFlag(target.flagCode);
  if (!flag || flagModelDetail(flag) !== "complete") {
    throw new BountyServiceError(503, "BOUNTY_BOARD_UNAVAILABLE", "A Daily Bounty target is unavailable.");
  }
  const targetResults = results
    .filter((result) =>
      result.mode === "bounty" &&
      result.bounty_target_key === target.targetKey &&
      result.bounty_rules_version === board.rulesVersion &&
      result.bounty_board_content_hash === board.contentHash &&
      result.bounty_result_key,
    )
    .sort((left, right) => right.score - left.score || right.created_at - left.created_at || right.id - left.id);
  const best = targetResults[0];
  return {
    targetKey: target.targetKey,
    position: target.position,
    flagCode: target.flagCode,
    country: target.country,
    threshold: DAILY_BOUNTY_THRESHOLD,
    claimed: Boolean(claim),
    claimedAt: claim ? new Date(claim.claimed_at).toISOString() : null,
    stepsAwarded: claim?.steps_awarded ?? null,
    bestScore: best?.score ?? null,
    claimableResultId:
      !claim && best && best.score >= DAILY_BOUNTY_THRESHOLD
        ? best.bounty_result_key ?? null
        : null,
    puzzle: {
      id: bountyPuzzleId(board, target),
      mode: "bounty",
      flagCode: target.flagCode,
      country: target.country,
      modelDetail: flagModelDetail(flag),
      dateKey: board.dateKey,
      startsAt: board.startsAt,
      endsAt: board.endsAt,
      algorithmVersion: target.algorithmVersion,
      flagModelVersion: target.flagModelVersion,
      canonicalAssetHash: target.canonicalAssetHash,
      bountyTargetKey: target.targetKey,
      bountyRulesVersion: board.rulesVersion,
    },
  };
}

function rewardView(
  reward: BountyRewardRow | undefined,
  eligible: readonly PackDefinition[],
): BountyRewardView {
  if (!reward) {
    return eligible.length > 0
      ? { status: "pending", choices: eligible.map(packSummary) }
      : { status: "all_owned" };
  }
  if (reward.status === "all_owned") {
    return {
      status: "completed_all_owned",
      completedAt: new Date(reward.completed_at).toISOString(),
    };
  }
  const pack = reward.pack_key ? packCatalog.find((candidate) => candidate.key === reward.pack_key) : null;
  if (
    !pack ||
    !reward.pack_content_version ||
    reward.pack_content_version !== pack.contentVersion ||
    reward.starts_at === null ||
    reward.ends_at === null
  ) {
    throw new BountyServiceError(503, "BOUNTY_BOARD_UNAVAILABLE", "The saved Daily Bounty reward is unavailable.");
  }
  return {
    status: "pack_granted",
    pack: packSummary(pack),
    startsAt: new Date(reward.starts_at).toISOString(),
    endsAt: new Date(reward.ends_at).toISOString(),
  };
}

async function boardProjection(
  sessionId: string,
  board: DailyBountyBoard,
  record: BountyBoardRecord,
  now: Date,
): Promise<BountyBoardView> {
  const database = getDatabase();
  const [dailyResult, claims, results, storedReward, grants] = await Promise.all([
    database.findDailyResult(sessionId, board.dateKey),
    database.listBountyClaims(sessionId, record.board.id),
    database.listBountyResults(sessionId, record.board.id),
    database.findBountyReward(sessionId, record.board.id),
    database.listAccessGrants(sessionId),
  ]);
  if (!dailyResult && (claims.length > 0 || storedReward)) {
    throw new BountyServiceError(503, "BOUNTY_BOARD_UNAVAILABLE", "Daily Bounty ownership could not be verified.");
  }
  const claimedByTarget = new Map(claims.map((claim) => [claim.target_key, claim]));
  const targets = board.targets.map((target) =>
    targetView(board, target, claimedByTarget.get(target.targetKey), results),
  );
  const eligible = eligibleGrowthPacks(grants);
  const reward = claims.length < 3
    ? ({ status: "locked" } as const)
    : rewardView(storedReward, eligible);
  return {
    dateKey: board.dateKey,
    rulesVersion: board.rulesVersion,
    startsAt: board.startsAt,
    endsAt: board.endsAt,
    threshold: board.threshold,
    dailyPrerequisite: dailyResult ? "complete" : "required",
    progress: { claimed: claims.length, total: 3 },
    targets,
    reward,
  };
}

export async function getTodayBounty(
  sessionId: string,
  now = new Date(),
): Promise<BountyTodayResponse> {
  const board = publishDailyBountyBoardAtSafe(now);
  const record = await materializeBoard(board, now);
  return {
    serverNow: now.toISOString(),
    board: await boardProjection(sessionId, board, record, now),
  };
}

function publishDailyBountyBoardAtSafe(now: Date) {
  try {
    return publishDailyBountyBoard(dailyBountyDateKeyAt(now));
  } catch {
    throw new BountyServiceError(503, "BOUNTY_BOARD_UNAVAILABLE", "Today's Daily Bounty board is unavailable.");
  }
}

export function bountyResultState(
  row: ResultRow,
  board: DailyBountyBoard,
): BountyResultState {
  if (
    row.mode !== "bounty" ||
    !row.bounty_result_key ||
    !row.bounty_target_key ||
    row.date_key !== board.dateKey ||
    row.bounty_rules_version !== board.rulesVersion ||
    row.bounty_board_content_hash !== board.contentHash
  ) {
    throw new BountyServiceError(409, "BOUNTY_RESULT_INELIGIBLE", "The saved Daily Bounty result is invalid.");
  }
  return {
    dateKey: board.dateKey,
    targetKey: row.bounty_target_key,
    resultId: row.bounty_result_key,
    threshold: DAILY_BOUNTY_THRESHOLD,
    claimable: row.score >= DAILY_BOUNTY_THRESHOLD,
    claimed: false,
    endsAt: board.endsAt,
  };
}

export async function claimTodayBounty(
  sessionId: string,
  dateKey: string,
  request: BountyClaimRequest,
  now = new Date(),
): Promise<BountyClaimResponse> {
  if (dateKey !== dailyBountyDateKeyAt(now)) {
    throw new BountyServiceError(410, "BOUNTY_BOARD_EXPIRED", "This Daily Bounty board has reset.");
  }
  const bodyDigest = digest({ dateKey, ...request });
  try {
    if (request.action === "claim_target") {
      const record = await getDatabase().claimBountyTarget({
        sessionId,
        dateKey,
        targetKey: request.targetKey,
        resultKey: request.resultId,
        requestId: request.requestId,
        requestDigest: bodyDigest,
        rollBasisPoints: randomInt(10_000),
        candidateKeys: secureGrowthCandidateOrder(),
        claimId: randomUUID(),
        starterGrantId: randomUUID(),
        starterPackKey: GROWTH_STARTER_PACK_KEY,
        now: now.getTime(),
      });
      const state = await getTodayBounty(sessionId, now);
      const award = await growthAwardView(sessionId, record.award, now);
      return {
        ...state,
        mutation: {
          action: "claim_target",
          deduplicated: record.deduplicated,
          awardedSteps: record.claim.steps_awarded,
          growthAward: { ...award, rollPercent: null },
        },
      };
    }

    const grants = await getDatabase().listAccessGrants(sessionId);
    const eligiblePacks = eligibleGrowthPacks(grants);
    const record = await getDatabase().claimBountyReward({
      sessionId,
      dateKey,
      requestId: request.requestId,
      requestDigest: bodyDigest,
      rewardId: randomUUID(),
      grantId: request.selection.kind === "pack" ? randomUUID() : null,
      selection: request.selection,
      eligiblePacks: eligiblePacks.map((pack) => ({
        packKey: pack.key,
        contentVersion: pack.contentVersion,
      })),
      now: now.getTime(),
    });
    const state = await getTodayBounty(sessionId, now);
    return {
      ...state,
      mutation: {
        action: "claim_reward",
        deduplicated: record.deduplicated,
        awardedSteps: null,
        growthAward: null,
      },
    };
  } catch (error) {
    if (error instanceof BountyDatabaseError) throw bountyServiceErrorForDatabase(error);
    throw error;
  }
}
