import {
  createHash,
  createHmac,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { PNG } from "pngjs";

import {
  normalizePartyDisplayName,
  normalizePartyShortCode,
  orderPartyStandings,
  PARTY_COMPLETED_TTL_MS,
  PARTY_DRAW_RULES_VERSION,
  PARTY_INVITE_TOKEN_PATTERN,
  PARTY_LOBBY_TTL_MS,
  PARTY_MAX_PLAYERS,
  PARTY_MAX_ROUNDS,
  PARTY_RECALL_RULES_VERSION,
  PARTY_ROUND_DURATION_MS,
  partyConnectionState,
  partyDisplayNameKey,
  partyRoundTimeline,
  partyRulesVersionForMode,
  partyMaxPlayersForMode,
  partyMaxRoundsForMode,
  normalizePartyMode,
  normalizePartyRecallDifficulty,
  PartyDisplayNameError,
} from "@/lib/party-draw";
import {
  partyClassicsPoolSnapshot,
  partyGrowthPackPoolSnapshot,
  partyLiveEventPoolSnapshot,
  partyPoolFlagForRound,
  partyPoolPublicSummary,
  partyWorldPoolSnapshot,
  parsePartyPoolId,
  permanentPartyPoolPackKeys,
  validatePartyPoolSnapshot,
  type PartyPoolSnapshot,
} from "@/lib/party-pools";
import {
  orderPartySpyStandings,
  PARTY_SPY_MAX_ROUNDS,
  PARTY_SPY_PLAYER_COUNT,
  PARTY_SPY_REGION_LABELS,
  PARTY_SPY_REGIONS,
  PARTY_SPY_RULES_VERSION,
  partySpyAssignments,
  partySpyCurrentTurn,
  partySpyHint,
  partySpyPhase,
  partySpyTimeline,
} from "@/lib/party-spy";
import { eventPhaseAt, liveEventManifest } from "@/lib/events";
import { findPack, packCatalog } from "@/lib/packs";
import {
  parseDrawingTimeline,
  DrawingTimelineValidationError,
  type DrawingTimeline,
} from "@/lib/drawing-timeline";
import {
  currentFlagModelProvenance,
  resolveFlagModel,
  type FlagModelVersion,
} from "@/lib/flag-model";
import {
  DatabaseConflictError,
  DatabaseValidationError,
  getDatabase,
} from "@/server/db";
import { getGrowthAwardForSource, processGrowthPlay } from "@/server/growth-service";
import type {
  PartyEventRow,
  PartyLobbyRow,
  PartyMutationRecord,
  PartyPlayerRow,
  PartyRecapMutationRecord,
  PartyRecapRecord,
  PartyRoundRow,
  PartyStateRecord,
  PartySpyRegionRow,
} from "@/server/party-records";
import {
  InvalidDrawingError,
  SCORE_ALGORITHM_VERSION,
  scoreDrawing,
} from "@/server/scoring";
import type {
  CreatePartyLobbyResponse,
  JoinPartyLobbyResponse,
  PartyEventView,
  PartyLobbyStateResponse,
  PartyMutationAction,
  PartyMode,
  PartyPlayerView,
  PartyPoolSummary,
  PartyPoolVersion,
  PartyPrivateRecapResponse,
  PartyPublicRecapResponse,
  PartyRecapBaseResponse,
  PartyRecapRoundView,
  PartyRecapStandingView,
  PartyRecallDifficulty,
  PartyRoundView,
  PublicPartyInviteResponse,
} from "@/types/api";

const DEVELOPMENT_SECRET = "vexle-local-party-secret-change-before-production";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const PARTY_JOIN_WINDOW_MS = 10 * 60_000;
const PARTY_JOIN_MAX_ATTEMPTS = 20;
const PARTY_CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const PARTY_RECAP_TTL_MS = 30 * 24 * 60 * 60_000;
export const PARTY_RECAP_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

function storedPartyPool(lobby: PartyLobbyRow): PartyPoolSnapshot {
  return validatePartyPoolSnapshot({
    rulesVersion: lobby.pool_rules_version,
    id:
      lobby.pool_type === "classics"
        ? "classics"
        : lobby.pool_type === "world"
          ? "world"
          : lobby.pool_type === "growth-pack"
            ? `pack:${lobby.pool_key}`
            : `event:${lobby.pool_event_key}`,
    type: lobby.pool_type,
    title: lobby.pool_title,
    contentVersion: lobby.pool_version,
    packKey: lobby.pool_key,
    eventKey: lobby.pool_event_key,
    flagCodes: lobby.pool_flag_codes,
    digest: lobby.pool_digest,
  });
}

function partyPoolLobbyFields(pool: PartyPoolSnapshot) {
  validatePartyPoolSnapshot(pool);
  return {
    pool_rules_version: pool.rulesVersion,
    pool_type: pool.type,
    pool_version: pool.contentVersion,
    pool_key: pool.packKey,
    pool_event_key: pool.eventKey,
    pool_title: pool.title,
    pool_flag_codes: [...pool.flagCodes],
    pool_digest: pool.digest,
  } satisfies Pick<
    PartyLobbyRow,
    | "pool_rules_version"
    | "pool_type"
    | "pool_version"
    | "pool_key"
    | "pool_event_key"
    | "pool_title"
    | "pool_flag_codes"
    | "pool_digest"
  >;
}

async function eligiblePartyPoolSnapshots(sessionId: string, now: Date) {
  const pools: PartyPoolSnapshot[] = [
    partyClassicsPoolSnapshot(),
    partyWorldPoolSnapshot(),
  ];
  const grants = await getDatabase().listAccessGrants(sessionId);
  const permanentlyOwned = permanentPartyPoolPackKeys(grants);
  for (const pack of packCatalog) {
    if (pack.accessType === "growth" && permanentlyOwned.has(pack.key)) {
      pools.push(partyGrowthPackPoolSnapshot(pack));
    }
  }
  for (const event of liveEventManifest) {
    if (eventPhaseAt(event, now) !== "live") continue;
    const pack = findPack(event.packKey);
    if (!pack || pack.contentVersion !== event.packContentVersion) continue;
    pools.push(partyLiveEventPoolSnapshot(event, pack));
  }
  return pools;
}

async function resolveEligiblePartyPool(
  sessionId: string,
  poolId: unknown,
  now: Date,
) {
  let normalizedId: string;
  try {
    const parsed = parsePartyPoolId(poolId);
    normalizedId =
      parsed.type === "classics" || parsed.type === "world"
        ? parsed.type
        : parsed.type === "growth-pack"
          ? `pack:${parsed.key}`
          : `event:${parsed.key}`;
  } catch (error) {
    throw new PartyServiceError(
      400,
      "PARTY_POOL_INVALID",
      error instanceof Error ? error.message : "The Party flag pool is invalid.",
    );
  }
  const pool = (await eligiblePartyPoolSnapshots(sessionId, now)).find(
    (candidate) => candidate.id === normalizedId,
  );
  if (!pool) {
    throw new PartyServiceError(
      409,
      "PARTY_POOL_UNAVAILABLE",
      "That Party flag pool is not currently available to the Host.",
    );
  }
  return pool;
}

export class PartyServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function partySecret() {
  const configured = process.env.VEXLE_PARTY_SECRET?.trim();
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SECRET;
  }
  throw new PartyServiceError(
    503,
    "PARTY_NOT_CONFIGURED",
    "Party rooms are not configured on this server.",
  );
}

function hmac(domain: string, value: string) {
  return createHmac("sha256", partySecret()).update(`${domain}:${value}`).digest();
}

