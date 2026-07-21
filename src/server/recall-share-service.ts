import { createHmac, timingSafeEqual } from "node:crypto";

import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { resolveFlagModel } from "@/lib/flag-model";
import { findPack } from "@/lib/packs";
import {
  RECALL_PRACTICE_MAX_POINTS,
  RECALL_RULES_VERSION,
  recallMemoryStrength,
  recallRank,
  recallRoundRules,
  scoreRecallRound,
} from "@/lib/recall-mode";
import {
  getDatabase,
  type RecallRoundRow,
  type RecallRunRow,
} from "@/server/db";
import type {
  CreateRecallShareResponse,
  PublicRecallShareResponse,
  RecallShareRound,
  RecallShareSummary,
} from "@/types/api";

const RECALL_SHARE_TOKEN_KIND = "recall" as const;
const RECALL_SHARE_TOKEN_VERSION = 2;
const RECALL_SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const DEVELOPMENT_SHARE_SECRET = "vexle-local-share-secret-change-before-production";
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

interface RecallShareTokenPayload {
  k: typeof RECALL_SHARE_TOKEN_KIND;
  v: typeof RECALL_SHARE_TOKEN_VERSION;
  r: string;
  e: number;
}

interface ValidatedRecallShare {
  run: RecallRunRow;
  rounds: Array<{
    row: RecallRoundRow;
    country: string;
    flagCode: string;
    flagModelVersion: NonNullable<RecallShareRound["flagModelVersion"]>;
    canonicalAssetHash: NonNullable<RecallShareRound["canonicalAssetHash"]>;
  }>;
  packTitle: string | null;
}

export class RecallShareServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function shareSecret() {
  const configured = process.env.VEXLE_SHARE_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SHARE_SECRET;
  }
  throw new RecallShareServiceError(
    503,
    "SHARING_NOT_CONFIGURED",
    "Recall sharing is not configured on this server.",
  );
}

function encodePayload(payload: RecallShareTokenPayload) {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function sign(encodedPayload: string) {
  return createHmac("sha256", shareSecret()).update(encodedPayload).digest("base64url");
}

function invalidPublicShare(): never {
  throw new RecallShareServiceError(
    404,
    "RECALL_SHARE_NOT_FOUND",
    "This Recall result link is invalid, expired, or no longer available.",
  );
}

function unavailableRun(
  readingPublicLink: boolean,
  code = "RECALL_SHARE_UNAVAILABLE",
  message = "This Recall run is not available to share.",
): never {
  if (readingPublicLink) invalidPublicShare();
  throw new RecallShareServiceError(409, code, message);
}

function createRecallShareToken(runId: string, now: Date) {
  const expiresAtSeconds = Math.floor((now.getTime() + RECALL_SHARE_TTL_MS) / 1_000);
  const payload: RecallShareTokenPayload = {
    k: RECALL_SHARE_TOKEN_KIND,
    v: RECALL_SHARE_TOKEN_VERSION,
    r: runId,
    e: expiresAtSeconds,
  };
  const encodedPayload = encodePayload(payload);
  return {
    token: `${encodedPayload}.${sign(encodedPayload)}`,
    expiresAt: new Date(expiresAtSeconds * 1_000),
  };
}

function readRecallShareToken(token: string, now: Date): RecallShareTokenPayload {
  const [encodedPayload, providedSignature, extra] = token.split(".");
  if (!encodedPayload || !providedSignature || extra) invalidPublicShare();

  const expectedSignature = sign(encodedPayload);
  const expectedBuffer = Buffer.from(expectedSignature);
  const providedBuffer = Buffer.from(providedSignature);
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    invalidPublicShare();
  }

  let payload: Partial<RecallShareTokenPayload>;
  try {
    payload = JSON.parse(
      Buffer.from(encodedPayload, "base64url").toString("utf8"),
    ) as Partial<RecallShareTokenPayload>;
  } catch {
    invalidPublicShare();
  }

  if (
    payload.k !== RECALL_SHARE_TOKEN_KIND ||
    payload.v !== RECALL_SHARE_TOKEN_VERSION ||
    typeof payload.r !== "string" ||
    !UUID_PATTERN.test(payload.r) ||
    !Number.isSafeInteger(payload.e) ||
    (payload.e ?? 0) * 1_000 <= now.getTime()
  ) {
    invalidPublicShare();
  }
  return payload as RecallShareTokenPayload;
}

function isFiniteInteger(value: number | null): value is number {
  return value !== null && Number.isSafeInteger(value);
}

