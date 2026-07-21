import type { DrawingTimeline } from "@/lib/drawing-timeline";
import type {
  PartyEventView,
  PartyLobbyStatus,
  PartyMode,
  PartyPlayerRole,
  PartyPlayerStatus,
  PartyPoolType,
  PartyPoolRulesVersion,
  PartyRecallDifficulty,
  PartyRulesVersion,
} from "@/types/api";

export interface PartyLobbyRow {
  id: string;
  host_player_id: string;
  rules_version: PartyRulesVersion;
  mode: PartyMode;
  recall_difficulty: PartyRecallDifficulty | null;
  pool_rules_version: PartyPoolRulesVersion;
  pool_type: PartyPoolType;
  pool_version: string;
  pool_key: string | null;
  pool_event_key: string | null;
  pool_title: string;
  pool_flag_codes: string[];
  pool_digest: string;
  invite_token_hash: string;
  room_code_hash: string;
  create_request_id: string;
  status: PartyLobbyStatus;
  max_players: 4 | 6;
  max_rounds: 4 | 10;
  current_round: number;
  server_sequence: number;
  created_at: number;
  updated_at: number;
  expires_at: number;
  completed_at: number | null;
  closed_at: number | null;
}

export interface PartyPlayerRow {
  id: string;
  lobby_id: string;
  session_id: string | null;
  display_name: string;
  display_name_key: string;
  role: PartyPlayerRole;
  status: PartyPlayerStatus;
  ready: boolean;
  health: number;
  points: number;
  spy_escapes: number;
  correct_spy_votes: number;
  join_order: number;
  last_round_score: number | null;
  last_seen_at: number;
  joined_at: number;
  left_at: number | null;
  eliminated_at: number | null;
}

export interface PartyRoundRow {
  id: string;
  lobby_id: string;
  round_index: number;
  flag_code: string;
  flag_model_version: string;
  canonical_asset_hash: string;
  algorithm_version: string;
  submission_nonce_hash: string;
  status: "active" | "result";
  starts_at: number;
  locks_at: number;
  flash_starts_at: number | null;
  flash_ends_at: number | null;
  spy_player_id: string | null;
  spy_prepare_ends_at: number | null;
  spy_briefing_starts_at: number | null;
  spy_briefing_ends_at: number | null;
  spy_voting_starts_at: number | null;
  spy_voting_ends_at: number | null;
  spy_caught: boolean | null;
  spy_operative_votes: number | null;
  locked_at: number | null;
  highest_score: number | null;
  created_at: number;
}

export interface PartyDraftRow {
  round_id: string;
  player_id: string;
  drawing_png_base64: string;
  drawing_timeline: DrawingTimeline;
  updated_at: number;
}

export interface PartySubmissionRow {
  id: string;
  round_id: string;
  player_id: string;
  request_id: string;
  drawing_png_base64: string | null;
  drawing_timeline: DrawingTimeline | null;
  score: number;
  damage: number;
  placement: number;
  submitted_at: number | null;
}

export interface PartySpyRegionRow {
  round_id: string;
  player_id: string;
  turn_index: number;
  region_index: number;
  starts_at: number;
  locks_at: number;
  request_id: string | null;
  drawing_png_base64: string | null;
  drawing_timeline: DrawingTimeline | null;
  submitted_at: number | null;
  timed_out_at: number | null;
}

export interface PartySpyVoteRow {
  round_id: string;
  voter_player_id: string;
  target_player_id: string;
  request_id: string;
  created_at: number;
}

export interface PartyEventRow extends Omit<PartyEventView, "serverTime"> {
  server_time: number;
}

export interface PartyInviteRecord {
  lobby: PartyLobbyRow;
  host: PartyPlayerRow;
  active_count: number;
}

export interface PartyStateRecord {
  lobby: PartyLobbyRow;
  viewer: PartyPlayerRow;
  players: PartyPlayerRow[];
  round: PartyRoundRow | null;
  draft: PartyDraftRow | null;
  submissions: PartySubmissionRow[];
  spyRegions: PartySpyRegionRow[];
  spyVotes: PartySpyVoteRow[];
}

export interface PartyMutationRecord extends PartyStateRecord {
  deduplicated: boolean;
}

export interface PartyReceiptMemory {
  actorSessionId: string;
  requestId: string;
  action: string;
  requestDigest: string;
  lobbyId: string;
  playerId: string | null;
  roundId: string | null;
  createdAt: number;
}

export interface PartyRecapConsentRow {
  lobby_id: string;
  player_id: string;
  status: "consented" | "withdrawn";
  consented_at: number | null;
  withdrawn_at: number | null;
  updated_at: number;
}

export interface PartyRecapPublicationRow {
  lobby_id: string;
  token_hash: string;
  status: "published" | "revoked";
  published_by_player_id: string;
  publish_request_id: string;
  published_at: number;
  expires_at: number;
  revoked_at: number | null;
  revision: number;
}

export interface PartyRecapRecord {
  lobby: PartyLobbyRow;
  viewer: PartyPlayerRow | null;
  players: PartyPlayerRow[];
  rounds: PartyRoundRow[];
  submissions: PartySubmissionRow[];
  spyRegions: PartySpyRegionRow[];
  consents: PartyRecapConsentRow[];
  publication: PartyRecapPublicationRow | null;
}

export interface PartyRecapMutationRecord extends PartyRecapRecord {
  deduplicated: boolean;
}