function deterministicUuid(domain: string, value: string) {
  const bytes = Buffer.from(hmac(domain, value).subarray(0, 16));
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function digest(domain: string, value: string) {
  return `sha256:${createHash("sha256").update(`${domain}:${value}`).digest("hex")}`;
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  return leftBuffer.length === rightBuffer.length && timingSafeEqual(leftBuffer, rightBuffer);
}

function requireRequestId(requestId: string) {
  if (!UUID_PATTERN.test(requestId)) {
    throw new PartyServiceError(
      400,
      "PARTY_REQUEST_INVALID",
      "A valid request ID is required.",
    );
  }
  return requestId;
}

function partyInviteToken(lobbyId: string, createRequestId: string) {
  return hmac("party-invite-token-v1", `${lobbyId}:${createRequestId}`).toString(
    "base64url",
  );
}

function partyRoomCode(lobbyId: string, createRequestId: string) {
  let value = hmac("party-room-code-v1", `${lobbyId}:${createRequestId}`).readBigUInt64BE(0);
  let code = "";
  const radix = BigInt(PARTY_CODE_ALPHABET.length);
  for (let index = 0; index < 8; index += 1) {
    code = PARTY_CODE_ALPHABET[Number(value % radix)]! + code;
    value /= radix;
  }
  return code;
}

export function partyInviteTokenHash(token: string) {
  if (!PARTY_INVITE_TOKEN_PATTERN.test(token)) {
    throw new PartyServiceError(
      404,
      "PARTY_INVITE_NOT_FOUND",
      "This Party invite is unavailable.",
    );
  }
  return digest("party-invite-token-hash-v1", token);
}

export function partyRoomCodeHash(input: string) {
  let code: string;
  try {
    code = normalizePartyShortCode(input);
  } catch {
    throw new PartyServiceError(
      404,
      "PARTY_UNAVAILABLE",
      "This Party room is unavailable.",
    );
  }
  return digest("party-room-code-hash-v1", code);
}

function partyRecapToken(lobbyId: string, publishRequestId: string) {
  return hmac(
    "party-recap-public-token-v1",
    `${lobbyId}:${publishRequestId}`,
  ).toString("base64url");
}

export function partyRecapTokenHash(token: string) {
  if (!PARTY_RECAP_TOKEN_PATTERN.test(token)) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  return digest("party-recap-public-token-hash-v1", token);
}

function reconstructedRecapUrl(origin: string, record: PartyRecapRecord) {
  const publication = record.publication;
  if (!publication || publication.status !== "published") return null;
  const token = partyRecapToken(record.lobby.id, publication.publish_request_id);
  if (partyRecapTokenHash(token) !== publication.token_hash) {
    throw new PartyServiceError(
      409,
      "PARTY_RECAP_UNAVAILABLE",
      "This Party recap publication is unavailable.",
    );
  }
  return `${origin}/party/recap/${token}`;
}

function reconstructedCapability(origin: string, lobby: PartyLobbyRow) {
  const token = partyInviteToken(lobby.id, lobby.create_request_id);
  const roomCode = partyRoomCode(lobby.id, lobby.create_request_id);
  if (
    partyInviteTokenHash(token) !== lobby.invite_token_hash ||
    partyRoomCodeHash(roomCode) !== lobby.room_code_hash
  ) {
    throw new PartyServiceError(
      503,
      "PARTY_SECRET_CHANGED",
      "This Party room cannot be restored with the current server key.",
    );
  }
  return {
    roomCode,
    inviteUrl: `${origin}/party/${token}`,
  };
}

function roundNonceRoot(lobbyId: string, roundId: string, roundIndex: number) {
  return hmac("party-round-nonce-root-v1", `${lobbyId}:${roundId}:${roundIndex}`).toString(
    "base64url",
  );
}

function roundNonceRootHash(lobbyId: string, roundId: string, roundIndex: number) {
  return digest("party-round-nonce-root-hash-v1", roundNonceRoot(lobbyId, roundId, roundIndex));
}

function playerSubmissionNonce(round: PartyRoundRow, playerId: string) {
  const root = roundNonceRoot(round.lobby_id, round.id, round.round_index);
  if (
    !safeEqual(
      round.submission_nonce_hash,
      digest("party-round-nonce-root-hash-v1", root),
    )
  ) {
    throw new PartyServiceError(
      503,
      "PARTY_SECRET_CHANGED",
      "This Party round cannot be restored with the current server key.",
    );
  }
  return hmac("party-player-submission-v1", `${root}:${playerId}`).toString("base64url");
}

function makeRound(
  lobby: PartyLobbyRow,
  players: readonly PartyPlayerRow[],
  roundIndex: number,
  now: Date,
): { round: PartyRoundRow; spyRegions: PartySpyRegionRow[] } {
  const roundId = randomUUID();
  const flag = partyPoolFlagForRound(
    `${lobby.id}:${lobby.create_request_id}`,
    roundIndex,
    storedPartyPool(lobby),
  );
  const provenance = currentFlagModelProvenance(flag);
  const spyTimeline = lobby.mode === "spy" ? partySpyTimeline(now.getTime()) : null;
  const standardTimeline = lobby.mode === "spy"
    ? null
    : partyRoundTimeline(lobby.mode, lobby.recall_difficulty, now.getTime());
  const spyAssignment = lobby.mode === "spy"
    ? partySpyAssignments(
        hmac(
          "party-spy-assignment-seed-v1",
          `${lobby.id}:${lobby.create_request_id}`,
        ).toString("base64url"),
        players
          .filter((player) => player.status === "active")
          .sort((left, right) => left.join_order - right.join_order)
          .map((player) => player.id),
        roundIndex,
      )
    : null;
  const round: PartyRoundRow = {
    id: roundId,
    lobby_id: lobby.id,
    round_index: roundIndex,
    flag_code: flag.code,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    submission_nonce_hash: roundNonceRootHash(lobby.id, roundId, roundIndex),
    status: "active",
    starts_at: spyTimeline ? spyTimeline.turns[0]!.startsAt : standardTimeline!.startsAt,
    locks_at: spyTimeline ? spyTimeline.votingEndsAt : standardTimeline!.locksAt,
    flash_starts_at: standardTimeline?.flashStartsAt ?? null,
    flash_ends_at: standardTimeline?.flashEndsAt ?? null,
    spy_player_id: spyAssignment?.spyPlayerId ?? null,
    spy_prepare_ends_at: spyTimeline?.prepareEndsAt ?? null,
    spy_briefing_starts_at: spyTimeline?.briefingStartsAt ?? null,
    spy_briefing_ends_at: spyTimeline?.briefingEndsAt ?? null,
    spy_voting_starts_at: spyTimeline?.votingStartsAt ?? null,
    spy_voting_ends_at: spyTimeline?.votingEndsAt ?? null,
    spy_caught: null,
    spy_operative_votes: null,
    locked_at: null,
    highest_score: null,
    created_at: now.getTime(),
  };
  const spyRegions = spyAssignment && spyTimeline
    ? spyAssignment.assignments.map<PartySpyRegionRow>((assignment) => ({
        round_id: roundId,
        player_id: assignment.playerId,
        turn_index: assignment.turnIndex,
        region_index: assignment.regionIndex,
        starts_at: spyTimeline.turns[assignment.turnIndex]!.startsAt,
        locks_at: spyTimeline.turns[assignment.turnIndex]!.locksAt,
        request_id: null,
        drawing_png_base64: null,
        drawing_timeline: null,
        submitted_at: null,
        timed_out_at: null,
      }))
    : [];
  return { round, spyRegions };
}

function requirePartyLobbyRevision(lobby: PartyLobbyRow) {
  let poolIsValid = true;
  try {
    storedPartyPool(lobby);
  } catch {
    poolIsValid = false;
  }
  if (
    !(
      (lobby.rules_version === PARTY_DRAW_RULES_VERSION &&
        lobby.mode === "draw" &&
        lobby.recall_difficulty === null &&
        lobby.max_players === PARTY_MAX_PLAYERS &&
        lobby.max_rounds === PARTY_MAX_ROUNDS) ||
      (lobby.rules_version === PARTY_RECALL_RULES_VERSION &&
        lobby.mode === "recall" &&
        ["easy", "medium", "hard"].includes(lobby.recall_difficulty ?? "") &&
        lobby.max_players === PARTY_MAX_PLAYERS &&
        lobby.max_rounds === PARTY_MAX_ROUNDS) ||
      (lobby.rules_version === PARTY_SPY_RULES_VERSION &&
        lobby.mode === "spy" &&
        lobby.recall_difficulty === null &&
        lobby.max_players === PARTY_SPY_PLAYER_COUNT &&
        lobby.max_rounds === PARTY_SPY_MAX_ROUNDS)
    ) ||
    !poolIsValid
  ) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party room uses a rules revision that is no longer available.",
    );
  }
}

function resolveStoredPartyRound(lobby: PartyLobbyRow, round: PartyRoundRow) {
  requirePartyLobbyRevision(lobby);
  const pool = storedPartyPool(lobby);
  if (!pool.flagCodes.includes(round.flag_code)) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party round does not belong to the stored flag pool.",
    );
  }
  const resolved = resolveFlagModel(
    round.flag_code,
    round.flag_model_version as FlagModelVersion,
    round.canonical_asset_hash,
  );
  if (!resolved || round.algorithm_version !== SCORE_ALGORITHM_VERSION) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party round uses content that is no longer executable.",
    );
  }
  return resolved;
}

function requireStoredRevision(record: PartyStateRecord, resolveRound = true) {
  requirePartyLobbyRevision(record.lobby);
  if (!record.round || !resolveRound) return null;
  return resolveStoredPartyRound(record.lobby, record.round);
}

