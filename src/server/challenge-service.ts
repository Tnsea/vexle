import { createHash, createHmac, randomUUID } from "node:crypto";

import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import {
  dailyFlagEntry,
  findFlag,
  flagModelDetail,
  utcDateKey,
} from "@/lib/flag-catalog";
import {
  DRAW_CHALLENGE_REMATCH_RULES_VERSION,
  DRAW_CHALLENGE_RULES_VERSION,
  DRAW_CHALLENGE_TTL_MS,
  challengeHasExpired,
  challengeSourceIsCurrentDaily,
} from "@/lib/draw-challenge";
import type { DrawingTimeline } from "@/lib/drawing-timeline";
import { GRADE_CONFIG_VERSION, gradeForScore } from "@/lib/grades";
import {
  resolveFlagModel,
  type CanonicalAssetHash,
  type FlagModelVersion,
} from "@/lib/flag-model";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
  type DrawChallengeHistoryRecord,
  type DrawChallengeRecord,
  type ResultRow,
} from "@/server/db";
import { getDailyPuzzle, getStats } from "@/server/game-service";
import { getGrowthAwardForSource, processGrowthPlay } from "@/server/growth-service";
import {
  flagReferencePngDataUrl,
  InvalidDrawingError,
  SCORE_ALGORITHM_VERSION,
  scoreDrawing,
} from "@/server/scoring";
import type {
  CreateDrawChallengeResponse,
  DrawChallengeAcceptedView,
  DrawChallengeCancelResponse,
  DrawChallengeEntryResponse,
  DrawChallengeHistoryItem,
  DrawChallengeHistoryProgress,
  DrawChallengeHistoryResponse,
  DrawChallengePrompt,
  DrawChallengeView,
  DrawChallengeViewerRole,
  DrawChallengeViewResponse,
  GrowthAwardReason,
  GrowthPlayAward,
  PuzzleResponse,
} from "@/types/api";

const CREATE_WINDOW_MS = 10 * 60_000;
const MAX_CREATES_PER_WINDOW = 20;
const SUBMISSION_WINDOW_MS = 10 * 60_000;
const MAX_RESULTS_PER_WINDOW = 60;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DEVELOPMENT_SECRET = "vexle-local-draw-challenge-secret-change-before-production";
const PUBLIC_CHALLENGE_PUZZLE_ID = "draw-challenge:private-v1";
const DRAW_CHALLENGE_HISTORY_LIMIT = 64;
const operationTails = new Map<string, Promise<void>>();

async function acquireOperation(key: string) {
  const previous = operationTails.get(key) ?? Promise.resolve();
  let releaseGate!: () => void;
  const gate = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });
  const tail = previous.then(() => gate);
  operationTails.set(key, tail);
  await previous;
  return () => {
    releaseGate();
    if (operationTails.get(key) === tail) operationTails.delete(key);
  };
}

export class ChallengeServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

export interface DrawChallengeSubmissionInput {
  kind: "draw_challenge";
  submissionRequestId: string;
  puzzleId: string;
  drawingDataUrl: string;
  drawingTimeline: DrawingTimeline;
  flagModelVersion: FlagModelVersion;
  canonicalAssetHash: CanonicalAssetHash;
}

export interface BindDailyChallengeInput {
  kind: "bind_daily";
  submissionRequestId: string;
}

export type ChallengeEntryInput = DrawChallengeSubmissionInput | BindDailyChallengeInput;

function challengeSecret() {
  const configured = process.env.VEXLE_CHALLENGE_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new ChallengeServiceError(
    503,
    "CHALLENGE_NOT_CONFIGURED",
    "Private Draw Challenges are not configured on this server.",
  );
}

function hmac(domain: string, value: string) {
  return createHmac("sha256", challengeSecret())
    .update(`${domain}:${value}`)
    .digest();
}

function challengeToken(challengeId: string, requestId: string) {
  return hmac("draw-challenge-token-v1", `${challengeId}:${requestId}`).toString("base64url");
}