function isDateKey(value: string | null) {
  if (!value || !DATE_KEY_PATTERN.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
}

function dailyResetAt(dateKey: string | null) {
  return isDateKey(dateKey)
    ? Date.parse(`${dateKey}T00:00:00.000Z`) + 24 * 60 * 60 * 1_000
    : 0;
}

function validateRunMetadata(run: RecallRunRow, readingPublicLink: boolean) {
  if (run.status !== "completed" || run.completed_at === null) {
    unavailableRun(
      readingPublicLink,
      "RECALL_RUN_INCOMPLETE",
      "Finish all three Recall rounds before sharing this result.",
    );
  }
  if (
    run.rules_version !== RECALL_RULES_VERSION ||
    run.current_round !== 3 ||
    !isFiniteInteger(run.total_points) ||
    !isFiniteInteger(run.streak) ||
    run.streak < 0 ||
    !Number.isFinite(run.created_at) ||
    !Number.isFinite(run.completed_at) ||
    run.completed_at < run.created_at
  ) {
    unavailableRun(readingPublicLink);
  }

  if (run.mode === "daily") {
    if (
      !isDateKey(run.date_key) ||
      run.pack_key !== null ||
      run.pack_content_version !== null
    ) {
      unavailableRun(readingPublicLink);
    }
    return null;
  }
  if (run.mode === "archive") {
    if (
      !isDateKey(run.date_key) ||
      run.pack_key !== null ||
      run.pack_content_version !== null
    ) {
      unavailableRun(readingPublicLink);
    }
    return null;
  }
  if (run.date_key !== null) unavailableRun(readingPublicLink);
  if (run.mode === "practice") {
    if (run.pack_key !== null || run.pack_content_version !== null) {
      unavailableRun(readingPublicLink);
    }
    return null;
  }
  if (run.mode !== "pack" || !run.pack_key) unavailableRun(readingPublicLink);
  const pack = findPack(run.pack_key);
  if (!pack || run.pack_content_version !== pack.contentVersion) {
    unavailableRun(
      readingPublicLink,
      "PACK_CONTENT_EXPIRED",
      "This Pack changed after the Recall run was completed. Start a new Pack run.",
    );
  }
  return pack.title;
}

function validateCompletedRound(
  row: RecallRoundRow,
  expectedIndex: number,
  readingPublicLink: boolean,
) {
  const rule = recallRoundRules[expectedIndex - 1];
  if (
    !rule ||
    row.round_index !== expectedIndex ||
    row.difficulty !== rule.difficulty ||
    row.flash_ms !== rule.flashMs ||
    row.multiplier !== rule.multiplier ||
    row.selected_template_id === null ||
    !row.template_choices.includes(row.selected_template_id) ||
    row.colors_by_region === null ||
    Array.isArray(row.colors_by_region) ||
    row.submitted_at === null ||
    row.flash_started_at === null ||
    row.flash_starts_at === null ||
    row.flash_ends_at === null ||
    !isFiniteInteger(row.accuracy) ||
    !isFiniteInteger(row.memory_strength) ||
    !isFiniteInteger(row.base_points) ||
    !isFiniteInteger(row.final_points) ||
    !isFiniteInteger(row.response_ms) ||
    typeof row.shape_correct !== "boolean" ||
    !row.flag_model_version ||
    !row.canonical_asset_hash ||
    row.flash_started_at > row.flash_starts_at ||
    row.flash_starts_at > row.flash_ends_at ||
    row.submitted_at < row.flash_ends_at ||
    row.submitted_at - row.flash_ends_at !== row.response_ms ||
    row.response_ms < 0 ||
    row.accuracy < 0 ||
    row.accuracy > 100
  ) {
    unavailableRun(readingPublicLink);
  }

  if (!flagCodeMayEnterPublicSurface(row.flag_code, "sharing")) {
    if (readingPublicLink) invalidPublicShare();
    throw new RecallShareServiceError(
      404,
      "RECALL_RUN_NOT_FOUND",
      "That Recall run is not available to share.",
    );
  }
  const model = resolveFlagModel(
    row.flag_code,
    row.flag_model_version,
    row.canonical_asset_hash,
  );
  if (!model) unavailableRun(readingPublicLink);

  let recomputed;
  try {
    recomputed = scoreRecallRound(
      {
        ...rule,
        flag: model.flag,
        templateChoices: row.template_choices,
      },
      row.selected_template_id,
      row.colors_by_region,
      row.response_ms,
    );
  } catch {
    unavailableRun(readingPublicLink);
  }
  if (
    recallMemoryStrength(row.response_ms) !== row.memory_strength ||
    recomputed.accuracy !== row.accuracy ||
    recomputed.memoryStrength !== row.memory_strength ||
    recomputed.basePoints !== row.base_points ||
    recomputed.points !== row.final_points ||
    recomputed.evaluation.shapeCorrect !== row.shape_correct
  ) {
    unavailableRun(readingPublicLink);
  }

  return {
    row,
    country: model.flag.country,
    flagCode: model.flag.code,
    flagModelVersion: model.provenance.flagModelVersion,
    canonicalAssetHash: model.provenance.canonicalAssetHash,
  };
}

async function validateRecallShare(
  run: RecallRunRow,
  readingPublicLink: boolean,
): Promise<ValidatedRecallShare> {
  const packTitle = validateRunMetadata(run, readingPublicLink);
  const storedRounds = await getDatabase().listRecallRounds(run.id);
  if (storedRounds.length !== 3) unavailableRun(readingPublicLink);
  const rounds = storedRounds.map((round, index) =>
    validateCompletedRound(round, index + 1, readingPublicLink),
  );
  if (rounds.some((round) => round.row.submitted_at! > run.completed_at!)) {
    unavailableRun(readingPublicLink);
  }
  const totalPoints = Math.min(
    RECALL_PRACTICE_MAX_POINTS,
    rounds.reduce((total, round) => total + round.row.final_points!, 0),
  );
  if (run.total_points !== totalPoints || run.rank !== recallRank(totalPoints)) {
    unavailableRun(readingPublicLink);
  }
  return { run, rounds, packTitle };
}

function shareSummary(
  validated: ValidatedRecallShare,
  expiresAt: Date,
  now: Date,
): RecallShareSummary {
  const { run } = validated;
  const spoilerHidden = run.mode === "daily" && now.getTime() < dailyResetAt(run.date_key);
  const rounds: RecallShareRound[] = validated.rounds.map((round) => ({
    round: round.row.round_index,
    difficulty: spoilerHidden ? null : round.row.difficulty,
    accuracy: spoilerHidden ? null : round.row.accuracy!,
    multiplier: round.row.multiplier,
    points: round.row.final_points!,
    country: spoilerHidden ? null : round.country,
    flagCode: spoilerHidden ? null : round.flagCode,
    flagModelVersion: spoilerHidden ? null : round.flagModelVersion,
    canonicalAssetHash: spoilerHidden ? null : round.canonicalAssetHash,
  }));
  return {
    mode: run.mode,
    packKey: run.pack_key,
    packTitle: validated.packTitle,
    dateKey: run.date_key,
    spoilerHidden,
    totalPoints: run.total_points,
    maxPoints: RECALL_PRACTICE_MAX_POINTS,
    rank: run.rank!,
    streak: run.streak,
    rounds,
    expiresAt: expiresAt.toISOString(),
  };
}

function shareCopy(summary: RecallShareSummary) {
  const title = summary.mode === "daily"
    ? "My Vexle Daily Recall"
    : summary.mode === "archive"
      ? "My Vexle Archive Recall"
    : summary.mode === "pack"
      ? `My ${summary.packTitle ?? "Vexle Pack"} Recall result`
      : "My Vexle Recall result";
  const identity = summary.mode === "daily"
    ? `Vexle Daily Recall · ${summary.dateKey}`
    : summary.mode === "archive"
      ? `Vexle Archive Recall · ${summary.dateKey}`
    : summary.mode === "pack"
      ? `Vexle Pack Recall · ${summary.packTitle ?? "Collection"}`
      : "Vexle Recall · Practice";
  const streak = summary.mode === "daily" ? ` · ${summary.streak}-day streak` : "";
  const spoiler = summary.spoilerHidden ? "\nNo spoilers until the daily reset." : "";
  return {
    title,
    text: `${identity}\n${summary.totalPoints}/${summary.maxPoints} · ${summary.rank}${streak}${spoiler}\nCan you remember all three?`,
  };
}

export async function createRecallShare(
  sessionId: string,
  runId: string,
  publicOrigin: string,
  now = new Date(),
): Promise<CreateRecallShareResponse> {
  if (!UUID_PATTERN.test(runId)) {
    throw new RecallShareServiceError(
      404,
      "RECALL_RUN_NOT_FOUND",
      "That Recall run is not available to share.",
    );
  }
  const database = getDatabase();
  const canonicalSessionId = await database.resolveSessionId(sessionId);
  const run = await database.findRecallRun(canonicalSessionId, runId);
  if (!run) {
    throw new RecallShareServiceError(
      404,
      "RECALL_RUN_NOT_FOUND",
      "That Recall run is not available to share.",
    );
  }
  const validated = await validateRecallShare(run, false);
  const { token, expiresAt } = createRecallShareToken(run.id, now);
  const card = shareSummary(validated, expiresAt, now);
  const copy = shareCopy(card);
  return {
    share: {
      ...copy,
      url: new URL(`/share/recall/${token}`, publicOrigin).toString(),
      expiresAt: expiresAt.toISOString(),
      card,
    },
  };
}

export async function getPublicRecallShare(
  token: string,
  now = new Date(),
): Promise<PublicRecallShareResponse> {
  const payload = readRecallShareToken(token, now);
  const run = await getDatabase().findRecallRunById(payload.r);
  if (!run) invalidPublicShare();
  const validated = await validateRecallShare(run, true);
  return {
    share: shareSummary(validated, new Date(payload.e * 1_000), now),
  };
}