function mapDatabaseError(error: unknown): never {
  if (error instanceof DatabaseValidationError) {
    throw new PartyServiceError(400, "PARTY_REQUEST_INVALID", "The Party request is invalid.");
  }
  if (!(error instanceof DatabaseConflictError)) throw error;
  if (/PARTY_FORBIDDEN|PARTY_HOST_REQUIRED/.test(error.message)) {
    throw new PartyServiceError(
      403,
      "PARTY_FORBIDDEN",
      "You do not have permission to perform that Party action.",
    );
  }
  if (/PARTY_NOT_FOUND/.test(error.message)) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  }
  if (/PARTY_POOL_UNAVAILABLE/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_POOL_UNAVAILABLE",
      "That Party flag pool is not currently available to the Host.",
    );
  }
  if (/PARTY_UNAVAILABLE/.test(error.message)) {
    throw new PartyServiceError(404, "PARTY_UNAVAILABLE", "This Party room is unavailable.");
  }
  if (/PARTY_RECAP_CONSENT_REQUIRED/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_RECAP_CONSENT_REQUIRED",
      "Every participant must agree before the Host can publish this recap.",
    );
  }
  if (/PARTY_RECAP_EXPIRY_INVALID|PARTY_RECAP_UNAVAILABLE/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_RECAP_UNAVAILABLE",
      "This Party recap is unavailable.",
    );
  }
  if (/PARTY_CLOSED/.test(error.message)) {
    throw new PartyServiceError(410, "PARTY_CLOSED", "This Party room is closed.");
  }
  if (/PARTY_REQUEST_CONFLICT/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_REQUEST_CONFLICT",
      "That request ID is already attached to another Party action.",
    );
  }
  if (/PARTY_ALREADY_SUBMITTED/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_ALREADY_SUBMITTED",
      "This round already has your submitted drawing.",
    );
  }
  if (/PARTY_ALREADY_VOTED/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_ALREADY_VOTED",
      "Your vote for this Spy round is already locked.",
    );
  }
  if (/PARTY_VOTING_CLOSED/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_VOTING_CLOSED",
      "This Party Spy vote is no longer accepting ballots.",
    );
  }
  if (/PARTY_SELF_VOTE/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_SELF_VOTE",
      "Choose another player for your Spy vote.",
    );
  }
  if (/PARTY_SPY_CAPACITY/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_SPY_CAPACITY",
      "Spy needs exactly four seats. Ask extra players to leave before switching modes.",
    );
  }
  if (/PARTY_ROUND_LOCKED|PARTY_ROUND_NOT_READY/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_ROUND_LOCKED",
      "This Party round is no longer accepting that action.",
    );
  }
  if (/PARTY_HOST_MUST_CLOSE/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_HOST_MUST_CLOSE",
      "The Host must close the room instead of leaving it.",
    );
  }
  if (/PARTY_PLAYERS_NOT_READY|PARTY_PLAYER_COUNT_INVALID/.test(error.message)) {
    throw new PartyServiceError(
      409,
      "PARTY_NOT_READY",
      "Every required active player must be connected and acknowledge the artwork notice before starting.",
    );
  }
  throw new PartyServiceError(
    409,
    "PARTY_STATE_CHANGED",
    "The Party room changed. Refresh and try again.",
  );
}

function normalizedName(input: string) {
  try {
    return normalizePartyDisplayName(input);
  } catch (error) {
    if (error instanceof PartyDisplayNameError) {
      throw new PartyServiceError(400, "PARTY_NAME_INVALID", error.message);
    }
    throw error;
  }
}

function playerViews(record: PartyStateRecord, now: Date): PartyPlayerView[] {
  const latestRound = record.round;
  const latestSubmissions = latestRound
    ? record.submissions.filter((submission) => submission.round_id === latestRound.id)
    : [];
  const roundPlacement = new Map(
    latestSubmissions.map((submission) => [submission.player_id, submission.placement]),
  );
  const finalOrder = record.lobby.mode === "spy"
    ? orderPartySpyStandings(
        record.players.map((player) => ({
          playerId: player.id,
          joinOrder: player.join_order,
          points: player.points,
          spyEscapes: player.spy_escapes,
          correctSpyVotes: player.correct_spy_votes,
        })),
      )
    : orderPartyStandings(
        record.players.map((player) => ({
          playerId: player.id,
          joinOrder: player.join_order,
          points: player.points,
          health: player.health,
          lastRoundScore: player.last_round_score,
        })),
      );
  const finalPlacement = new Map(
    finalOrder.map((player, index) => [player.playerId, index + 1]),
  );
  return record.players.map((player) => ({
    id: player.id,
    displayName: player.display_name,
    role: player.role,
    status: player.status,
    ready: player.ready,
    connectionState:
      player.status === "left" || player.status === "deleted"
        ? "disconnected"
        : partyConnectionState(player.last_seen_at, now.getTime()),
    health: player.health,
    points: player.points,
    spyEscapes: player.spy_escapes,
    correctSpyVotes: player.correct_spy_votes,
    lastRoundScore: player.last_round_score,
    placement:
      record.lobby.status === "completed"
        ? finalPlacement.get(player.id) ?? null
        : record.lobby.status === "round-result"
          ? roundPlacement.get(player.id) ?? null
          : null,
    isViewer: player.id === record.viewer.id,
    joinedAt: new Date(player.joined_at).toISOString(),
  }));
}

function spyRoundView(
  record: PartyStateRecord,
  players: PartyPlayerView[],
  now: Date,
): PartyRoundView {
  const round = record.round;
  if (!round || record.lobby.mode !== "spy" || !round.spy_player_id) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy round is incomplete.",
    );
  }
  const timeline = partySpyTimeline(round.created_at);
  if (
    round.spy_prepare_ends_at !== timeline.prepareEndsAt ||
    round.spy_briefing_starts_at !== timeline.briefingStartsAt ||
    round.spy_briefing_ends_at !== timeline.briefingEndsAt ||
    round.spy_voting_starts_at !== timeline.votingStartsAt ||
    round.spy_voting_ends_at !== timeline.votingEndsAt ||
    round.starts_at !== timeline.turns[0]!.startsAt ||
    round.locks_at !== timeline.votingEndsAt
  ) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy timeline is no longer executable.",
    );
  }
  const regions = record.spyRegions
    .filter((region) => region.round_id === round.id)
    .sort((left, right) => left.turn_index - right.turn_index);
  const viewerRegion = regions.find((region) => region.player_id === record.viewer.id);
  if (
    regions.length !== PARTY_SPY_PLAYER_COUNT ||
    !viewerRegion ||
    new Set(regions.map((region) => region.player_id)).size !== PARTY_SPY_PLAYER_COUNT ||
    new Set(regions.map((region) => region.turn_index)).size !== PARTY_SPY_PLAYER_COUNT ||
    new Set(regions.map((region) => region.region_index)).size !== PARTY_SPY_PLAYER_COUNT
  ) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy assignment is incomplete.",
    );
  }
  const phase = partySpyPhase(timeline, now.getTime(), round.status);
  const currentTurn = partySpyCurrentTurn(timeline, now.getTime());
  const viewerRole = round.spy_player_id === record.viewer.id ? "spy" : "operative";
  const viewerCanDraw =
    phase === "drawing" &&
    currentTurn === viewerRegion.turn_index &&
    record.viewer.status === "active" &&
    viewerRegion.submitted_at === null &&
    viewerRegion.timed_out_at === null;
  const needsResolved =
    phase === "result" || (phase === "briefing" && record.viewer.status === "active");
  const resolved = needsResolved ? requireStoredRevision(record) : null;
  if (needsResolved && !resolved) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy flag is no longer executable.",
    );
  }
  const playerById = new Map(players.map((player) => [player.id, player]));
  const viewerVote = record.spyVotes.find(
    (vote) => vote.round_id === round.id && vote.voter_player_id === record.viewer.id,
  );
  const resultVotes = phase === "result"
    ? players.map((player) => {
        const vote = record.spyVotes.find(
          (candidate) =>
            candidate.round_id === round.id && candidate.voter_player_id === player.id,
        );
        return {
          voterPlayerId: player.id,
          voterDisplayName: player.displayName,
          targetPlayerId: vote?.target_player_id ?? null,
          targetDisplayName: vote
            ? playerById.get(vote.target_player_id)?.displayName ?? "Player"
            : null,
        };
      })
    : [];
  return {
    id: round.id,
    index: round.round_index,
    status: round.status,
    mode: "spy",
    puzzle: phase === "result" && resolved
      ? {
          country: resolved.flag.country,
          flagCode: resolved.flag.code,
          flagModelVersion: resolved.provenance.flagModelVersion,
          canonicalAssetHash: resolved.provenance.canonicalAssetHash,
          algorithmVersion: round.algorithm_version,
        }
      : null,
    startsAt: new Date(round.starts_at).toISOString(),
    locksAt: new Date(round.locks_at).toISOString(),
    flashStartsAt: null,
    flashEndsAt: null,
    flashTarget: null,
    lockedAt: round.locked_at === null ? null : new Date(round.locked_at).toISOString(),
    submissionNonce: viewerCanDraw ? playerSubmissionNonce(round, record.viewer.id) : null,
    viewerSubmitted: viewerRegion.submitted_at !== null,
    viewerDraft:
      viewerCanDraw && record.draft
        ? {
            drawingDataUrl: `data:image/png;base64,${record.draft.drawing_png_base64}`,
            drawingTimeline: structuredClone(record.draft.drawing_timeline),
            savedAt: new Date(record.draft.updated_at).toISOString(),
          }
        : null,
    highestScore: null,
    submissions: [],
    spy: {
      phase,
      prepareEndsAt: new Date(timeline.prepareEndsAt).toISOString(),
      briefingStartsAt: new Date(timeline.briefingStartsAt).toISOString(),
      briefingEndsAt: new Date(timeline.briefingEndsAt).toISOString(),
      votingStartsAt: new Date(timeline.votingStartsAt).toISOString(),
      votingEndsAt: new Date(timeline.votingEndsAt).toISOString(),
      currentTurn,
      viewerRole,
      viewerTurnIndex: viewerRegion.turn_index,
      viewerRegionIndex: viewerRegion.region_index,
      viewerCanDraw,
      viewerHint:
        phase === "briefing" && viewerRole === "spy" && resolved
          ? partySpyHint(resolved.flag)
          : null,
      viewerBriefingTarget:
        phase === "briefing" && viewerRole === "operative" && resolved
          ? {
              flagCode: resolved.flag.code,
              flagModelVersion: resolved.provenance.flagModelVersion,
              canonicalAssetHash: resolved.provenance.canonicalAssetHash,
            }
          : null,
      viewerVote:
        phase === "voting"
          ? {
              submitted: Boolean(viewerVote),
              targetPlayerId: viewerVote?.target_player_id ?? null,
            }
          : null,
      regions: regions.map((region) => ({
        playerId: region.player_id,
        displayName: playerById.get(region.player_id)?.displayName ?? "Player",
        turnIndex: region.turn_index,
        regionIndex: region.region_index,
        regionLabel: PARTY_SPY_REGION_LABELS[region.region_index]!,
        rect: PARTY_SPY_REGIONS[region.region_index]!,
        startsAt: new Date(region.starts_at).toISOString(),
        locksAt: new Date(region.locks_at).toISOString(),
        status:
          region.submitted_at !== null
            ? "submitted"
            : region.timed_out_at !== null
              ? "timed-out"
              : currentTurn === region.turn_index && phase === "drawing"
                ? "active"
                : "waiting",
        drawingDataUrl:
          region.submitted_at !== null && region.drawing_png_base64
            ? `data:image/png;base64,${region.drawing_png_base64}`
            : null,
      })),
      votes: resultVotes,
      spyPlayerId: phase === "result" ? round.spy_player_id : null,
      caught: phase === "result" ? round.spy_caught : null,
      operativeVotesForSpy: phase === "result" ? round.spy_operative_votes : null,
    },
  };
}