function isCanonicalDateKey(value: string) {
  if (!DATE_KEY_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && utcDateKey(new Date(timestamp)) === value;
}

export function drawChallengeTokenHash(token: string) {
  if (!TOKEN_PATTERN.test(token)) {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  return createHash("sha256")
    .update(`draw-challenge-token-hash-v1:${token}`)
    .digest("hex");
}

function recordToken(record: Pick<DrawChallengeRecord, "challenge">) {
  const token = challengeToken(record.challenge.id, record.challenge.request_id);
  if (drawChallengeTokenHash(token) !== record.challenge.token_hash) {
    throw new ChallengeServiceError(
      503,
      "CHALLENGE_SECRET_CHANGED",
      "This private Challenge cannot be restored with the current server key.",
    );
  }
  return token;
}

export function drawChallengePathForActivity(challenge: Pick<
  DrawChallengeRecord["challenge"],
  "id" | "request_id" | "token_hash"
>) {
  const token = challengeToken(challenge.id, challenge.request_id);
  if (drawChallengeTokenHash(token) !== challenge.token_hash) {
    throw new ChallengeServiceError(
      503,
      "CHALLENGE_SECRET_CHANGED",
      "This private Challenge cannot be restored with the current server key.",
    );
  }
  return `/challenge/${token}`;
}

async function findChallenge(token: string) {
  const record = await getDatabase().findDrawChallengeByTokenHash(drawChallengeTokenHash(token));
  if (!record) {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  return record;
}

function viewerRole(record: DrawChallengeRecord, sessionId: string | null): DrawChallengeViewerRole {
  if (!sessionId) return "guest";
  if (record.challenge.creator_session_id === sessionId) return "creator";
  if (
    record.opponentEntry?.session_id === sessionId ||
    record.challenge.intended_opponent_session_id === sessionId
  ) return "opponent";
  return "guest";
}

function requireFrozenFlag(record: Pick<DrawChallengeRecord, "challenge">) {
  const resolved = resolveFlagModel(
    record.challenge.flag_code,
    record.challenge.flag_model_version,
    record.challenge.canonical_asset_hash,
  );
  if (
    !resolved ||
    !flagCodeMayEnterPublicSurface(record.challenge.flag_code, "sharing") ||
    record.challenge.algorithm_version !== SCORE_ALGORITHM_VERSION ||
    record.challenge.grade_config_version !== GRADE_CONFIG_VERSION ||
    record.challenge.rules_version !== (
      record.challenge.challenge_kind === "rematch"
        ? DRAW_CHALLENGE_REMATCH_RULES_VERSION
        : DRAW_CHALLENGE_RULES_VERSION
    )
  ) {
    throw new ChallengeServiceError(
      409,
      "CHALLENGE_REVISION_UNAVAILABLE",
      "The frozen flag or scoring revision for this Challenge is no longer executable.",
    );
  }
  return resolved;
}

function currentDaily(record: DrawChallengeRecord, now: Date) {
  return record.challenge.challenge_kind === "source" && challengeSourceIsCurrentDaily(
    record.challenge.source_mode,
    record.challenge.source_date_key,
    now,
  );
}

function prompt(record: DrawChallengeRecord, now: Date): DrawChallengePrompt {
  const usesCurrentDaily = currentDaily(record, now);
  return {
    sourceMode: record.challenge.source_mode,
    country: usesCurrentDaily ? null : findFlag(record.challenge.flag_code)?.country ?? null,
    usesCurrentDaily,
  };
}

function resultMatchesChallengeDaily(record: DrawChallengeRecord, result: ResultRow | undefined) {
  return Boolean(
    result &&
      result.mode === "daily" &&
      result.date_key === record.challenge.source_date_key &&
      result.flag_code === record.challenge.flag_code &&
      result.flag_model_version === record.challenge.flag_model_version &&
      result.canonical_asset_hash === record.challenge.canonical_asset_hash &&
      result.algorithm_version === record.challenge.algorithm_version,
  );
}

async function independentPuzzle(
  record: DrawChallengeRecord,
  sessionId: string,
  now: Date,
): Promise<PuzzleResponse> {
  const resolved = requireFrozenFlag(record);
  return {
    puzzle: {
      id: PUBLIC_CHALLENGE_PUZZLE_ID,
      mode: "challenge",
      flagCode: resolved.flag.code,
      country: resolved.flag.country,
      modelDetail: flagModelDetail(resolved.flag),
      algorithmVersion: record.challenge.algorithm_version,
      flagModelVersion: resolved.provenance.flagModelVersion,
      canonicalAssetHash: resolved.provenance.canonicalAssetHash,
    },
    completed: false,
    result: null,
    stats: await getStats(sessionId, now),
    dailyInsights: null,
    dailyRecallHandoff: null,
    growthAward: null,
    packProgress: null,
  };
}

async function acceptedView(
  record: DrawChallengeRecord,
  role: DrawChallengeViewerRole,
  sessionId: string | null,
  now: Date,
): Promise<DrawChallengeAcceptedView> {
  const viewBase = {
    kind: record.challenge.challenge_kind,
    state: "accepted" as const,
    serverNow: now.toISOString(),
    expiresAt: new Date(record.challenge.expires_at).toISOString(),
    viewerRole: role,
  };
  const base = {
    ...viewBase,
    prompt: prompt(record, now),
  };
  if (role === "creator") {
    return { ...base, action: "wait_for_opponent", puzzle: null };
  }
  if (role !== "opponent") {
    return { ...viewBase, action: "claimed", puzzle: null };
  }
  if (!sessionId) {
    throw new ChallengeServiceError(403, "CHALLENGE_NOT_ACCEPTED", "Accept this private Challenge before drawing.");
  }

  if (record.challenge.source_mode === "daily" && record.challenge.source_date_key) {
    const saved = await getDatabase().findDailyResult(sessionId, record.challenge.source_date_key);
    if (resultMatchesChallengeDaily(record, saved)) {
      return { ...base, action: "bind_saved_daily", puzzle: null };
    }
    if (currentDaily(record, now)) {
      const daily = await getDailyPuzzle(sessionId, now);
      if (
        daily.puzzle.flagCode !== record.challenge.flag_code ||
        daily.puzzle.flagModelVersion !== record.challenge.flag_model_version ||
        daily.puzzle.canonicalAssetHash !== record.challenge.canonical_asset_hash ||
        daily.puzzle.algorithmVersion !== record.challenge.algorithm_version
      ) {
        throw new ChallengeServiceError(
          409,
          "DAILY_CHALLENGE_CHANGED",
          "Today's Daily revision no longer matches this private Challenge.",
        );
      }
      if (daily.completed && resultMatchesChallengeDaily(record, await getDatabase().findDailyResult(
        sessionId,
        record.challenge.source_date_key,
      ))) {
        return { ...base, action: "bind_saved_daily", puzzle: null };
      }
      return { ...base, action: "complete_current_daily", puzzle: daily };
    }
  }

  return {
    ...base,
    action: "draw_challenge",
    puzzle: await independentPuzzle(record, sessionId, now),
  };
}

async function rematchActiveView(
  record: DrawChallengeRecord,
  role: DrawChallengeViewerRole,
  sessionId: string | null,
  now: Date,
): Promise<DrawChallengeAcceptedView> {
  const viewBase = {
    kind: "rematch" as const,
    state: "accepted" as const,
    serverNow: now.toISOString(),
    expiresAt: new Date(record.challenge.expires_at).toISOString(),
    viewerRole: role,
  };
  const base = {
    ...viewBase,
    prompt: prompt(record, now),
  };
  if (role === "guest") {
    return {
      ...viewBase,
      action: "claimed",
      puzzle: null,
    };
  }
  if (!sessionId) {
    throw new ChallengeServiceError(403, "CHALLENGE_NOT_ACCEPTED", "Open this private Rematch as one of its participants.");
  }
  const entry = role === "creator" ? record.creatorEntry : record.opponentEntry;
  if (!entry) {
    throw new ChallengeServiceError(409, "CHALLENGE_NOT_ACCEPTED", "Accept this private Rematch before drawing.");
  }
  if (entry.result_id !== null) {
    const otherEntry = role === "creator" ? record.opponentEntry : record.creatorEntry;
    return {
      ...base,
      action: "wait_for_opponent",
      waitingFor: otherEntry ? "submission" : "acceptance",
      puzzle: null,
    };
  }
  return {
    ...base,
    action: "draw_challenge",
    puzzle: await independentPuzzle(record, sessionId, now),
  };
}

function challengeGrowthSource(entry: DrawChallengeRecord["creatorEntry"]) {
  return `challenge-entry:${entry.id}`;
}

async function completedGrowth(
  record: DrawChallengeRecord,
  role: DrawChallengeViewerRole,
  now: Date,
) {
  if (role !== "creator" && role !== "opponent") return null;
  const entry = role === "creator" ? record.creatorEntry : record.opponentEntry;
  if (!entry || entry.result_mode !== "challenge") return null;
  return getGrowthAwardForSource(
    entry.session_id,
    challengeGrowthSource(entry),
    now,
  );
}

async function projectChallenge(
  record: DrawChallengeRecord,
  sessionId: string | null,
  now: Date,
): Promise<DrawChallengeView> {
  const role = viewerRole(record, sessionId);
  const base = {
    kind: record.challenge.challenge_kind,
    serverNow: now.toISOString(),
    expiresAt: new Date(record.challenge.expires_at).toISOString(),
    viewerRole: role,
  };
  if (record.challenge.status === "cancelled") {
    return {
      ...base,
      state: "cancelled",
      reason:
        role !== "guest" && record.challenge.cancel_reason === "participant_cancelled"
          ? "participant"
          : null,
    };
  }
  if (
    record.challenge.status !== "completed" &&
    challengeHasExpired(record.challenge.expires_at, now)
  ) return { ...base, state: "expired" };
  const frozenFlag = requireFrozenFlag(record);

  if (record.challenge.status === "completed") {
    const participant = role === "creator" || role === "opponent";
    const creator = record.creatorResult;
    const opponent = record.opponentResult;
    if (!creator || !opponent) {
      throw new ChallengeServiceError(409, "CHALLENGE_INCOMPLETE", "The completed Challenge result is unavailable.");
    }
    const creatorScore = creator.score;
    const opponentScore = opponent.score;
    const winner = creatorScore === opponentScore
      ? "tie" as const
      : creatorScore > opponentScore
        ? "creator" as const
        : "opponent" as const;
    const viewerOutcome = winner === "tie"
      ? "tie" as const
      : winner === role
        ? "win" as const
        : "loss" as const;
    return {
      ...base,
      state: "completed",
      spoilerHidden: currentDaily(record, now) && !participant,
      comparison: participant
        ? {
            country: frozenFlag.flag.country,
            flagCode: record.challenge.flag_code,
            referenceDataUrl: flagReferencePngDataUrl(frozenFlag.flag),
            sourceMode: record.challenge.source_mode,
            winner,
            viewerOutcome,
            creator: {
              score: creatorScore,
              grade: creator.grade_label,
              drawingDataUrl: `data:image/png;base64,${creator.drawing_png_base64}`,
              completedAt: new Date(record.creatorEntry.completed_at ?? creator.created_at).toISOString(),
            },
            opponent: {
              score: opponentScore,
              grade: opponent.grade_label,
              drawingDataUrl: `data:image/png;base64,${opponent.drawing_png_base64}`,
              completedAt: new Date(record.opponentEntry?.completed_at ?? opponent.created_at).toISOString(),
            },
          }
        : null,
      growthAward: participant ? await completedGrowth(record, role, now) : null,
    };
  }

  if (record.challenge.challenge_kind === "rematch") {
    if (role === "guest") {
      return rematchActiveView(record, role, sessionId, now);
    }
    if (role === "opponent" && !record.opponentEntry) {
      return {
        ...base,
        state: "open",
        prompt: prompt(record, now),
        canAccept: true,
      };
    }
    return rematchActiveView(record, role, sessionId, now);
  }

  if (record.challenge.status === "accepted" || record.opponentEntry) {
    return acceptedView(record, role, sessionId, now);
  }

  return {
    ...base,
    state: "open",
    prompt: prompt(record, now),
    canAccept: role === "guest",
  };
}

function mapDatabaseConflict(error: DatabaseConflictError): never {
  const message = error.message;
  if (/SELF_ACCEPT/.test(message)) {
    throw new ChallengeServiceError(409, "CHALLENGE_SELF_ACCEPT", "You cannot accept your own private Challenge.");
  }
  if (/PARENT_FORBIDDEN|INTENDED_OPPONENT_ONLY/.test(message)) {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  if (/PARENT_NOT_FOUND/.test(message)) {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  if (/PARENT_INCOMPLETE/.test(message)) {
    throw new ChallengeServiceError(409, "REMATCH_PARENT_INCOMPLETE", "A Rematch can start only after both drawings are complete.");
  }
  if (/CHAIN_LIMIT/.test(message)) {
    throw new ChallengeServiceError(
      409,
      "CHALLENGE_CHAIN_LIMIT",
      "This private match has reached its 64-attempt history limit.",
    );
  }
  if (/RATE_LIMITED/.test(message)) {
    throw new ChallengeServiceError(429, "CHALLENGE_RATE_LIMITED", "Too many private Challenge requests were submitted. Try again later.");
  }
  if (/EXPIRED/.test(message)) {
    throw new ChallengeServiceError(410, "CHALLENGE_EXPIRED", "This private Challenge has expired.");
  }
  if (/NOT_ACCEPTED/.test(message)) {
    throw new ChallengeServiceError(403, "CHALLENGE_NOT_ACCEPTED", "Accept this private Challenge before submitting.");
  }
  if (/DAILY_RESULT_NOT_FOUND/.test(message)) {
    throw new ChallengeServiceError(409, "DAILY_RESULT_NOT_FOUND", "Complete or restore the matching Daily result first.");
  }
  if (/UNAVAILABLE|CANCELLED/.test(message)) {
    throw new ChallengeServiceError(410, "CHALLENGE_UNAVAILABLE", "This private Challenge is no longer available.");
  }
  if (/MISMATCH|UNVERSIONED|SOURCE/.test(message)) {
    throw new ChallengeServiceError(409, "CHALLENGE_CONTENT_MISMATCH", "The saved result does not match this frozen Challenge.");
  }
  throw new ChallengeServiceError(409, "CHALLENGE_CONFLICT", "The private Challenge changed. Refresh and try again.");
}

type ChallengeParticipantRole = Exclude<DrawChallengeViewerRole, "guest">;

interface ValidatedHistoryRecord {
  record: DrawChallengeHistoryRecord;
  creatorId: string;
  opponentId: string | null;
  viewerRole: ChallengeParticipantRole;
}

function challengeHistoryNotFound(): never {
  throw new ChallengeServiceError(
    404,
    "CHALLENGE_NOT_FOUND",
    "This private Challenge link is unavailable.",
  );
}

function unorderedParticipantPairMatches(
  leftCreator: string,
  leftOpponent: string,
  rightCreator: string,
  rightOpponent: string,
) {
  return (
    (leftCreator === rightCreator && leftOpponent === rightOpponent) ||
    (leftCreator === rightOpponent && leftOpponent === rightCreator)
  );
}

function validStoredTimestamp(value: number | null) {
  return value === null || (Number.isSafeInteger(value) && value >= 0);
}

async function validateChallengeHistoryChain(
  records: DrawChallengeHistoryRecord[],
  currentTokenHash: string,
  sessionId: string,
): Promise<{
  current: ValidatedHistoryRecord;
  records: ValidatedHistoryRecord[];
  rounds: Map<string, number>;
  attempts: Map<string, number>;
}> {
  if (records.length === 0 || records.length > DRAW_CHALLENGE_HISTORY_LIMIT) {
    challengeHistoryNotFound();
  }

  const database = getDatabase();
  const canonicalIds = new Map<string, Promise<string>>();
  const canonical = (value: string) => {
    const existing = canonicalIds.get(value);
    if (existing) return existing;
    const resolved = database.resolveSessionId(value);
    canonicalIds.set(value, resolved);
    return resolved;
  };
  const canonicalViewer = await canonical(sessionId);
  const byId = new Map<string, DrawChallengeHistoryRecord>();
  for (const record of records) {
    if (byId.has(record.challenge.id)) challengeHistoryNotFound();
    byId.set(record.challenge.id, record);
  }

  const roots = records.filter((record) => record.challenge.parent_challenge_id === null);
  if (
    roots.length !== 1 ||
    roots[0]!.challenge.challenge_kind !== "source" ||
    roots[0]!.challenge.intended_opponent_session_id !== null
  ) {
    challengeHistoryNotFound();
  }
  const root = roots[0]!;
  const currentRecords = records.filter(
    (record) => record.challenge.token_hash === currentTokenHash,
  );
  if (currentRecords.length !== 1) challengeHistoryNotFound();

  const validated: ValidatedHistoryRecord[] = [];
  for (const record of records) {
    const challenge = record.challenge;
    const acceptedTimestampValid = challenge.accepted_at === null ||
      (challenge.accepted_at >= challenge.created_at &&
        challenge.accepted_at < challenge.expires_at);
    const completedTimestampValid = challenge.completed_at === null ||
      (challenge.accepted_at !== null &&
        challenge.completed_at >= challenge.accepted_at &&
        challenge.completed_at < challenge.expires_at);
    const cancellationTimestampValid = challenge.cancel_reason === "participant_cancelled"
      ? challenge.cancelled_at !== null &&
        challenge.cancelled_at >= challenge.created_at &&
        challenge.cancelled_at < challenge.expires_at
      : challenge.cancel_reason === "expired_replaced"
        ? challenge.challenge_kind === "rematch" &&
          challenge.cancelled_at !== null &&
          challenge.cancelled_at >= challenge.expires_at
        : true;
    const cancellationMetadataValid = challenge.status === "cancelled"
      ? challenge.cancel_reason !== null &&
        challenge.cancelled_at !== null &&
        (challenge.cancel_reason === "participant_cancelled"
          ? challenge.cancel_request_id !== null
          : challenge.cancel_request_id === null)
      : challenge.cancel_reason === null &&
        challenge.cancel_request_id === null &&
        challenge.cancelled_at === null;
    const lifecycleMetadataValid =
      (challenge.status === "open" &&
        challenge.accepted_at === null &&
        challenge.completed_at === null) ||
      (challenge.status === "accepted" &&
        challenge.accepted_at !== null &&
        challenge.completed_at === null) ||
      (challenge.status === "completed" &&
        challenge.accepted_at !== null &&
        challenge.completed_at !== null) ||
      (challenge.status === "cancelled" &&
        (challenge.cancel_reason === "participant_cancelled" ||
          challenge.cancel_reason === "expired_replaced") &&
        challenge.completed_at === null);
    if (
      !Number.isSafeInteger(challenge.created_at) ||
      challenge.created_at < 0 ||
      !Number.isSafeInteger(challenge.expires_at) ||
      challenge.expires_at <= challenge.created_at ||
      challenge.expires_at - challenge.created_at > DRAW_CHALLENGE_TTL_MS ||
      !validStoredTimestamp(challenge.accepted_at) ||
      !validStoredTimestamp(challenge.completed_at) ||
      !validStoredTimestamp(challenge.cancelled_at) ||
      !acceptedTimestampValid ||
      !completedTimestampValid ||
      !cancellationTimestampValid ||
      !cancellationMetadataValid ||
      !lifecycleMetadataValid ||
      challenge.source_result_id !== root.challenge.source_result_id ||
      challenge.source_mode !== root.challenge.source_mode ||
      challenge.source_date_key !== root.challenge.source_date_key ||
      challenge.flag_code !== root.challenge.flag_code ||
      challenge.flag_model_version !== root.challenge.flag_model_version ||
      challenge.canonical_asset_hash !== root.challenge.canonical_asset_hash ||
      challenge.algorithm_version !== root.challenge.algorithm_version ||
      challenge.grade_config_version !== root.challenge.grade_config_version ||
      challenge.rules_version !== (
        challenge.challenge_kind === "source"
          ? DRAW_CHALLENGE_RULES_VERSION
          : DRAW_CHALLENGE_REMATCH_RULES_VERSION
      ) ||
      challenge.cancel_reason === "owner_deleted" ||
      challenge.cancel_reason === "void_self_merge" ||
      record.creatorEntry.challenge_id !== challenge.id ||
      record.creatorEntry.role !== "creator" ||
      (challenge.challenge_kind === "source" &&
        (record.creatorResult === null ||
          record.creatorEntry.result_id !== challenge.source_result_id ||
          record.creatorResult.id !== challenge.source_result_id)) ||
      (record.opponentEntry !== null) !== (challenge.accepted_at !== null) ||
      (record.opponentEntry !== null &&
        (record.opponentEntry.challenge_id !== challenge.id ||
          record.opponentEntry.role !== "opponent"))
    ) {
      challengeHistoryNotFound();
    }
    try {
      requireFrozenFlag(record);
    } catch {
      challengeHistoryNotFound();
    }

    const [creatorId, storedCreatorId, intendedOpponentId, acceptedOpponentId] =
      await Promise.all([
        canonical(record.creatorEntry.session_id),
        canonical(challenge.creator_session_id),
        challenge.intended_opponent_session_id
          ? canonical(challenge.intended_opponent_session_id)
          : Promise.resolve(null),
        record.opponentEntry
          ? canonical(record.opponentEntry.session_id)
          : Promise.resolve(null),
      ]);
    if (creatorId !== storedCreatorId) challengeHistoryNotFound();

    let opponentId: string | null;
    if (challenge.challenge_kind === "source") {
      if (challenge.parent_challenge_id !== null || intendedOpponentId !== null) {
        challengeHistoryNotFound();
      }
      opponentId = acceptedOpponentId;
    } else {
      if (challenge.parent_challenge_id === null || intendedOpponentId === null) {
        challengeHistoryNotFound();
      }
      if (acceptedOpponentId !== null && acceptedOpponentId !== intendedOpponentId) {
        challengeHistoryNotFound();
      }
      opponentId = intendedOpponentId;
    }
    if (opponentId !== null && opponentId === creatorId) challengeHistoryNotFound();

    if (
      (record.creatorResult !== null &&
        (record.creatorEntry.result_id !== record.creatorResult.id ||
          await canonical(record.creatorResult.session_id) !== creatorId)) ||
      (record.creatorResult === null && record.creatorEntry.result_id !== null) ||
      (record.opponentResult !== null &&
        (record.opponentEntry === null ||
          record.opponentEntry.result_id !== record.opponentResult.id ||
          acceptedOpponentId === null ||
          await canonical(record.opponentResult.session_id) !== acceptedOpponentId)) ||
      (record.opponentResult === null &&
        record.opponentEntry !== null &&
        record.opponentEntry.result_id !== null) ||
      (record.creatorResult !== null &&
        (!Number.isInteger(record.creatorResult.score) ||
          record.creatorResult.score < 0 ||
          record.creatorResult.score > 100)) ||
      (record.opponentResult !== null &&
        (!Number.isInteger(record.opponentResult.score) ||
          record.opponentResult.score < 0 ||
          record.opponentResult.score > 100)) ||
      (challenge.status === "completed" &&
        (record.creatorResult === null || record.opponentResult === null))
    ) {
      challengeHistoryNotFound();
    }
    const bothResultsPresent =
      record.creatorResult !== null && record.opponentResult !== null;
    if (
      (challenge.challenge_kind === "source" &&
        ((challenge.status === "open" && record.opponentEntry !== null) ||
          (challenge.status === "accepted" &&
            (record.opponentEntry === null || record.opponentResult !== null)))) ||
      (challenge.challenge_kind === "rematch" &&
        ((challenge.status === "open" && record.opponentEntry !== null) ||
          (challenge.status === "accepted" && record.opponentEntry === null))) ||
      (challenge.status === "completed" && !bothResultsPresent) ||
      (challenge.status !== "completed" && bothResultsPresent)
    ) {
      challengeHistoryNotFound();
    }

    const role = canonicalViewer === creatorId
      ? "creator"
      : canonicalViewer === opponentId
        ? "opponent"
        : null;
    if (!role) challengeHistoryNotFound();
    validated.push({ record, creatorId, opponentId, viewerRole: role });
  }

  const validatedRoot = validated.find(
    (item) => item.record.challenge.id === root.challenge.id,
  )!;
  if (records.length > 1 && validatedRoot.opponentId === null) {
    challengeHistoryNotFound();
  }
  if (validatedRoot.opponentId !== null) {
    for (const item of validated) {
      if (
        item.opponentId === null ||
        !unorderedParticipantPairMatches(
          item.creatorId,
          item.opponentId,
          validatedRoot.creatorId,
          validatedRoot.opponentId,
        )
      ) {
        challengeHistoryNotFound();
      }
    }
  }

  const children = new Map<string, DrawChallengeHistoryRecord[]>();
  for (const record of records) {
    if (record.challenge.id === root.challenge.id) continue;
    if (record.challenge.challenge_kind !== "rematch") challengeHistoryNotFound();
    const parentId = record.challenge.parent_challenge_id;
    const parent = parentId ? byId.get(parentId) : undefined;
    if (!parent || parent.challenge.status !== "completed") challengeHistoryNotFound();
    const siblings = children.get(parent.challenge.id) ?? [];
    siblings.push(record);
    children.set(parent.challenge.id, siblings);
  }
  for (const siblings of children.values()) {
    if (
      siblings.filter((item) => item.challenge.status === "completed").length > 1 ||
      siblings.filter((item) => item.challenge.status !== "cancelled").length > 1
    ) {
      challengeHistoryNotFound();
    }
  }

  const rounds = new Map<string, number>([[root.challenge.id, 1]]);
  const visiting = new Set<string>();
  const resolveRound = (record: DrawChallengeHistoryRecord): number => {
    const existing = rounds.get(record.challenge.id);
    if (existing) return existing;
    if (visiting.has(record.challenge.id)) challengeHistoryNotFound();
    visiting.add(record.challenge.id);
    const parentId = record.challenge.parent_challenge_id;
    const parent = parentId ? byId.get(parentId) : undefined;
    if (!parent) challengeHistoryNotFound();
    const round = resolveRound(parent) + 1;
    visiting.delete(record.challenge.id);
    rounds.set(record.challenge.id, round);
    return round;
  };
  for (const record of records) resolveRound(record);

  const attempts = new Map<string, number>([[root.challenge.id, 1]]);
  for (const siblings of children.values()) {
    siblings
      .sort(
        (left, right) =>
          left.challenge.created_at - right.challenge.created_at ||
          left.challenge.id.localeCompare(right.challenge.id),
      )
      .forEach((record, index) => attempts.set(record.challenge.id, index + 1));
  }
  if (attempts.size !== records.length) challengeHistoryNotFound();

  const current = validated.find(
    (item) => item.record.challenge.token_hash === currentTokenHash,
  );
  if (!current) challengeHistoryNotFound();
  return { current, records: validated, rounds, attempts };
}

function historyState(
  record: DrawChallengeHistoryRecord,
  now: Date,
): DrawChallengeHistoryItem["state"] {
  if (record.challenge.cancel_reason === "expired_replaced") return "expired";
  if (record.challenge.status === "cancelled") return "cancelled";
  if (
    record.challenge.status !== "completed" &&
    challengeHasExpired(record.challenge.expires_at, now)
  ) return "expired";
  return record.challenge.status;
}

function historyProgress(
  item: ValidatedHistoryRecord,
  state: DrawChallengeHistoryItem["state"],
): DrawChallengeHistoryProgress {
  if (state === "completed") return "completed";
  if (state === "expired") return "expired";
  if (state === "cancelled") return "ended";
  const ownEntry = item.viewerRole === "creator"
    ? item.record.creatorEntry
    : item.record.opponentEntry;
  if (
    item.record.challenge.challenge_kind === "source" &&
    state === "open" &&
    item.viewerRole === "creator"
  ) return "waiting_for_friend";
  if (ownEntry?.result_id !== null && ownEntry?.result_id !== undefined) {
    return "waiting_for_result";
  }
  return "ready_to_draw";
}

function historyScores(item: ValidatedHistoryRecord) {
  if (item.record.challenge.status !== "completed") {
    return { outcome: null, ownScore: null, friendScore: null };
  }
  const ownResult = item.viewerRole === "creator"
    ? item.record.creatorResult
    : item.record.opponentResult;
  const friendResult = item.viewerRole === "creator"
    ? item.record.opponentResult
    : item.record.creatorResult;
  if (!ownResult || !friendResult) challengeHistoryNotFound();
  const outcome = ownResult.score === friendResult.score
    ? "tie" as const
    : ownResult.score > friendResult.score
      ? "win" as const
      : "loss" as const;
  return { outcome, ownScore: ownResult.score, friendScore: friendResult.score };
}

function historyCanCancel(item: ValidatedHistoryRecord, now: Date) {
  const challenge = item.record.challenge;
  if (
    challenge.status === "completed" ||
    challenge.status === "cancelled" ||
    challengeHasExpired(challenge.expires_at, now)
  ) return false;
  if (challenge.challenge_kind === "source" && !item.record.opponentEntry) {
    return item.viewerRole === "creator";
  }
  return true;
}

function mapHistoryReadConflict(error: DatabaseConflictError): never {
  if (/NOT_FOUND|FORBIDDEN|NOT_PARTICIPANT|CHAIN|OWNER_DELETED|SELF_MERGE/.test(error.message)) {
    challengeHistoryNotFound();
  }
  throw error;
}

function mapCancellationConflict(error: DatabaseConflictError): never {
  if (/CANCEL_REQUEST(?:_ID)?_CONFLICT|REQUEST_ID_CONFLICT/.test(error.message)) {
    throw new ChallengeServiceError(
      409,
      "REQUEST_ID_CONFLICT",
      "That cancellation request ID is already in use.",
    );
  }
  if (/NOT_FOUND|FORBIDDEN|NOT_PARTICIPANT|INTENDED_OPPONENT_ONLY/.test(error.message)) {
    challengeHistoryNotFound();
  }
  if (/NOT_CANCELLABLE|COMPLETED|EXPIRED|SYSTEM_CANCELLED|UNAVAILABLE/.test(error.message)) {
    throw new ChallengeServiceError(
      409,
      "CHALLENGE_NOT_CANCELLABLE",
      "This private Challenge cannot be ended.",
    );
  }
  throw error;
}

export async function getDrawChallengeHistory(
  sessionId: string,
  token: string,
  now = new Date(),
): Promise<DrawChallengeHistoryResponse> {
  const database = getDatabase();
  sessionId = await database.resolveSessionId(sessionId);
  const currentTokenHash = drawChallengeTokenHash(token);
  let chain: DrawChallengeHistoryRecord[];
  try {
    chain = await database.listDrawChallengeChain({
      tokenHash: currentTokenHash,
      sessionId,
      maxRecords: DRAW_CHALLENGE_HISTORY_LIMIT,
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) mapHistoryReadConflict(error);
    if (error instanceof DatabaseValidationError) challengeHistoryNotFound();
    throw error;
  }
  let validated: Awaited<ReturnType<typeof validateChallengeHistoryChain>>;
  try {
    validated = await validateChallengeHistoryChain(chain, currentTokenHash, sessionId);
  } catch (error) {
    if (error instanceof DatabaseConflictError) mapHistoryReadConflict(error);
    if (error instanceof DatabaseValidationError) challengeHistoryNotFound();
    throw error;
  }

  let items: DrawChallengeHistoryItem[];
  try {
    items = validated.records.map((item) => {
      const state = historyState(item.record, now);
      const scores = historyScores(item);
      const endedAt = state === "completed"
        ? item.record.challenge.completed_at
        : state === "expired"
          ? item.record.challenge.expires_at
          : state === "cancelled"
            ? item.record.challenge.cancelled_at
            : null;
      return {
        round: validated.rounds.get(item.record.challenge.id)!,
        attempt: validated.attempts.get(item.record.challenge.id)!,
        kind: item.record.challenge.challenge_kind,
        state,
        current: item.record.challenge.token_hash === currentTokenHash,
        progress: historyProgress(item, state),
        viewerRole: item.viewerRole,
        ...scores,
        createdAt: new Date(item.record.challenge.created_at).toISOString(),
        endedAt: endedAt === null ? null : new Date(endedAt).toISOString(),
        url: `/challenge/${recordToken(item.record)}`,
      };
    });
  } catch (error) {
    if (error instanceof ChallengeServiceError) challengeHistoryNotFound();
    throw error;
  }
  items.sort(
    (left, right) =>
      left.round - right.round ||
      left.attempt - right.attempt ||
      left.createdAt.localeCompare(right.createdAt) ||
      left.url.localeCompare(right.url),
  );
  const current = items.find((item) => item.current);
  if (!current) challengeHistoryNotFound();
  return {
    history: {
      currentRound: current.round,
      currentAttempt: current.attempt,
      roundCount: Math.max(...items.map((item) => item.round)),
      attemptCount: items.length,
      canCancel: historyCanCancel(validated.current, now),
      items,
    },
  };
}

export async function cancelDrawChallenge(
  sessionId: string,
  token: string,
  requestId: string,
  now = new Date(),
): Promise<DrawChallengeCancelResponse> {
  const database = getDatabase();
  sessionId = await database.resolveSessionId(sessionId);
  let cancelled;
  try {
    cancelled = await database.cancelDrawChallenge({
      tokenHash: drawChallengeTokenHash(token),
      sessionId,
      requestId,
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) mapCancellationConflict(error);
    throw error;
  }
  return {
    challenge: await projectChallenge(cancelled.record, sessionId, now),
    deduplicated: cancelled.deduplicated,
  };
}

export async function createDrawChallenge(
  sessionId: string,
  resultId: number,
  requestId: string,
  publicOrigin: string,
  now = new Date(),
): Promise<CreateDrawChallengeResponse> {
  const database = getDatabase();
  sessionId = await database.resolveSessionId(sessionId);
  const releaseOperation = await acquireOperation(`create:${sessionId}`);
  try {
  const source = await database.findResultById(resultId);
  if (!source || source.session_id !== sessionId) {
    throw new ChallengeServiceError(404, "RESULT_NOT_FOUND", "That saved result is not available for a Challenge.");
  }
  if (source.mode !== "daily" && source.mode !== "practice") {
    throw new ChallengeServiceError(400, "CHALLENGE_MODE_UNSUPPORTED", "Only completed Daily or Practice Draw results can start a Challenge.");
  }
  if (
    !source.flag_model_version ||
    !source.canonical_asset_hash ||
    !resolveFlagModel(source.flag_code, source.flag_model_version, source.canonical_asset_hash) ||
    source.algorithm_version !== SCORE_ALGORITHM_VERSION ||
    !flagCodeMayEnterPublicSurface(source.flag_code, "sharing")
  ) {
    throw new ChallengeServiceError(
      409,
      "CHALLENGE_SOURCE_UNAVAILABLE",
      "This saved result does not have a playable, publication-approved frozen revision.",
    );
  }
  if (source.mode === "daily" && !source.date_key) {
    throw new ChallengeServiceError(409, "CHALLENGE_SOURCE_UNAVAILABLE", "This Daily result has no authoritative date.");
  }
  if (
    source.mode === "daily" &&
    source.date_key &&
    (
      !isCanonicalDateKey(source.date_key) ||
      source.date_key > utcDateKey(now) ||
      dailyFlagEntry(source.date_key).code !== source.flag_code ||
      source.puzzle_id !== `daily:${source.date_key}:${source.flag_code}`
    )
  ) {
    throw new ChallengeServiceError(
      409,
      "CHALLENGE_SOURCE_UNAVAILABLE",
      "This Daily result does not match its authoritative UTC puzzle.",
    );
  }

  const existing = await database.findDrawChallengeByCreatorRequest(sessionId, requestId);
  if (existing) {
    if (existing.challenge.source_result_id !== resultId) {
      throw new ChallengeServiceError(409, "CHALLENGE_REQUEST_CONFLICT", "That Challenge request ID is already in use.");
    }
    return createChallengeResponse(existing, publicOrigin, true);
  }

  const challengeId = randomUUID();
  const token = challengeToken(challengeId, requestId);
  const tokenHash = drawChallengeTokenHash(token);
  let created;
  try {
    created = await database.createDrawChallenge({
      id: challengeId,
      creatorEntryId: randomUUID(),
      creatorSessionId: sessionId,
      sourceResultId: resultId,
      requestId,
      tokenHash,
      gradeConfigVersion: GRADE_CONFIG_VERSION,
      rulesVersion: DRAW_CHALLENGE_RULES_VERSION,
      expiresAt: now.getTime() + DRAW_CHALLENGE_TTL_MS,
      rateWindowStartsAt: now.getTime() - CREATE_WINDOW_MS,
      maxCreates: MAX_CREATES_PER_WINDOW,
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) mapDatabaseConflict(error);
    throw error;
  }
  return createChallengeResponse(created.record, publicOrigin, created.deduplicated);
  } finally {
    releaseOperation();
  }
}

function createChallengeResponse(
  record: DrawChallengeRecord,
  publicOrigin: string,
  deduplicated: boolean,
): CreateDrawChallengeResponse {
  const token = recordToken(record);
  return {
    challenge: {
      kind: record.challenge.challenge_kind,
      title: record.challenge.challenge_kind === "rematch"
        ? "Vexle private Draw Rematch"
        : "Vexle private Draw Challenge",
      text: record.challenge.challenge_kind === "rematch"
        ? "Same flag, two fresh drawings. Both results stay hidden until you each submit."
        : "Draw the same flag from memory. Both results stay hidden until you submit.",
      url: new URL(`/challenge/${token}`, publicOrigin).toString(),
      expiresAt: new Date(record.challenge.expires_at).toISOString(),
      deduplicated,
    },
  };
}

export async function createDrawChallengeRematch(
  sessionId: string,
  parentToken: string,
  requestId: string,
  publicOrigin: string,
  now = new Date(),
): Promise<CreateDrawChallengeResponse> {
  const database = getDatabase();
  sessionId = await database.resolveSessionId(sessionId);
  const parent = await findChallenge(parentToken);
  const role = viewerRole(parent, sessionId);
  if (
    parent.challenge.status !== "completed" ||
    !parent.creatorResult ||
    !parent.opponentEntry ||
    !parent.opponentResult
  ) {
    throw new ChallengeServiceError(
      409,
      "REMATCH_PARENT_INCOMPLETE",
      "A Rematch can start only after both drawings are complete.",
    );
  }
  if (role !== "creator" && role !== "opponent") {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  requireFrozenFlag(parent);
  const releaseOperation = await acquireOperation(`rematch:${parent.challenge.id}`);
  try {
    const challengeId = randomUUID();
    const token = challengeToken(challengeId, requestId);
    let created;
    try {
      created = await database.createDrawChallengeRematch({
        id: challengeId,
        creatorEntryId: randomUUID(),
        parentTokenHash: drawChallengeTokenHash(parentToken),
        creatorSessionId: sessionId,
        requestId,
        tokenHash: drawChallengeTokenHash(token),
        rulesVersion: DRAW_CHALLENGE_REMATCH_RULES_VERSION,
        expiresAt: now.getTime() + DRAW_CHALLENGE_TTL_MS,
        rateWindowStartsAt: now.getTime() - CREATE_WINDOW_MS,
        maxCreates: MAX_CREATES_PER_WINDOW,
        now: now.getTime(),
      });
    } catch (error) {
      if (error instanceof DatabaseConflictError) mapDatabaseConflict(error);
      throw error;
    }
    return createChallengeResponse(created.record, publicOrigin, created.deduplicated);
  } finally {
    releaseOperation();
  }
}

export async function getDrawChallenge(
  sessionId: string | null,
  token: string,
  now = new Date(),
): Promise<DrawChallengeViewResponse> {
  const ownerSessionId = sessionId
    ? await getDatabase().resolveSessionId(sessionId)
    : null;
  return { challenge: await projectChallenge(await findChallenge(token), ownerSessionId, now) };
}

export async function acceptDrawChallenge(
  sessionId: string,
  token: string,
  now = new Date(),
): Promise<DrawChallengeViewResponse> {
  sessionId = await getDatabase().resolveSessionId(sessionId);
  const tokenHash = drawChallengeTokenHash(token);
  const before = await findChallenge(token);
  if (before.challenge.status === "cancelled" || challengeHasExpired(before.challenge.expires_at, now)) {
    return { challenge: await projectChallenge(before, sessionId, now) };
  }
  requireFrozenFlag(before);
  if (
    before.challenge.challenge_kind === "rematch" &&
    viewerRole(before, sessionId) !== "opponent"
  ) {
    throw new ChallengeServiceError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  try {
    const accepted = await getDatabase().acceptDrawChallenge({
      tokenHash,
      sessionId,
      opponentEntryId: randomUUID(),
      now: now.getTime(),
    });
    return { challenge: await projectChallenge(accepted.record, sessionId, now) };
  } catch (error) {
    if (error instanceof DatabaseConflictError && /CLAIMED/.test(error.message)) {
      return { challenge: await projectChallenge(await findChallenge(token), sessionId, now) };
    }
    if (error instanceof DatabaseConflictError) mapDatabaseConflict(error);
    throw error;
  }
}

function growthEligibility(timeline: DrawingTimeline, serverElapsedMs: number): {
  requestedSteps: number;
  reason: GrowthAwardReason;
} {
  const meaningfulEvents = timeline.events.filter(
    (event) => event.tool !== "clear" && event.tool !== "eraser",
  );
  if (meaningfulEvents.length === 0) return { requestedSteps: 0, reason: "interaction_missing" };
  if (timeline.durationMs < 750 || serverElapsedMs < 750) {
    return { requestedSteps: 0, reason: "response_too_fast" };
  }
  if (timeline.durationMs > serverElapsedMs + 5_000) {
    return { requestedSteps: 0, reason: "risk_rejected" };
  }
  if (timeline.durationMs > 5 * 60_000) return { requestedSteps: 0, reason: "response_timed_out" };
  return { requestedSteps: 1, reason: "counted" };
}

async function ensureChallengeGrowth(
  record: DrawChallengeRecord,
  result: ResultRow,
  now: Date,
): Promise<GrowthPlayAward | null> {
  const entry = [record.creatorEntry, record.opponentEntry].find(
    (candidate) => candidate?.result_id === result.id,
  );
  if (!entry || entry.result_mode !== "challenge") return null;
  const timeline = result.drawing_timeline;
  const eligibility = timeline
    ? growthEligibility(
        timeline,
        Math.max(0, result.created_at - entry.accepted_at),
      )
    : { requestedSteps: 0, reason: "interaction_missing" as const };
  return processGrowthPlay(
    entry.session_id,
    {
      sourceKey: challengeGrowthSource(entry),
      sourceType: "challenge",
      mode: "practice",
      dateKey: utcDateKey(new Date(result.created_at)),
      ...eligibility,
    },
    now,
  );
}

export async function submitDrawChallengeEntry(
  sessionId: string,
  token: string,
  input: ChallengeEntryInput,
  now = new Date(),
): Promise<DrawChallengeEntryResponse> {
  const database = getDatabase();
  sessionId = await database.resolveSessionId(sessionId);
  const tokenHash = drawChallengeTokenHash(token);
  const releaseOperation = await acquireOperation(`submit:${sessionId}`);
  try {
  let record = await findChallenge(token);
  const ownEntry = [record.creatorEntry, record.opponentEntry].find(
    (entry) =>
      entry?.session_id === sessionId &&
      (record.challenge.challenge_kind === "rematch" || entry.role === "opponent"),
  );
  if (!ownEntry) {
    throw new ChallengeServiceError(403, "CHALLENGE_NOT_ACCEPTED", "Accept this private Challenge before submitting.");
  }
  if (record.challenge.status === "cancelled") {
    throw new ChallengeServiceError(410, "CHALLENGE_UNAVAILABLE", "This private Challenge is no longer available.");
  }
  const ownResult = ownEntry.role === "creator" ? record.creatorResult : record.opponentResult;
  if (ownEntry.result_id !== null && ownResult) {
    if (
      (record.challenge.challenge_kind === "source" && record.challenge.status !== "completed") ||
      record.challenge.cancel_reason !== null
    ) {
      throw new ChallengeServiceError(410, "CHALLENGE_UNAVAILABLE", "This private Challenge is no longer available.");
    }
    if (ownEntry.result_mode === "challenge") {
      await ensureChallengeGrowth(record, ownResult, now);
    }
    return { challenge: await projectChallenge(record, sessionId, now), deduplicated: true };
  }
  if (challengeHasExpired(record.challenge.expires_at, now)) {
    throw new ChallengeServiceError(410, "CHALLENGE_EXPIRED", "This private Challenge has expired.");
  }
  requireFrozenFlag(record);

  if (input.kind === "bind_daily") {
    if (
      record.challenge.challenge_kind !== "source" ||
      record.challenge.source_mode !== "daily" ||
      !record.challenge.source_date_key
    ) {
      throw new ChallengeServiceError(400, "DAILY_BIND_UNAVAILABLE", "This Challenge does not use a Daily result.");
    }
    try {
      const completed = await database.completeDrawChallengeWithExistingResult({
        tokenHash,
        sessionId,
        submissionRequestId: input.submissionRequestId,
        now: now.getTime(),
      });
      return {
        challenge: await projectChallenge(completed.record, sessionId, now),
        deduplicated: completed.deduplicated,
      };
    } catch (error) {
      if (error instanceof DatabaseConflictError) mapDatabaseConflict(error);
      throw error;
    }
  }

  if (currentDaily(record, now)) {
    throw new ChallengeServiceError(
      409,
      "DAILY_ATTEMPT_REQUIRED",
      "Complete today's one authoritative Daily attempt, then bind that saved result.",
    );
  }
  const expectedPuzzleId = PUBLIC_CHALLENGE_PUZZLE_ID;
  const storedPuzzleId = `challenge:${record.challenge.id}:${record.challenge.flag_code}`;
  const resetDailyPuzzleId =
    record.challenge.challenge_kind === "source" &&
    record.challenge.source_mode === "daily" &&
    record.creatorResult
    ? record.creatorResult.puzzle_id
    : null;
  if (
    (input.puzzleId !== expectedPuzzleId && input.puzzleId !== resetDailyPuzzleId) ||
    input.flagModelVersion !== record.challenge.flag_model_version ||
    input.canonicalAssetHash !== record.challenge.canonical_asset_hash
  ) {
    throw new ChallengeServiceError(409, "CHALLENGE_CONTENT_MISMATCH", "The submitted drawing does not match this frozen Challenge.");
  }
  const resolved = requireFrozenFlag(record);
  let scored;
  try {
    scored = scoreDrawing(resolved.flag, input.drawingDataUrl);
  } catch (error) {
    if (error instanceof InvalidDrawingError) {
      throw new ChallengeServiceError(422, "INVALID_DRAWING", error.message);
    }
    throw error;
  }
  let completed;
  try {
    completed = await database.completeDrawChallengeWithNewResult({
      tokenHash,
      sessionId,
      submissionRequestId: input.submissionRequestId,
      rateWindowStartsAt: now.getTime() - SUBMISSION_WINDOW_MS,
      maxResults: MAX_RESULTS_PER_WINDOW,
      result: {
        session_id: sessionId,
        puzzle_id: storedPuzzleId,
        date_key: null,
        mode: "challenge",
        pack_key: null,
        pack_position: null,
        flag_code: record.challenge.flag_code,
        score: scored.score,
        grade_label: gradeForScore(scored.score),
        grade_config_version: record.challenge.grade_config_version,
        algorithm_version: record.challenge.algorithm_version,
        flag_model_version: record.challenge.flag_model_version,
        canonical_asset_hash: record.challenge.canonical_asset_hash,
        pack_content_version: null,
        score_breakdown: scored.breakdown,
        drawing_timeline: input.drawingTimeline,
        drawing_png_base64: scored.png.toString("base64"),
        created_at: now.getTime(),
      },
      now: now.getTime(),
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError) mapDatabaseConflict(error);
    throw error;
  }
  record = completed.record;
  await ensureChallengeGrowth(record, completed.result, now);
  return {
    challenge: await projectChallenge(record, sessionId, now),
    deduplicated: completed.deduplicated,
  };
  } finally {
    releaseOperation();
  }
}