function roundView(
  record: PartyStateRecord,
  players: PartyPlayerView[],
  now: Date,
): PartyRoundView | null {
  const round = record.round;
  if (!round) return null;
  if (record.lobby.mode === "spy") return spyRoundView(record, players, now);
  const resolved = requireStoredRevision(record);
  if (!resolved) return null;
  const playerById = new Map(players.map((player) => [player.id, player]));
  const currentSubmissions = record.submissions.filter(
    (submission) => submission.round_id === round.id,
  );
  const viewerSubmission = currentSubmissions.find(
    (submission) =>
      submission.player_id === record.viewer.id && submission.submitted_at !== null,
  );
  const canSubmit =
    round.status === "active" &&
    record.lobby.status === "round-active" &&
    record.viewer.status === "active" &&
    record.viewer.health > 0 &&
    now.getTime() >= round.starts_at &&
    now.getTime() < round.locks_at &&
    !viewerSubmission;
  const canSeeRecallFlash =
    record.lobby.mode === "recall" &&
    round.status === "active" &&
    record.viewer.status === "active" &&
    record.viewer.health > 0 &&
    round.flash_starts_at !== null &&
    round.flash_ends_at !== null &&
    now.getTime() >= round.flash_starts_at &&
    now.getTime() < round.flash_ends_at;
  return {
    id: round.id,
    index: round.round_index,
    status: round.status,
    mode: record.lobby.mode,
    puzzle: {
      country: resolved.flag.country,
      flagCode: resolved.flag.code,
      flagModelVersion: resolved.provenance.flagModelVersion,
      canonicalAssetHash: resolved.provenance.canonicalAssetHash,
      algorithmVersion: round.algorithm_version,
    },
    startsAt: new Date(round.starts_at).toISOString(),
    locksAt: new Date(round.locks_at).toISOString(),
    flashStartsAt:
      round.flash_starts_at === null ? null : new Date(round.flash_starts_at).toISOString(),
    flashEndsAt:
      round.flash_ends_at === null ? null : new Date(round.flash_ends_at).toISOString(),
    flashTarget: canSeeRecallFlash
      ? {
          flagCode: resolved.flag.code,
          flagModelVersion: resolved.provenance.flagModelVersion,
          canonicalAssetHash: resolved.provenance.canonicalAssetHash,
        }
      : null,
    lockedAt: round.locked_at === null ? null : new Date(round.locked_at).toISOString(),
    submissionNonce: canSubmit ? playerSubmissionNonce(round, record.viewer.id) : null,
    viewerSubmitted: Boolean(viewerSubmission),
    viewerDraft:
      canSubmit && record.draft
        ? {
            drawingDataUrl: `data:image/png;base64,${record.draft.drawing_png_base64}`,
            drawingTimeline: structuredClone(record.draft.drawing_timeline),
            savedAt: new Date(record.draft.updated_at).toISOString(),
          }
        : null,
    highestScore: round.status === "result" ? round.highest_score : null,
    submissions:
      round.status === "result"
        ? currentSubmissions.map((submission) => ({
            playerId: submission.player_id,
            displayName: playerById.get(submission.player_id)?.displayName ?? "Player",
            submitted: submission.submitted_at !== null,
            score: submission.score,
            damage: submission.damage,
            placement: submission.placement,
            drawingDataUrl: submission.drawing_png_base64
              ? `data:image/png;base64,${submission.drawing_png_base64}`
              : null,
          }))
        : [],
    spy: null,
  };
}

function growthSourceKey(lobbyId: string, playerId: string) {
  return `party-match:${lobbyId}:${playerId}`;
}

async function lobbyStateView(
  record: PartyStateRecord,
  origin: string,
  now: Date,
): Promise<PartyLobbyStateResponse> {
  requireStoredRevision(record, false);
  const selectedPool = storedPartyPool(record.lobby);
  const players = playerViews(record, now);
  const growthAward =
    record.lobby.status === "completed" && record.viewer.session_id
      ? await getGrowthAwardForSource(
          record.viewer.session_id,
          growthSourceKey(record.lobby.id, record.viewer.id),
          now,
        )
      : null;
  return {
    serverNow: now.toISOString(),
    serverSequence: record.lobby.server_sequence,
    rulesVersion: record.lobby.rules_version,
    lobby: {
      id: record.lobby.id,
      status: record.lobby.status,
      mode: record.lobby.mode,
      recallDifficulty: record.lobby.recall_difficulty,
      poolVersion: record.lobby.pool_version as PartyPoolVersion,
      pool: partyPoolPublicSummary(selectedPool) as PartyPoolSummary,
      maxPlayers: record.lobby.max_players,
      maxRounds: record.lobby.max_rounds,
      currentRound: record.lobby.current_round,
      createdAt: new Date(record.lobby.created_at).toISOString(),
      expiresAt: new Date(record.lobby.expires_at).toISOString(),
      completedAt:
        record.lobby.completed_at === null
          ? null
          : new Date(record.lobby.completed_at).toISOString(),
    },
    viewer: {
      playerId: record.viewer.id,
      role: record.viewer.role,
      status: record.viewer.status,
      ready: record.viewer.ready,
      poolOptions:
        record.lobby.status === "lobby" &&
        record.viewer.role === "host" &&
        record.viewer.session_id
          ? (await eligiblePartyPoolSnapshots(record.viewer.session_id, now)).map(
              (pool) => partyPoolPublicSummary(pool) as PartyPoolSummary,
            )
          : [],
    },
    capability: reconstructedCapability(origin, record.lobby),
    players,
    round: roundView(record, players, now),
    growthAward,
  };
}

function partyRecapPlayers(record: PartyRecapRecord) {
  if (
    record.lobby.status !== "completed" ||
    record.lobby.completed_at === null ||
    record.players.length < 2 ||
    record.players.some((player) => player.status === "deleted")
  ) {
    throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  return [...record.players].sort(
    (left, right) => left.join_order - right.join_order || left.id.localeCompare(right.id),
  );
}

function partyRecapStandingOrder(record: PartyRecapRecord, players: PartyPlayerRow[]) {
  return record.lobby.mode === "spy"
    ? orderPartySpyStandings(
        players.map((player) => ({
          playerId: player.id,
          joinOrder: player.join_order,
          points: player.points,
          spyEscapes: player.spy_escapes,
          correctSpyVotes: player.correct_spy_votes,
        })),
      ).map((entry) => entry.playerId)
    : orderPartyStandings(
        players.map((player) => ({
          playerId: player.id,
          joinOrder: player.join_order,
          points: player.points,
          health: player.health,
          lastRoundScore: player.last_round_score,
        })),
      ).map((entry) => entry.playerId);
}

function projectPartyRecapBase(
  record: PartyRecapRecord,
  now: Date,
  includeViewer: boolean,
): PartyRecapBaseResponse {
  requirePartyLobbyRevision(record.lobby);
  if (record.lobby.expires_at <= now.getTime()) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  const players = partyRecapPlayers(record);
  const playerById = new Map(players.map((player) => [player.id, player]));
  const playerKey = (playerId: string) => {
    const player = playerById.get(playerId);
    if (!player) {
      throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
    }
    return `player-${player.join_order}`;
  };
  const finalOrder = partyRecapStandingOrder(record, players);
  const finalPlacement = new Map(finalOrder.map((id, index) => [id, index + 1]));
  const standings: PartyRecapStandingView[] = finalOrder.map((id) => {
    const player = playerById.get(id)!;
    const status: PartyRecapStandingView["status"] =
      player.status === "left"
        ? "left"
        : player.status === "eliminated"
          ? "eliminated"
          : "active";
    return {
      key: playerKey(player.id),
      displayName: player.display_name,
      placement: finalPlacement.get(player.id)!,
      points: player.points,
      health: record.lobby.mode === "spy" ? null : player.health,
      spyEscapes: record.lobby.mode === "spy" ? player.spy_escapes : null,
      correctSpyVotes: record.lobby.mode === "spy" ? player.correct_spy_votes : null,
      status,
      ...(includeViewer && record.viewer?.id === player.id ? { isViewer: true } : {}),
    };
  });
  const rounds = [...record.rounds].sort(
    (left, right) => left.round_index - right.round_index || left.id.localeCompare(right.id),
  );
  if (
    rounds.length !== record.lobby.current_round ||
    rounds.some((round) => round.status !== "result" || round.locked_at === null)
  ) {
    throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is incomplete.");
  }
  const recapRounds: PartyRecapRoundView[] = rounds.map((round) => {
    const resolved = resolveStoredPartyRound(record.lobby, round);
    if (record.lobby.mode === "spy") {
      if (
        !round.spy_player_id ||
        round.spy_caught === null ||
        round.spy_operative_votes === null
      ) {
        throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is incomplete.");
      }
      const spy = playerById.get(round.spy_player_id);
      if (!spy) {
        throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is incomplete.");
      }
      const regions = record.spyRegions
        .filter((region) => region.round_id === round.id)
        .sort((left, right) => left.region_index - right.region_index);
      if (
        regions.length !== PARTY_SPY_PLAYER_COUNT ||
        new Set(regions.map((region) => region.region_index)).size !== PARTY_SPY_PLAYER_COUNT
      ) {
        throw new PartyServiceError(409, "PARTY_RECAP_UNAVAILABLE", "This Party recap is incomplete.");
      }
      const winners = round.spy_caught
        ? players.filter((player) => player.id !== spy.id).map((player) => player.display_name)
        : [spy.display_name];
      return {
        key: `round-${round.round_index}`,
        index: round.round_index,
        country: resolved.flag.country,
        flagCode: resolved.flag.code,
        winners,
        highestScore: null,
        submissions: [],
        spy: {
          regions: regions.map((region) => ({
            playerKey: playerKey(region.player_id),
            displayName: playerById.get(region.player_id)!.display_name,
            regionIndex: region.region_index,
            regionLabel: PARTY_SPY_REGION_LABELS[region.region_index]!,
            drawingDataUrl: region.drawing_png_base64
              ? `data:image/png;base64,${region.drawing_png_base64}`
              : null,
          })),
          spyPlayerKey: playerKey(spy.id),
          spyDisplayName: spy.display_name,
          caught: round.spy_caught,
          operativeVotesForSpy: round.spy_operative_votes,
        },
      };
    }
    const storedSubmissions = record.submissions.filter(
      (submission) => submission.round_id === round.id,
    );
    const submissionByPlayer = new Map(
      storedSubmissions.map((submission) => [submission.player_id, submission]),
    );
    const orderedRoundPlayers = [...players].sort((left, right) => {
      const leftSubmission = submissionByPlayer.get(left.id);
      const rightSubmission = submissionByPlayer.get(right.id);
      return (
        (leftSubmission?.placement ?? 999) - (rightSubmission?.placement ?? 999) ||
        left.join_order - right.join_order
      );
    });
    const winners = storedSubmissions
      .filter((submission) => submission.submitted_at !== null && submission.placement === 1)
      .map((submission) => playerById.get(submission.player_id)?.display_name ?? "Player");
    return {
      key: `round-${round.round_index}`,
      index: round.round_index,
      country: resolved.flag.country,
      flagCode: resolved.flag.code,
      winners,
      highestScore: round.highest_score,
      submissions: orderedRoundPlayers.map((player) => {
        const submission = submissionByPlayer.get(player.id);
        return {
          playerKey: playerKey(player.id),
          displayName: player.display_name,
          submitted: submission?.submitted_at !== null && submission?.submitted_at !== undefined,
          score: submission?.submitted_at == null ? null : submission.score,
          damage: submission?.submitted_at == null ? null : submission.damage,
          placement: submission?.submitted_at == null ? null : submission.placement,
          drawingDataUrl: submission?.drawing_png_base64
            ? `data:image/png;base64,${submission.drawing_png_base64}`
            : null,
        };
      }),
      spy: null,
    };
  });
  return {
    rulesVersion: "party-recap-v1",
    serverNow: now.toISOString(),
    recap: {
      mode: record.lobby.mode,
      recallDifficulty: record.lobby.recall_difficulty,
      pool: partyPoolPublicSummary(storedPartyPool(record.lobby)) as PartyPoolSummary,
      completedAt: new Date(record.lobby.completed_at!).toISOString(),
      expiresAt: new Date(record.lobby.expires_at).toISOString(),
      roundCount: rounds.length,
      standings,
      rounds: recapRounds,
    },
  };
}

function privatePartyRecapView(
  record: PartyRecapRecord | PartyRecapMutationRecord,
  origin: string,
  now: Date,
): PartyPrivateRecapResponse {
  if (!record.viewer) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  const base = projectPartyRecapBase(record, now, true);
  const players = partyRecapPlayers(record);
  const consentByPlayer = new Map(record.consents.map((consent) => [consent.player_id, consent]));
  const viewerConsent = consentByPlayer.get(record.viewer.id);
  const agreed = players.filter(
    (player) => consentByPlayer.get(player.id)?.status === "consented",
  ).length;
  const publication = record.publication;
  const publicationStatus: PartyPrivateRecapResponse["publication"]["status"] =
    !publication
      ? "unpublished"
      : publication.status === "revoked"
        ? "revoked"
        : publication.expires_at <= now.getTime()
          ? "expired"
          : "published";
  const shareUrl = publicationStatus === "published"
    ? reconstructedRecapUrl(origin, record)
    : null;
  return {
    ...base,
    visibility: "private",
    viewer: {
      role: record.viewer.role,
      consentStatus: viewerConsent?.status ?? "not-given",
    },
    consent: {
      agreed,
      required: players.length,
      allConsented: agreed === players.length,
    },
    publication: {
      status: publicationStatus,
      shareUrl,
      publishedAt: publication ? new Date(publication.published_at).toISOString() : null,
      expiresAt: publication ? new Date(publication.expires_at).toISOString() : null,
      canPublish: record.viewer.role === "host" && agreed === players.length,
      canRevoke: record.viewer.role === "host" && publicationStatus === "published",
    },
    ...("deduplicated" in record ? { deduplicated: record.deduplicated } : {}),
  };
}

function publicPartyRecapView(record: PartyRecapRecord, now: Date): PartyPublicRecapResponse {
  const players = partyRecapPlayers(record);
  if (
    !record.publication ||
    record.publication.status !== "published" ||
    record.publication.expires_at <= now.getTime() ||
    record.lobby.expires_at <= now.getTime() ||
    players.some(
      (player) =>
        record.consents.find((consent) => consent.player_id === player.id)?.status !== "consented",
    )
  ) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  return { ...projectPartyRecapBase(record, now, false), visibility: "public" };
}

async function awardCompletedParty(record: PartyMutationRecord, now: Date) {
  if (record.lobby.status !== "completed") return;
  const submittedPlayerIds = new Set(
    [
      ...record.submissions.flatMap((submission) =>
        submission.submitted_at !== null &&
        submission.drawing_timeline &&
        submission.drawing_timeline.events.some(
          (event) => event.tool !== "clear" && event.tool !== "eraser",
        )
          ? [submission.player_id]
          : [],
      ),
      ...record.spyRegions.flatMap((region) =>
        region.submitted_at !== null &&
        region.drawing_timeline &&
        region.drawing_timeline.events.some(
          (event) => event.tool !== "clear" && event.tool !== "eraser",
        )
          ? [region.player_id]
          : [],
      ),
    ],
  );
  for (const player of record.players) {
    if (!player.session_id || !submittedPlayerIds.has(player.id)) continue;
    await processGrowthPlay(
      player.session_id,
      {
        sourceKey: growthSourceKey(record.lobby.id, player.id),
        sourceType: "party",
        mode: "practice",
        dateKey: now.toISOString().slice(0, 10),
        requestedSteps: 1,
        reason: "counted",
      },
      now,
    );
  }
}

function viewerSpyRegion(record: PartyStateRecord) {
  if (!record.round || record.lobby.mode !== "spy") return null;
  return record.spyRegions.find(
    (region) =>
      region.round_id === record.round!.id && region.player_id === record.viewer.id,
  ) ?? null;
}

function clipPartySpyTimeline(
  timeline: DrawingTimeline,
  regionIndex: number,
): DrawingTimeline {
  const region = PARTY_SPY_REGIONS[regionIndex];
  if (!region) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy region is unavailable.",
    );
  }
  const minimumX = region.x / 900;
  const maximumX = (region.x + region.width) / 900;
  const minimumY = region.y / 540;
  const maximumY = (region.y + region.height) / 540;
  const point = <T extends { x: number; y: number }>(value: T): T => ({
    ...value,
    x: Math.max(minimumX, Math.min(maximumX, value.x)),
    y: Math.max(minimumY, Math.min(maximumY, value.y)),
  });
  return {
    ...timeline,
    events: timeline.events.map((event) => {
      if (event.tool === "brush" || event.tool === "eraser") {
        return { ...event, points: event.points.map(point) };
      }
      if (event.tool === "fill") return { ...event, point: point(event.point) };
      if (
        event.tool === "rect" ||
        event.tool === "circle" ||
        event.tool === "line" ||
        event.tool === "star"
      ) {
        return { ...event, from: point(event.from), to: point(event.to) };
      }
      return { ...event };
    }),
  };
}

function clipPartySpyPng(buffer: Buffer, regionIndex: number) {
  const region = PARTY_SPY_REGIONS[regionIndex];
  if (!region) {
    throw new PartyServiceError(
      409,
      "PARTY_REVISION_UNAVAILABLE",
      "This Party Spy region is unavailable.",
    );
  }
  const png = PNG.sync.read(buffer);
  if (png.width !== 900 || png.height !== 540) {
    throw new PartyServiceError(
      422,
      "PARTY_DRAWING_INVALID",
      "The Party drawing canvas is invalid.",
    );
  }
  for (let y = 0; y < png.height; y += 1) {
    for (let x = 0; x < png.width; x += 1) {
      if (
        x >= region.x &&
        x < region.x + region.width &&
        y >= region.y &&
        y < region.y + region.height
      ) {
        continue;
      }
      const offset = (y * png.width + x) * 4;
      png.data[offset] = 0;
      png.data[offset + 1] = 0;
      png.data[offset + 2] = 0;
      png.data[offset + 3] = 0;
    }
  }
  return PNG.sync.write(png);
}

export async function createPartyLobby(
  rawSessionId: string,
  input: {
    displayName: string;
    requestId: string;
    mode?: PartyMode;
    recallDifficulty?: PartyRecallDifficulty;
    poolId?: string;
  },
  origin: string,
  now = new Date(),
): Promise<CreatePartyLobbyResponse> {
  const database = getDatabase();
  const sessionId = await database.resolveSessionId(rawSessionId);
  const displayName = normalizedName(input.displayName);
  requireRequestId(input.requestId);
  let mode: PartyMode;
  let recallDifficulty: PartyRecallDifficulty | null;
  try {
    mode = normalizePartyMode(input.mode ?? "draw");
    recallDifficulty = normalizePartyRecallDifficulty(input.recallDifficulty, mode);
  } catch (error) {
    throw new PartyServiceError(
      400,
      "PARTY_CONFIGURATION_INVALID",
      error instanceof Error ? error.message : "The Party configuration is invalid.",
    );
  }
  const selectedPool = await resolveEligiblePartyPool(
    sessionId,
    input.poolId ?? "classics",
    now,
  );
  const lobbyId = deterministicUuid(
    "party-lobby-id-v1",
    `${sessionId}:${input.requestId}`,
  );
  const playerId = deterministicUuid(
    "party-host-player-id-v1",
    `${sessionId}:${input.requestId}`,
  );
  const inviteToken = partyInviteToken(lobbyId, input.requestId);
  const roomCode = partyRoomCode(lobbyId, input.requestId);
  const lobby: PartyLobbyRow = {
    id: lobbyId,
    host_player_id: playerId,
    rules_version: partyRulesVersionForMode(mode),
    mode,
    recall_difficulty: recallDifficulty,
    ...partyPoolLobbyFields(selectedPool),
    invite_token_hash: partyInviteTokenHash(inviteToken),
    room_code_hash: partyRoomCodeHash(roomCode),
    create_request_id: input.requestId,
    status: "lobby",
    max_players: partyMaxPlayersForMode(mode),
    max_rounds: partyMaxRoundsForMode(mode),
    current_round: 0,
    server_sequence: 0,
    created_at: now.getTime(),
    updated_at: now.getTime(),
    expires_at: now.getTime() + PARTY_LOBBY_TTL_MS,
    completed_at: null,
    closed_at: null,
  };
  const host: PartyPlayerRow = {
    id: playerId,
    lobby_id: lobbyId,
    session_id: sessionId,
    display_name: displayName,
    display_name_key: partyDisplayNameKey(displayName),
    role: "host",
    status: "active",
    ready: false,
    health: 100,
    points: 0,
    spy_escapes: 0,
    correct_spy_votes: 0,
    join_order: 0,
    last_round_score: null,
    last_seen_at: now.getTime(),
    joined_at: now.getTime(),
    left_at: null,
    eliminated_at: null,
  };
  try {
    const created = await database.createPartyLobby({
      lobby,
      host,
      requestId: input.requestId,
    });
    return {
      ...(await lobbyStateView(created, origin, now)),
      deduplicated: created.deduplicated,
    };
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function getPublicPartyInvite(
  token: string,
  now = new Date(),
): Promise<PublicPartyInviteResponse> {
  const record = await getDatabase().findPartyLobbyByInviteHash(partyInviteTokenHash(token));
  if (!record) {
    throw new PartyServiceError(
      404,
      "PARTY_INVITE_NOT_FOUND",
      "This Party invite is unavailable.",
    );
  }
  const available =
    record.lobby.status === "lobby" && record.lobby.expires_at > now.getTime();
  return {
    serverNow: now.toISOString(),
    rulesVersion: record.lobby.rules_version,
    invite: {
      status: !available
        ? "unavailable"
        : record.active_count >= record.lobby.max_players
          ? "full"
          : "available",
      hostDisplayName: record.host.display_name,
      playerCount: record.active_count,
      maxPlayers: record.lobby.max_players,
      mode:
        record.lobby.mode === "recall"
          ? "Recall Battle"
          : record.lobby.mode === "spy"
            ? "Spy"
            : "Draw Battle",
      recallDifficulty: record.lobby.recall_difficulty,
      poolTitle: record.lobby.pool_title,
      poolFlagCount: record.lobby.pool_flag_codes.length,
    },
  };
}

async function joinParty(
  rawSessionId: string,
  lookup: { kind: "invite" | "code"; hash: string },
  input: { displayName: string; requestId: string },
  origin: string,
  now: Date,
): Promise<JoinPartyLobbyResponse> {
  const database = getDatabase();
  const sessionId = await database.resolveSessionId(rawSessionId);
  const displayName = normalizedName(input.displayName);
  requireRequestId(input.requestId);
  const player: PartyPlayerRow = {
    id: randomUUID(),
    lobby_id: randomUUID(),
    session_id: sessionId,
    display_name: displayName,
    display_name_key: partyDisplayNameKey(displayName),
    role: "player",
    status: "active",
    ready: false,
    health: 100,
    points: 0,
    spy_escapes: 0,
    correct_spy_votes: 0,
    join_order: 0,
    last_round_score: null,
    last_seen_at: now.getTime(),
    joined_at: now.getTime(),
    left_at: null,
    eliminated_at: null,
  };
  try {
    const joined = await database.joinPartyLobby({
      lookup,
      player,
      requestId: input.requestId,
      now: now.getTime(),
      rateWindowStartsAt: now.getTime() - PARTY_JOIN_WINDOW_MS,
      maxAttempts: PARTY_JOIN_MAX_ATTEMPTS,
    });
    return {
      ...(await lobbyStateView(joined, origin, now)),
      outcome: joined.deduplicated ? "already-joined" : "joined",
      deduplicated: joined.deduplicated,
    };
  } catch (error) {
    mapDatabaseError(error);
  }
}

export function joinPartyByInvite(
  rawSessionId: string,
  token: string,
  input: { displayName: string; requestId: string },
  origin: string,
  now = new Date(),
) {
  return joinParty(
    rawSessionId,
    { kind: "invite", hash: partyInviteTokenHash(token) },
    input,
    origin,
    now,
  );
}

export function joinPartyByCode(
  rawSessionId: string,
  roomCode: string,
  input: { displayName: string; requestId: string },
  origin: string,
  now = new Date(),
) {
  return joinParty(
    rawSessionId,
    { kind: "code", hash: partyRoomCodeHash(roomCode) },
    input,
    origin,
    now,
  );
}

export async function getPartyLobby(
  rawSessionId: string,
  lobbyId: string,
  origin: string,
  now = new Date(),
) {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  }
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  try {
    const record = await getDatabase().getPartyLobbyState(sessionId, lobbyId, now.getTime());
    if (!record) {
      throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
    }
    return lobbyStateView(record, origin, now);
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    mapDatabaseError(error);
  }
}

export async function getPartyRecap(
  rawSessionId: string,
  lobbyId: string,
  origin: string,
  now = new Date(),
): Promise<PartyPrivateRecapResponse> {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  const database = getDatabase();
  const sessionId = await database.resolveSessionId(rawSessionId);
  try {
    const record = await database.getPartyRecap(sessionId, lobbyId, now.getTime());
    if (!record) {
      throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
    }
    return privatePartyRecapView(record, origin, now);
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    mapDatabaseError(error);
  }
}

export async function mutatePartyRecapConsent(
  rawSessionId: string,
  lobbyId: string,
  input: { action: "consent" | "withdraw"; requestId: string },
  origin: string,
  now = new Date(),
): Promise<PartyPrivateRecapResponse> {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  requireRequestId(input.requestId);
  if (!(["consent", "withdraw"] as const).includes(input.action)) {
    throw new PartyServiceError(400, "PARTY_REQUEST_INVALID", "The Party recap action is invalid.");
  }
  const database = getDatabase();
  const sessionId = await database.resolveSessionId(rawSessionId);
  try {
    const record = await database.mutatePartyRecapConsent({
      sessionId,
      lobbyId,
      action: input.action,
      requestId: input.requestId,
      now: now.getTime(),
    });
    return privatePartyRecapView(record, origin, now);
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    mapDatabaseError(error);
  }
}

export async function mutatePartyRecapPublication(
  rawSessionId: string,
  lobbyId: string,
  input: { action: "publish" | "rotate" | "revoke"; requestId: string },
  origin: string,
  now = new Date(),
): Promise<PartyPrivateRecapResponse> {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  requireRequestId(input.requestId);
  if (!(["publish", "rotate", "revoke"] as const).includes(input.action)) {
    throw new PartyServiceError(400, "PARTY_REQUEST_INVALID", "The Party recap action is invalid.");
  }
  const database = getDatabase();
  const sessionId = await database.resolveSessionId(rawSessionId);
  try {
    const before = await database.getPartyRecap(sessionId, lobbyId, now.getTime());
    if (!before || !before.viewer) {
      throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
    }
    if (before.viewer.role !== "host" || before.viewer.id !== before.lobby.host_player_id) {
      throw new PartyServiceError(403, "PARTY_FORBIDDEN", "Only the Host can publish this recap.");
    }
    projectPartyRecapBase(before, now, true);
    const token = input.action === "revoke"
      ? null
      : partyRecapToken(before.lobby.id, input.requestId);
    const expiresAt = input.action === "revoke"
      ? undefined
      : Math.min(before.lobby.expires_at, now.getTime() + PARTY_RECAP_TTL_MS);
    const record = await database.mutatePartyRecapPublication({
      sessionId,
      lobbyId,
      action: input.action,
      requestId: input.requestId,
      tokenHash: token ? partyRecapTokenHash(token) : undefined,
      expiresAt,
      now: now.getTime(),
    });
    return privatePartyRecapView(record, origin, now);
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    mapDatabaseError(error);
  }
}

export async function getPublicPartyRecap(
  token: string,
  now = new Date(),
): Promise<PartyPublicRecapResponse> {
  const database = getDatabase();
  try {
    const record = await database.findPartyPublicRecapByTokenHash(
      partyRecapTokenHash(token),
      now.getTime(),
    );
    if (!record) {
      throw new PartyServiceError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
    }
    return publicPartyRecapView(record, now);
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    mapDatabaseError(error);
  }
}

export async function mutatePartyLobby(
  rawSessionId: string,
  lobbyId: string,
  input: {
    action: PartyMutationAction;
    requestId: string;
    ready?: boolean;
    mode?: PartyMode;
    recallDifficulty?: PartyRecallDifficulty;
    poolId?: string;
  },
  origin: string,
  now = new Date(),
) {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  }
  requireRequestId(input.requestId);
  let configuredMode: PartyMode | undefined;
  let configuredDifficulty: PartyRecallDifficulty | null | undefined;
  let configuredPool: PartyPoolSnapshot | undefined;
  if (input.action === "configure") {
    try {
      configuredMode = normalizePartyMode(input.mode);
      configuredDifficulty = normalizePartyRecallDifficulty(
        input.recallDifficulty,
        configuredMode,
      );
    } catch (error) {
      throw new PartyServiceError(
        400,
        "PARTY_CONFIGURATION_INVALID",
        error instanceof Error ? error.message : "The Party configuration is invalid.",
      );
    }
  }
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  let round: PartyRoundRow | undefined;
  let spyRegions: PartySpyRegionRow[] | undefined;
  if (input.action === "configure" || input.action === "start" || input.action === "advance") {
    const before = await getDatabase().getPartyLobbyState(sessionId, lobbyId, now.getTime());
    if (!before) {
      throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
    }
    if (input.action === "configure") {
      if (before.viewer.role !== "host" || before.viewer.id !== before.lobby.host_player_id) {
        throw new PartyServiceError(
          403,
          "PARTY_FORBIDDEN",
          "Only the Host can change Party settings.",
        );
      }
      const currentPool = storedPartyPool(before.lobby);
      configuredPool = input.poolId === undefined || input.poolId === currentPool.id
        ? currentPool
        : await resolveEligiblePartyPool(sessionId, input.poolId, now);
    } else if (input.action === "start" || before.lobby.status === "round-result") {
      const nextIndex = input.action === "start" ? 1 : before.lobby.current_round + 1;
      const spyRosterIsStillComplete =
        before.lobby.mode !== "spy" ||
        before.players.filter(
          (player) => player.status === "active" && player.health > 0,
        ).length === PARTY_SPY_PLAYER_COUNT;
      if (nextIndex <= before.lobby.max_rounds && spyRosterIsStillComplete) {
        const created = makeRound(before.lobby, before.players, nextIndex, now);
        round = created.round;
        spyRegions = created.spyRegions;
      }
    }
  }
  try {
    const mutated = await getDatabase().mutatePartyLobby({
      sessionId,
      lobbyId,
      action: input.action,
      ready: input.action === "ready" ? input.ready : undefined,
      mode: input.action === "configure" ? configuredMode : undefined,
      recallDifficulty:
        input.action === "configure" ? configuredDifficulty : undefined,
      pool: input.action === "configure" ? configuredPool : undefined,
      requestId: input.requestId,
      now: now.getTime(),
      round,
      spyRegions,
    });
    if (input.action === "advance") await awardCompletedParty(mutated, now);
    return lobbyStateView(mutated, origin, now);
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function savePartyDraft(
  rawSessionId: string,
  lobbyId: string,
  input: {
    roundId: string;
    requestId: string;
    drawingDataUrl: string;
    drawingTimeline: unknown;
  },
  origin: string,
  now = new Date(),
) {
  requireRequestId(input.roundId);
  requireRequestId(input.requestId);
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  const state = await getDatabase().getPartyLobbyState(sessionId, lobbyId, now.getTime());
  if (!state || !state.round || state.round.id !== input.roundId) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party round was not found.");
  }
  const resolved = requireStoredRevision(state);
  if (!resolved) {
    throw new PartyServiceError(409, "PARTY_ROUND_LOCKED", "This Party round is closed.");
  }
  if (state.lobby.mode !== "spy" && now.getTime() < state.round.starts_at) {
    throw new PartyServiceError(
      409,
      "PARTY_RECALL_FLASH_ACTIVE",
      "Wait until the Party Recall flag has disappeared.",
    );
  }
  const spyRegion = viewerSpyRegion(state);
  if (
    state.lobby.mode === "spy" &&
    (!spyRegion ||
      now.getTime() < spyRegion.starts_at ||
      now.getTime() >= spyRegion.locks_at ||
      spyRegion.submitted_at !== null ||
      spyRegion.timed_out_at !== null)
  ) {
    throw new PartyServiceError(
      409,
      "PARTY_SPY_TURN_INACTIVE",
      "Only the current drawer can edit their assigned Spy region.",
    );
  }
  let timeline: DrawingTimeline;
  let png: Buffer;
  try {
    timeline = parseDrawingTimeline(input.drawingTimeline);
    png = scoreDrawing(resolved.flag, input.drawingDataUrl).png;
    if (spyRegion) {
      timeline = clipPartySpyTimeline(timeline, spyRegion.region_index);
      png = clipPartySpyPng(png, spyRegion.region_index);
    }
  } catch (error) {
    if (error instanceof DrawingTimelineValidationError || error instanceof InvalidDrawingError) {
      throw new PartyServiceError(422, "PARTY_DRAWING_INVALID", error.message);
    }
    throw error;
  }
  try {
    const saved = await getDatabase().savePartyDraft({
      sessionId,
      lobbyId,
      roundId: input.roundId,
      requestId: input.requestId,
      drawingPngBase64: png.toString("base64"),
      drawingTimeline: timeline,
      now: now.getTime(),
    });
    return lobbyStateView(saved, origin, now);
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function submitPartyDrawing(
  rawSessionId: string,
  lobbyId: string,
  input: {
    roundId: string;
    requestId: string;
    submissionNonce: string;
    drawingDataUrl: string;
    drawingTimeline: unknown;
  },
  origin: string,
  now = new Date(),
) {
  requireRequestId(input.roundId);
  requireRequestId(input.requestId);
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  const database = getDatabase();
  const state = await database.getPartyLobbyState(sessionId, lobbyId, now.getTime());
  if (!state || !state.round || state.round.id !== input.roundId) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party round was not found.");
  }
  const resolved = requireStoredRevision(state);
  if (!resolved || state.round.status !== "active") {
    throw new PartyServiceError(409, "PARTY_ROUND_LOCKED", "This Party round is closed.");
  }
  if (state.lobby.mode !== "spy" && now.getTime() < state.round.starts_at) {
    throw new PartyServiceError(
      409,
      "PARTY_RECALL_FLASH_ACTIVE",
      "Wait until the Party Recall flag has disappeared.",
    );
  }
  const spyRegion = viewerSpyRegion(state);
  if (
    state.lobby.mode === "spy" &&
    (!spyRegion ||
      now.getTime() < spyRegion.starts_at ||
      now.getTime() >= spyRegion.locks_at ||
      spyRegion.submitted_at !== null ||
      spyRegion.timed_out_at !== null)
  ) {
    throw new PartyServiceError(
      409,
      "PARTY_SPY_TURN_INACTIVE",
      "Only the current drawer can submit their assigned Spy region.",
    );
  }
  const expectedNonce = playerSubmissionNonce(state.round, state.viewer.id);
  if (!PARTY_INVITE_TOKEN_PATTERN.test(input.submissionNonce) || !safeEqual(input.submissionNonce, expectedNonce)) {
    throw new PartyServiceError(
      403,
      "PARTY_SUBMISSION_FORBIDDEN",
      "This Party submission authorization is invalid.",
    );
  }
  let timeline: DrawingTimeline;
  let scored: ReturnType<typeof scoreDrawing>;
  try {
    timeline = parseDrawingTimeline(input.drawingTimeline);
    const meaningful = timeline.events.some(
      (event) => event.tool !== "clear" && event.tool !== "eraser",
    );
    const activeWindowStart = spyRegion?.starts_at ?? state.round.starts_at;
    const activeWindowDuration = spyRegion
      ? spyRegion.locks_at - spyRegion.starts_at
      : PARTY_ROUND_DURATION_MS;
    const elapsed = Math.max(0, now.getTime() - activeWindowStart);
    if (!meaningful) {
      throw new PartyServiceError(
        422,
        "PARTY_INTERACTION_REQUIRED",
        "Add a visible brush, fill or shape action before submitting.",
      );
    }
    if (timeline.durationMs < 750 || elapsed < 750) {
      throw new PartyServiceError(
        422,
        "PARTY_SUBMISSION_TOO_FAST",
        "Spend a little more time drawing before submitting.",
      );
    }
    if (timeline.durationMs > elapsed + 5_000 || timeline.durationMs > activeWindowDuration) {
      throw new PartyServiceError(
        422,
        "PARTY_TIMELINE_INVALID",
        "The drawing timeline does not match the server round window.",
      );
    }
    scored = scoreDrawing(resolved.flag, input.drawingDataUrl);
    if (spyRegion) {
      timeline = clipPartySpyTimeline(timeline, spyRegion.region_index);
      scored = { ...scored, png: clipPartySpyPng(scored.png, spyRegion.region_index) };
    }
  } catch (error) {
    if (error instanceof PartyServiceError) throw error;
    if (error instanceof DrawingTimelineValidationError || error instanceof InvalidDrawingError) {
      throw new PartyServiceError(422, "PARTY_DRAWING_INVALID", error.message);
    }
    throw error;
  }
  try {
    const submitted = await database.submitPartyRound({
      sessionId,
      lobbyId,
      roundId: input.roundId,
      submissionId: randomUUID(),
      requestId: input.requestId,
      drawingPngBase64: scored.png.toString("base64"),
      drawingTimeline: timeline,
      score: scored.score,
      now: now.getTime(),
    });
    return lobbyStateView(submitted, origin, now);
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function submitPartySpyVote(
  rawSessionId: string,
  lobbyId: string,
  input: {
    roundId: string;
    targetPlayerId: string;
    requestId: string;
  },
  origin: string,
  now = new Date(),
) {
  if (!UUID_PATTERN.test(lobbyId)) {
    throw new PartyServiceError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  }
  requireRequestId(input.roundId);
  requireRequestId(input.targetPlayerId);
  requireRequestId(input.requestId);
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  try {
    const voted = await getDatabase().submitPartySpyVote({
      sessionId,
      lobbyId,
      roundId: input.roundId,
      targetPlayerId: input.targetPlayerId,
      requestId: input.requestId,
      now: now.getTime(),
    });
    return lobbyStateView(voted, origin, now);
  } catch (error) {
    mapDatabaseError(error);
  }
}

export async function listPartyEvents(
  rawSessionId: string,
  lobbyId: string,
  afterSequence: number,
  now = new Date(),
): Promise<PartyEventView[]> {
  if (
    !UUID_PATTERN.test(lobbyId) ||
    !Number.isSafeInteger(afterSequence) ||
    afterSequence < 0
  ) {
    throw new PartyServiceError(400, "PARTY_REQUEST_INVALID", "The Party event cursor is invalid.");
  }
  const sessionId = await getDatabase().resolveSessionId(rawSessionId);
  let rows: PartyEventRow[];
  try {
    rows = await getDatabase().listPartyEvents(
      sessionId,
      lobbyId,
      afterSequence,
      100,
      now.getTime(),
    );
  } catch (error) {
    mapDatabaseError(error);
  }
  return rows.map((row) => ({
    eventId: row.eventId,
    lobbyId: row.lobbyId,
    serverSequence: row.serverSequence,
    serverTime: new Date(row.server_time).toISOString(),
    type: row.type,
    payload: { ...row.payload },
  }));
}

export const PARTY_SERVICE_LIMITS = Object.freeze({
  joinWindowMs: PARTY_JOIN_WINDOW_MS,
  joinMaxAttempts: PARTY_JOIN_MAX_ATTEMPTS,
  lobbyTtlMs: PARTY_LOBBY_TTL_MS,
  completedTtlMs: PARTY_COMPLETED_TTL_MS,
  roundDurationMs: PARTY_ROUND_DURATION_MS,
});
