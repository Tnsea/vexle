import { createHash, randomUUID } from "node:crypto";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import type { DrawingTimeline } from "@/lib/drawing-timeline";
import type { BuildTemplateId } from "@/lib/build-mode";
import {
  currentGradeSnapshot,
  isGradeConfigVersion,
  isGradeLabel,
  type GradeLabel,
} from "@/lib/grades";
import type {
  DrawChallengeKind,
  DrawChallengeRulesVersion,
  DrawChallengeSourceMode,
  DrawChallengeStoredStatus,
} from "@/lib/draw-challenge";
import type { ScoreBreakdown } from "@/lib/score-breakdown";
import {
  PARTY_COMPLETED_TTL_MS,
  PARTY_INVITE_TOKEN_PATTERN,
  PARTY_LOBBY_TTL_MS,
  PARTY_MAX_PLAYERS,
  PARTY_MAX_ROUNDS,
  PARTY_RECONNECT_GRACE_MS,
  PARTY_SHORT_CODE_PATTERN,
  partyConnectionState,
  partyMatchShouldEnd,
  scorePartyRound,
} from "@/lib/party-draw";
import {
  orderPartySpyStandings,
  PARTY_SPY_MAX_ROUNDS,
  PARTY_SPY_PLAYER_COUNT,
  partySpyMatchShouldEnd,
  partySpyPhase,
  partySpyTimeline,
  scorePartySpyRound,
} from "@/lib/party-spy";
import {
  partyClassicsPoolSnapshot,
  validatePartyPoolSnapshot,
  type PartyPoolSnapshot,
} from "@/lib/party-pools";
import {
  isTrainingGoalFamilyScope,
  isTrainingGoalTarget,
  TRAINING_GOAL_RULES_VERSION,
} from "@/lib/training-goals";
import type {
  AccountDataSummary,
  AccountMergeConflicts,
  AccountOAuthProvider,
  BuildAttemptFeedback,
  BuildPlayMode,
  BuildRunStatus,
  GameMode,
  GalleryVisibility,
  GrowthSourceType,
  PackActivity,
  PartyMode,
  PartyRecallDifficulty,
  RecallPlayMode,
  RecallRunStatus,
  TrainingGoalFamily,
  TrainingGoalRulesVersion,
  TrainingGoalScope,
} from "@/types/api";
import type {
  PartyDraftRow,
  PartyEventRow,
  PartyInviteRecord,
  PartyLobbyRow,
  PartyMutationRecord,
  PartyPlayerRow,
  PartyRecapConsentRow,
  PartyRecapMutationRecord,
  PartyRecapPublicationRow,
  PartyRecapRecord,
  PartyReceiptMemory,
  PartyRoundRow,
  PartyStateRecord,
  PartySubmissionRow,
  PartySpyRegionRow,
  PartySpyVoteRow,
} from "@/server/party-records";

export interface ResultRow {
  id: number;
  session_id: string;
  puzzle_id: string;
  date_key: string | null;
  mode: GameMode;
  pack_key: string | null;
  pack_position: number | null;
  flag_code: string;
  score: number;
  grade_label: GradeLabel;
  grade_config_version: string;
  algorithm_version: string;
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
  pack_content_version?: string | null;
  score_breakdown: ScoreBreakdown | null;
  drawing_timeline: DrawingTimeline | null;
  drawing_png_base64: string;
  gallery_hidden_at: number | null;
  /** Private opaque identifier used by Bounty APIs; numeric result ids stay server-internal. */
  bounty_result_key?: string | null;
  bounty_board_id?: string | null;
  bounty_target_key?: string | null;
  bounty_rules_version?: string | null;
  bounty_board_content_hash?: string | null;
  bounty_flag_catalog_version?: string | null;
  bounty_scoring_version?: string | null;
  bounty_grade_rules_version?: string | null;
  created_at: number;
}

export type BountyRulesVersion = "daily-bounty-v1";

export interface BountyBoardRow {
  id: string;
  date_key: string;
  rules_version: BountyRulesVersion;
  content_hash: string;
  starts_at: number;
  ends_at: number;
  threshold: 65;
  created_at: number;
}

export interface BountyBoardTargetRow {
  board_id: string;
  target_key: string;
  position: 0 | 1 | 2;
  flag_code: string;
  flag_catalog_version: string;
  model_version: string;
  model_hash: string;
  scoring_version: string;
  grade_rules_version: string;
  threshold: 65;
}

export interface BountyBoardRecord {
  board: BountyBoardRow;
  targets: BountyBoardTargetRow[];
}

export interface BountyClaimRow {
  id: string;
  owner_id: string;
  board_id: string;
  target_key: string;
  result_id: number;
  result_key: string;
  request_id: string;
  request_digest: string;
  steps_awarded: 1 | 3;
  growth_source_key: string;
  growth_event_id: number;
  claimed_at: number;
}

export interface BountyRewardRow {
  id: string;
  owner_id: string;
  board_id: string;
  request_id: string;
  request_digest: string;
  status: "pack_granted" | "all_owned";
  pack_key: string | null;
  pack_content_version: string | null;
  starts_at: number | null;
  ends_at: number | null;
  completed_at: number;
}

export interface BountyTargetClaimRecord {
  claim: BountyClaimRow;
  award: GrowthAwardRow;
  deduplicated: boolean;
}

export interface BountyRewardClaimRecord {
  reward: BountyRewardRow;
  grant: AccessGrantRow | null;
  deduplicated: boolean;
}

export interface BountyPackEligibility {
  packKey: string;
  contentVersion: string;
}

export interface DrawChallengeRow {
  id: string;
  token_hash: string;
  challenge_kind: DrawChallengeKind;
  parent_challenge_id: string | null;
  intended_opponent_session_id: string | null;
  creator_session_id: string;
  request_id: string;
  source_result_id: number;
  source_mode: DrawChallengeSourceMode;
  source_date_key: string | null;
  flag_code: string;
  flag_model_version: string;
  canonical_asset_hash: string;
  algorithm_version: string;
  grade_config_version: string;
  rules_version: DrawChallengeRulesVersion;
  status: DrawChallengeStoredStatus;
  cancel_reason:
    | "void_self_merge"
    | "owner_deleted"
    | "expired_replaced"
    | "participant_cancelled"
    | null;
  cancel_request_id: string | null;
  created_at: number;
  expires_at: number;
  accepted_at: number | null;
  completed_at: number | null;
  cancelled_at: number | null;
}

export interface DrawChallengeEntryRow {
  id: string;
  challenge_id: string;
  session_id: string;
  role: "creator" | "opponent";
  result_id: number | null;
  result_mode: DrawChallengeSourceMode | "challenge" | null;
  submission_request_id: string | null;
  accepted_at: number;
  completed_at: number | null;
}

export interface DrawChallengeRecord {
  challenge: DrawChallengeRow;
  creatorEntry: DrawChallengeEntryRow;
  opponentEntry: DrawChallengeEntryRow | null;
  creatorResult: ResultRow | null;
  opponentResult: ResultRow | null;
}

export type DrawChallengeHistoryEntryRow = Pick<
  DrawChallengeEntryRow,
  "id" | "challenge_id" | "session_id" | "role" | "result_id"
>;

export type DrawChallengeHistoryResultRow = Pick<ResultRow, "id" | "session_id" | "score">;

export interface DrawChallengeHistoryRecord {
  challenge: DrawChallengeRow;
  creatorEntry: DrawChallengeHistoryEntryRow;
  opponentEntry: DrawChallengeHistoryEntryRow | null;
  creatorResult: DrawChallengeHistoryResultRow | null;
  opponentResult: DrawChallengeHistoryResultRow | null;
}

export type GalleryResultRow = Pick<
  ResultRow,
  | "id"
  | "date_key"
  | "mode"
  | "pack_key"
  | "flag_code"
  | "score"
  | "grade_label"
  | "grade_config_version"
  | "gallery_hidden_at"
  | "created_at"
>;

export type GalleryExportResultRow = Pick<
  ResultRow,
  | "id"
  | "date_key"
  | "mode"
  | "pack_key"
  | "flag_code"
  | "score"
  | "grade_label"
  | "grade_config_version"
  | "drawing_png_base64"
  | "gallery_hidden_at"
  | "created_at"
>;

export interface GalleryPageInput {
  visibility: GalleryVisibility;
  expectedRevision?: number;
  mode?: GameMode;
  country?: string;
  pack?: string;
  minimumScore?: number;
  maximumScore?: number;
  from?: string;
  to?: string;
  snapshotAt: number;
  cursorCreatedAt?: number;
  cursorId?: number;
  limit: number;
}

export interface GalleryPageRecord {
  total: number;
  rows: GalleryResultRow[];
  hasMore: boolean;
  countryCodes: string[];
  visibilityCounts: Record<GalleryVisibility, number>;
  revision: number;
}

export type PracticeAttemptSummaryRow = Pick<
  ResultRow,
  | "id"
  | "flag_code"
  | "score"
  | "grade_label"
  | "grade_config_version"
  | "algorithm_version"
  | "flag_model_version"
  | "canonical_asset_hash"
  | "score_breakdown"
  | "created_at"
> & {
  drawing_timeline_available: boolean;
};

export interface PracticeAttemptPageInput {
  country?: string;
  snapshotAt: number;
  cursorCreatedAt?: number;
  cursorId?: number;
  limit: number;
}

export interface PracticeAttemptPageRecord {
  total: number;
  rows: PracticeAttemptSummaryRow[];
  hasMore: boolean;
  countryCodes: string[];
}

export interface GalleryVisibilityRecord {
  resultId: number;
  hiddenAt: number | null;
}

export interface StatsRow {
  date_key: string | null;
  score: number;
  grade_label: GradeLabel;
  grade_config_version: string;
  mode: GameMode;
  flag_code: string;
  created_at: number;
}

export interface DailyGameStatsRow {
  date_key: string | null;
  score: number;
}

export interface GameStatsSnapshot {
  daily: DailyGameStatsRow[];
  practiceCount: number;
}

export type PublicProfileDrawRow = Pick<
  ResultRow,
  | "date_key"
  | "mode"
  | "pack_key"
  | "flag_code"
  | "score"
  | "algorithm_version"
  | "flag_model_version"
  | "canonical_asset_hash"
  | "pack_content_version"
  | "created_at"
>;

export interface TrainingGoalRow {
  session_id: string;
  family: TrainingGoalFamily;
  scope: TrainingGoalScope;
  target_active_days: number;
  rules_version: TrainingGoalRulesVersion;
  created_at: number;
  updated_at: number;
}

export interface DailyPoolRow {
  id: number;
  score: number;
}

export interface RankingProfileRow {
  display_name: string | null;
  ranking_visible: boolean;
  recall_ranking_visible: boolean;
}

export type PublicProfileAction = "publish" | "update_name" | "unpublish" | "rotate";

export interface PublicProfileRow {
  owner_session_id: string;
  public_key: string;
  enabled: boolean;
  revision: number;
  created_at: number;
  published_at: number | null;
  updated_at: number;
}

export interface PublicProfileRecord {
  profile: PublicProfileRow;
  display_name: string;
}

export interface PublicProfileMutationRecord extends PublicProfileRecord {
  deduplicated: boolean;
}

export interface EquippedStickerRow {
  pack_key: string;
  flag_code: string;
}

export interface DailyRankingRow {
  session_id: string;
  date_key: string;
  flag_code: string;
  score: number;
  algorithm_version: string;
  flag_model_version: string | null;
  canonical_asset_hash: string | null;
  created_at: number;
  public_display_name: string | null;
  ranking_visible: boolean;
  equipped_sticker_pack_key: string | null;
  equipped_sticker_flag_code: string | null;
}

export interface DailyDateRow {
  session_id: string;
  date_key: string;
  flag_code: string;
  algorithm_version: string;
  flag_model_version: string | null;
  canonical_asset_hash: string | null;
}

export interface RecallRunRow {
  id: string;
  session_id: string;
  date_key: string | null;
  mode: RecallPlayMode;
  pack_key: string | null;
  pack_content_version?: string | null;
  rules_version: string;
  status: RecallRunStatus;
  current_round: number;
  total_points: number;
  rank: string | null;
  streak: number;
  growth_steps_awarded: number;
  growth_reason: string | null;
  growth_processed_at: number | null;
  created_at: number;
  updated_at: number;
  completed_at: number | null;
}

export interface RecallRoundRow {
  run_id: string;
  round_index: number;
  flag_code: string;
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
  difficulty: "Easy" | "Medium" | "Hard";
  flash_ms: number;
  multiplier: 1 | 1.5 | 2;
  template_choices: BuildTemplateId[];
  flash_started_at: number | null;
  flash_starts_at: number | null;
  flash_ends_at: number | null;
  selected_template_id: BuildTemplateId | null;
  colors_by_region: Record<string, string> | null;
  accuracy: number | null;
  memory_strength: number | null;
  base_points: number | null;
  final_points: number | null;
  response_ms: number | null;
  shape_correct: boolean | null;
  submitted_at: number | null;
}

export interface RecallStatsRow {
  date_key: string | null;
  mode: RecallPlayMode;
  rules_version: string;
  total_points: number;
  completed_at: number;
}

export interface ArchiveRecallSummaryRow {
  date_key: string;
  status: RecallRunStatus;
  updated_at: number;
}

export interface ArchiveBuildSummaryRow {
  date_key: string;
  status: BuildRunStatus;
  updated_at: number;
}

export interface RecallRankingRow extends RecallRunRow {
  public_display_name: string | null;
  recall_ranking_visible: boolean;
  equipped_sticker_pack_key: string | null;
  equipped_sticker_flag_code: string | null;
}

export interface RecallAnalysisRowsRecord {
  runs: RecallRunRow[];
  rounds: RecallRoundRow[];
}

export interface GrowthProgressRow {
  session_id: string;
  eligible_play_count: number;
  total_growth_steps: number;
  growth_steps_since_unlock: number;
  counted_date_key: string | null;
  practice_steps_today: number;
  archive_play_remainder: number;
  archive_keys: number;
  starter_pack_granted: boolean;
  rule_version: string;
  updated_at: number;
}

export interface GrowthClaimRow {
  id: string;
  session_id: string;
  source_key: string;
  source_type: GrowthSourceType;
  candidate_keys: string[];
  status: "pending" | "claimed";
  selected_pack_key: string | null;
  created_at: number;
  claimed_at: number | null;
}

export interface AccessGrantRow {
  id: string;
  session_id: string;
  entitlement_type: "growth_pack";
  entitlement_key: string;
  source_type: "play_unlock" | "progress_milestone" | "bounty";
  source_key: string;
  granted_at: number;
  ends_at: number | null;
  revoked_at: number | null;
}

export interface GrowthAwardRow {
  counted: boolean;
  awarded_steps: number;
  reason: string;
  chance_basis_points: number | null;
  roll_basis_points: number | null;
  unlock_triggered: boolean;
  trigger_reason: "chance" | "guarantee" | "all_packs_archive" | null;
  starter_pack_key: string | null;
  archive_keys_earned: number;
  claim: GrowthClaimRow | null;
  deduplicated: boolean;
  progress: GrowthProgressRow;
}

export interface BuildRunRow {
  id: string;
  session_id: string;
  puzzle_id: string;
  date_key: string | null;
  mode: BuildPlayMode;
  pack_key: string | null;
  flag_code: string;
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
  pack_content_version?: string | null;
  rules_version: string;
  status: BuildRunStatus;
  attempts_used: number;
  growth_steps_awarded: number;
  growth_reason: string | null;
  growth_processed_at: number | null;
  created_at: number;
  updated_at: number;
  completed_at: number | null;
}

export interface BuildAttemptRow {
  id: string;
  run_id: string;
  attempt_index: number;
  template_id: BuildTemplateId;
  colors_by_region: Record<string, string>;
  score: number;
  shape_correct: boolean;
  feedback: BuildAttemptFeedback[];
  submitted_at: number;
}

export interface BuildStatsRunRow {
  id: string;
  puzzle_id: string;
  date_key: string | null;
  mode: BuildPlayMode;
  pack_key: string | null;
  flag_code: string;
  flag_model_version: string | null;
  canonical_asset_hash: string | null;
  pack_content_version: string | null;
  rules_version: string;
  status: Exclude<BuildRunStatus, "active">;
  attempts_used: number;
  created_at: number;
  updated_at: number;
  completed_at: number;
}

export interface BuildStatsRowsRecord {
  runs: BuildStatsRunRow[];
  attempts: BuildAttemptRow[];
}

export interface PackProgressRow {
  session_id: string;
  pack_key: string;
  flag_code: string;
  best_score: number;
  sticker_earned_at: number | null;
  latest_activity: PackActivity;
  latest_source_key: string;
  updated_at: number;
}

export interface PackScoreRecord {
  progress: PackProgressRow;
  stickerEarned: boolean;
  trophyEarned: boolean;
  deduplicated: boolean;
}

export interface ArchiveUnlockRow {
  id: string;
  session_id: string;
  date_key: string;
  flag_code: string;
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
  request_id: string;
  result_id: number | null;
  unlocked_at: number;
  completed_at: number | null;
}

export interface ArchiveResultSummaryRow {
  id: number;
  date_key: string;
  created_at: number;
}

export interface ArchiveUnlockRecord {
  unlock: ArchiveUnlockRow;
  archiveKeys: number;
  deduplicated: boolean;
}

export interface AccountRow {
  id: string;
  owner_session_id: string;
  recovery_code_hash: string;
  recovery_code_hint: string;
  created_at: number;
  updated_at: number;
}

export interface AccountSessionRow {
  account_id: string;
  session_id: string;
  device_key: string;
  linked_at: number;
  migrated_at: number;
}

export interface AccountDeviceRow {
  device_key: string;
  session_id: string;
  linked_at: number;
  last_seen_at: number;
  primary: boolean;
}

export interface AccountOAuthIdentityRow {
  account_id: string;
  provider: AccountOAuthProvider;
  subject_hash: string;
  linked_at: number;
}

export interface AccountPasswordCredentialRow {
  account_id: string;
  login_identifier: string;
  login_identifier_normalized: string;
  password_hash: string;
  created_at: number;
  updated_at: number;
}

export type AccountAuthRateLimitScope =
  | "login-identifier"
  | "login-network"
  | "register-identifier"
  | "register-network";

export interface AccountAuthRateLimitResult {
  allowed: boolean;
  retryAt: number;
}

export interface FriendInviteRow {
  id: string;
  owner_session_id: string;
  token_hash: string;
  request_id: string;
  request_action: "create" | "rotate";
  status: "active" | "revoked";
  created_at: number;
  expires_at: number;
  revoked_at: number | null;
}

export interface FriendConnectionRow {
  id: string;
  invite_id: string;
  inviter_session_id: string;
  invitee_session_id: string;
  accept_request_id: string;
  accepted_at: number;
}

export interface FriendConnectionSummaryRow {
  connection: FriendConnectionRow;
  role: "inviter" | "invitee";
  other_session_id: string;
  public_display_name: string | null;
  shared_challenges: number;
  shared_days: number;
  shared_date_keys: string[];
  last_shared_at: number | null;
}

export type SocialSafetySource = "friend" | "league" | "profile";
export type SocialReportReason =
  | "abusive-name"
  | "impersonation"
  | "harassment"
  | "spam"
  | "other";

export interface SocialSafetySubjectRow {
  subject_session_id: string;
  display_name_snapshot: string;
  sources: SocialSafetySource[];
}

export interface SocialBlockRow {
  id: string;
  blocker_session_id: string;
  subject_session_id: string;
  display_name_snapshot: string;
  status: "active" | "revoked";
  created_at: number;
  updated_at: number;
  revoked_at: number | null;
}

export interface SocialReportRow {
  id: string;
  reporter_session_id: string;
  subject_session_id: string;
  source: SocialSafetySource;
  display_name_snapshot: string;
  reason: SocialReportReason;
  note: string | null;
  status: "received";
  created_at: number;
}

export interface SocialSafetyMutationRecord<T> {
  record: T;
  deduplicated: boolean;
}

export interface PrivateLeagueRow {
  id: string;
  owner_session_id: string | null;
  name: string;
  join_policy: "open" | "approval";
  max_members: 25;
  status: "active" | "closed";
  invite_token_hash: string;
  invite_request_id: string;
  created_at: number;
  updated_at: number;
  closed_at: number | null;
}

export interface PrivateLeagueMemberRow {
  id: string;
  league_id: string;
  session_id: string | null;
  role: "owner" | "member";
  status: "active" | "pending" | "left" | "removed" | "rejected";
  display_name_snapshot: string;
  requested_at: number;
  joined_at: number | null;
  decided_at: number | null;
  exited_at: number | null;
}

export interface PrivateLeagueDailySnapshotRow {
  league_id: string;
  member_id: string;
  date_key: string;
  score: number;
  algorithm_version: string;
  flag_model_version: string | null;
  canonical_asset_hash: string | null;
  created_at: number;
  captured_at: number;
}

export interface PrivateLeagueDailyResultRow {
  member_id: string;
  session_id: string;
  date_key: string;
  score: number;
  algorithm_version: string;
  flag_model_version: string | null;
  canonical_asset_hash: string | null;
  created_at: number;
}

export interface PrivateLeagueSummaryRecord {
  league: PrivateLeagueRow;
  viewer: PrivateLeagueMemberRow;
  active_count: number;
  pending_count: number;
}

export interface PrivateLeagueInviteRecord {
  league: PrivateLeagueRow;
  owner: PrivateLeagueMemberRow;
  active_count: number;
  pending_count: number;
}

export interface PrivateLeagueDetailRecord extends PrivateLeagueSummaryRecord {
  members: PrivateLeagueMemberRow[];
  daily_results: PrivateLeagueDailyResultRow[];
  daily_snapshots: PrivateLeagueDailySnapshotRow[];
}

export interface PrivateLeagueMutationRecord {
  league: PrivateLeagueRow;
  member: PrivateLeagueMemberRow | null;
  deduplicated: boolean;
}

export type PrivateActivitySourceKind =
  | "friend-accepted"
  | "challenge-accepted"
  | "challenge-completed"
  | "rematch-ready"
  | "league-join-requested"
  | "league-member-joined"
  | "league-request-approved"
  | "league-request-rejected"
  | "league-member-removed"
  | "league-member-left"
  | "league-closed";

export interface PrivateActivitySourceRow {
  source_key: string;
  kind: PrivateActivitySourceKind;
  actor_display_name: string | null;
  context_label: string | null;
  occurred_at: number;
  challenge_id: string | null;
  challenge_request_id: string | null;
  challenge_token_hash: string | null;
}

export interface PrivateActivityReadRow {
  event_fingerprint: string;
  read_at: number;
}

export interface PrivateActivityReadMutationRecord {
  read_at: number;
  marked_read: number;
  deduplicated: boolean;
}

interface PrivateLeagueReceiptMemory {
  actorSessionId: string;
  requestId: string;
  action:
    | "create"
    | "join"
    | "set-policy"
    | "close"
    | "rotate-code"
    | "approve"
    | "reject"
    | "remove"
    | "leave";
  leagueId: string;
  memberId: string | null;
  createdAt: number;
}

export interface AccountMergePreviewRecord {
  account: AccountRow;
  source: AccountDataSummary;
  destination: AccountDataSummary;
  combined: AccountDataSummary;
  conflicts: AccountMergeConflicts;
}

export interface AccountMergeRecord extends AccountMergePreviewRecord {
  merged_at: number;
  deduplicated: boolean;
}

export interface AccountExportRecord {
  summary: AccountDataSummary;
  data: Record<string, unknown>;
}

interface AccountMergeTokenMemory {
  id: string;
  tokenHash: string;
  accountId: string;
  sourceSessionId: string;
  expiresAt: number;
  createdAt: number;
  consumedAt: number | null;
  preview: AccountMergePreviewRecord;
  result: AccountMergeRecord | null;
}

interface FriendInviteRequestMemory {
  ownerSessionId: string;
  requestId: string;
  action: "create" | "rotate";
  inviteId: string;
  createdAt: number;
}

interface SocialSafetyReceiptMemory {
  actorSessionId: string;
  requestId: string;
  kind: "block" | "report";
  payloadKey: string;
  recordId: string;
}

interface PublicProfileReceiptMemory {
  ownerSessionId: string;
  requestId: string;
  payloadKey: string;
  profile: PublicProfileRow;
  displayName: string;
}

interface PrivateActivityMutationReceiptMemory {
  ownerSessionId: string;
  requestId: string;
  requestDigest: string;
  readAt: number;
  markedRead: number;
}

interface BountyIdempotencyReceiptMemory {
  ownerId: string;
  requestId: string;
  action: "claim_target" | "claim_reward";
  requestDigest: string;
  response: BountyTargetClaimRecord | BountyRewardClaimRecord;
}

export class DatabaseConflictError extends Error {}
export class DatabaseValidationError extends TypeError {}
export class BountyDatabaseError extends DatabaseConflictError {
  constructor(public readonly code: string) {
    super(code);
    this.name = "BountyDatabaseError";
  }
}

export type ResultInsert = Omit<
  ResultRow,
  | "id"
  | "drawing_timeline"
  | "pack_key"
  | "pack_position"
  | "flag_model_version"
  | "grade_label"
  | "grade_config_version"
  | "canonical_asset_hash"
  | "pack_content_version"
  | "gallery_hidden_at"
  | "bounty_result_key"
  | "bounty_board_id"
  | "bounty_target_key"
  | "bounty_rules_version"
  | "bounty_board_content_hash"
  | "bounty_flag_catalog_version"
  | "bounty_scoring_version"
  | "bounty_grade_rules_version"
> & {
  drawing_timeline?: DrawingTimeline | null;
  pack_key?: string | null;
  pack_position?: number | null;
  flag_model_version?: string | null;
  grade_label?: GradeLabel;
  grade_config_version?: string;
  canonical_asset_hash?: string | null;
  pack_content_version?: string | null;
  bounty_result_key?: string | null;
  bounty_board_id?: string | null;
  bounty_target_key?: string | null;
  bounty_rules_version?: string | null;
  bounty_board_content_hash?: string | null;
  bounty_flag_catalog_version?: string | null;
  bounty_scoring_version?: string | null;
  bounty_grade_rules_version?: string | null;
};

export type RecallRunInsert = Omit<RecallRunRow, "pack_content_version"> & {
  pack_content_version?: string | null;
};
export type RecallRoundInsert = Omit<
  RecallRoundRow,
  "flag_model_version" | "canonical_asset_hash"
> & {
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
};
export type BuildRunInsert = Omit<
  BuildRunRow,
  "flag_model_version" | "canonical_asset_hash" | "pack_content_version"
> & {
  flag_model_version?: string | null;
  canonical_asset_hash?: string | null;
  pack_content_version?: string | null;
};
export type BuildAttemptInsert = BuildAttemptRow;
export type RecallRunPatch = Partial<
  Pick<
    RecallRunRow,
    | "status"
    | "current_round"
    | "total_points"
    | "rank"
    | "streak"
    | "growth_steps_awarded"
    | "growth_reason"
    | "growth_processed_at"
    | "updated_at"
    | "completed_at"
  >
>;

export interface VexleDatabase {
  ensureSession(sessionId: string, now: number, knownNew?: boolean): Promise<void>;
  resolveSessionId(sessionId: string): Promise<string>;
  getAccountBySession(sessionId: string): Promise<{
    account: AccountRow;
    session: AccountSessionRow;
    linkedDevices: number;
  } | undefined>;
  createRecoveryAccount(input: {
    accountId: string;
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }): Promise<AccountRow>;
  registerPasswordAccount(input: {
    accountId: string;
    sessionId: string;
    loginIdentifier: string;
    loginIdentifierNormalized: string;
    passwordHash: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }): Promise<{ account: AccountRow; credential: AccountPasswordCredentialRow; createdAccount: boolean }>;
  consumeAccountAuthRateLimit(input: {
    scope: AccountAuthRateLimitScope;
    keyHash: string;
    now: number;
    windowMs: number;
    maxAttempts: number;
    blockMs: number;
  }): Promise<AccountAuthRateLimitResult>;
  findAccountPasswordCredential(loginIdentifierNormalized: string): Promise<AccountPasswordCredentialRow | undefined>;
  getAccountPasswordCredential(sessionId: string): Promise<AccountPasswordCredentialRow | undefined>;
  listAccountDevices(sessionId: string): Promise<AccountDeviceRow[]>;
  rotateRecoveryCode(input: {
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }): Promise<AccountRow>;
  revokeAccountDevice(input: {
    sessionId: string;
    deviceKey: string;
    now: number;
  }): Promise<{ current: boolean }>;
  findAccountOAuthIdentity(
    provider: AccountOAuthProvider,
    subjectHash: string,
  ): Promise<AccountOAuthIdentityRow | undefined>;
  listAccountOAuthIdentities(sessionId: string): Promise<AccountOAuthIdentityRow[]>;
  linkAccountOAuthIdentity(input: {
    provider: AccountOAuthProvider;
    subjectHash: string;
    sessionId: string;
    accountId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }): Promise<{
    account: AccountRow;
    identity: AccountOAuthIdentityRow;
    createdAccount: boolean;
  }>;
  previewAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
  }): Promise<AccountMergePreviewRecord>;
  prepareAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }): Promise<AccountMergePreviewRecord>;
  prepareAccountMerge(input: {
    sourceSessionId: string;
    recoveryCodeHash: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }): Promise<AccountMergePreviewRecord>;
  commitAccountMerge(input: {
    sourceSessionId: string;
    mergeTokenHash: string;
    now: number;
  }): Promise<AccountMergeRecord>;
  getAccountDataSummary(sessionId: string): Promise<AccountDataSummary>;
  exportAccountData(sessionId: string): Promise<AccountExportRecord>;
  deleteAccountData(sessionId: string): Promise<{ deletedResults: number; deletedDevices: number }>;
  getActiveFriendInvite(sessionId: string, now: number): Promise<FriendInviteRow | undefined>;
  createFriendInvite(input: {
    id: string;
    sessionId: string;
    requestId: string;
    tokenHash: string;
    expiresAt: number;
    rotate: boolean;
    now: number;
  }): Promise<{ invite: FriendInviteRow; deduplicated: boolean }>;
  findFriendInviteByTokenHash(tokenHash: string): Promise<FriendInviteRow | undefined>;
  acceptFriendInvite(input: {
    tokenHash: string;
    sessionId: string;
    connectionId: string;
    requestId: string;
    now: number;
  }): Promise<{ connection: FriendConnectionRow; invite: FriendInviteRow; deduplicated: boolean }>;
  listFriendConnections(sessionId: string): Promise<FriendConnectionSummaryRow[]>;
  listSocialSafetySubjects(sessionId: string): Promise<SocialSafetySubjectRow[]>;
  listSocialBlocks(sessionId: string): Promise<SocialBlockRow[]>;
  listSocialReports(sessionId: string): Promise<SocialReportRow[]>;
  mutateSocialBlock(input: {
    id: string;
    sessionId: string;
    subjectSessionId: string;
    displayName: string;
    action: "block" | "unblock";
    requestId: string;
    now: number;
  }): Promise<SocialSafetyMutationRecord<SocialBlockRow>>;
  createSocialReport(input: {
    id: string;
    sessionId: string;
    subjectSessionId: string;
    displayName: string;
    source: SocialSafetySource;
    reason: SocialReportReason;
    note: string | null;
    requestId: string;
    now: number;
  }): Promise<SocialSafetyMutationRecord<SocialReportRow>>;
  listPrivateLeagues(sessionId: string): Promise<PrivateLeagueSummaryRecord[]>;
  createPrivateLeague(input: {
    id: string;
    ownerMemberId: string;
    sessionId: string;
    displayName: string;
    name: string;
    joinPolicy: PrivateLeagueRow["join_policy"];
    requestId: string;
    inviteTokenHash: string;
    now: number;
  }): Promise<PrivateLeagueMutationRecord>;
  findPrivateLeagueByTokenHash(
    tokenHash: string,
  ): Promise<PrivateLeagueInviteRecord | undefined>;
  joinPrivateLeague(input: {
    tokenHash: string;
    sessionId: string;
    memberId: string;
    displayName: string;
    requestId: string;
    now: number;
  }): Promise<PrivateLeagueMutationRecord>;
  getPrivateLeagueDetail(
    sessionId: string,
    leagueId: string,
    startsOn: string,
    endsOn: string,
  ): Promise<PrivateLeagueDetailRecord | undefined>;
  mutatePrivateLeague(input: {
    sessionId: string;
    leagueId: string;
    action: "set-policy" | "close" | "leave";
    joinPolicy?: PrivateLeagueRow["join_policy"];
    requestId: string;
    now: number;
  }): Promise<PrivateLeagueMutationRecord>;
  mutatePrivateLeagueMember(input: {
    sessionId: string;
    leagueId: string;
    memberId: string;
    action: "approve" | "reject" | "remove";
    requestId: string;
    now: number;
  }): Promise<PrivateLeagueMutationRecord>;
  rotatePrivateLeagueInvite(input: {
    sessionId: string;
    leagueId: string;
    requestId: string;
    inviteTokenHash: string;
    now: number;
  }): Promise<PrivateLeagueMutationRecord>;
  listPrivateActivitySources(
    sessionId: string,
    since: number,
    limit: number,
  ): Promise<PrivateActivitySourceRow[]>;
  listPrivateActivityReads(sessionId: string): Promise<PrivateActivityReadRow[]>;
  markPrivateActivityRead(input: {
    sessionId: string;
    requestId: string;
    requestDigest: string;
    eventFingerprints: string[];
    now: number;
  }): Promise<PrivateActivityReadMutationRecord>;
  createPartyLobby(input: {
    lobby: PartyLobbyRow;
    host: PartyPlayerRow;
    requestId: string;
  }): Promise<PartyMutationRecord>;
  findPartyLobbyByInviteHash(inviteTokenHash: string): Promise<PartyInviteRecord | undefined>;
  findPartyLobbyByCodeHash(roomCodeHash: string): Promise<PartyInviteRecord | undefined>;
  joinPartyLobby(input: {
    lookup: { kind: "invite" | "code"; hash: string };
    player: PartyPlayerRow;
    requestId: string;
    now: number;
    rateWindowStartsAt: number;
    maxAttempts: number;
  }): Promise<PartyMutationRecord>;
  getPartyLobbyState(
    sessionId: string,
    lobbyId: string,
    now: number,
  ): Promise<PartyStateRecord | undefined>;
  mutatePartyLobby(input: {
    sessionId: string;
    lobbyId: string;
    action: "configure" | "ready" | "start" | "advance" | "heartbeat" | "leave" | "close";
    ready?: boolean;
    mode?: PartyMode;
    recallDifficulty?: PartyRecallDifficulty | null;
    pool?: PartyPoolSnapshot;
    requestId: string;
    now: number;
    round?: PartyRoundRow;
    spyRegions?: PartySpyRegionRow[];
  }): Promise<PartyMutationRecord>;
  savePartyDraft(input: {
    sessionId: string;
    lobbyId: string;
    roundId: string;
    requestId: string;
    drawingPngBase64: string;
    drawingTimeline: DrawingTimeline;
    now: number;
  }): Promise<PartyMutationRecord>;
  submitPartyRound(input: {
    sessionId: string;
    lobbyId: string;
    roundId: string;
    submissionId: string;
    requestId: string;
    drawingPngBase64: string;
    drawingTimeline: DrawingTimeline;
    score: number;
    now: number;
  }): Promise<PartyMutationRecord>;
  submitPartySpyVote(input: {
    sessionId: string;
    lobbyId: string;
    roundId: string;
    targetPlayerId: string;
    requestId: string;
    now: number;
  }): Promise<PartyMutationRecord>;
  listPartyEvents(
    sessionId: string,
    lobbyId: string,
    afterSequence: number,
    limit: number,
    now: number,
  ): Promise<PartyEventRow[]>;
  getPartyRecap(
    sessionId: string,
    lobbyId: string,
    now: number,
  ): Promise<PartyRecapRecord | undefined>;
  findPartyPublicRecapByTokenHash(
    tokenHash: string,
    now: number,
  ): Promise<PartyRecapRecord | undefined>;
  mutatePartyRecapConsent(input: {
    sessionId: string;
    lobbyId: string;
    action: "consent" | "withdraw";
    requestId: string;
    now: number;
  }): Promise<PartyRecapMutationRecord>;
  mutatePartyRecapPublication(input: {
    sessionId: string;
    lobbyId: string;
    action: "publish" | "rotate" | "revoke";
    requestId: string;
    tokenHash?: string;
    expiresAt?: number;
    now: number;
  }): Promise<PartyRecapMutationRecord>;
  getTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ): Promise<TrainingGoalRow | undefined>;
  setTrainingGoal(input: {
    sessionId: string;
    family: TrainingGoalFamily;
    scope: TrainingGoalScope;
    targetActiveDays: number;
    now: number;
  }): Promise<TrainingGoalRow>;
  deleteTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ): Promise<boolean>;
  getGameStatsSnapshot(sessionId: string): Promise<GameStatsSnapshot>;
  listResultsForSession(sessionId: string): Promise<StatsRow[]>;
  listPublicProfileDrawRows(sessionId: string): Promise<PublicProfileDrawRow[]>;
  listCompletedRecallRunsForSession(sessionId: string): Promise<RecallStatsRow[]>;
  getRecallAnalysisRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<RecallAnalysisRowsRecord>;
  getGalleryPage(sessionId: string, input: GalleryPageInput): Promise<GalleryPageRecord>;
  getPracticeAttemptPage(
    sessionId: string,
    input: PracticeAttemptPageInput,
  ): Promise<PracticeAttemptPageRecord>;
  findPracticeAttempt(sessionId: string, resultId: number): Promise<ResultRow | undefined>;
  listGalleryResultsByIds(
    sessionId: string,
    resultIds: readonly number[],
  ): Promise<GalleryExportResultRow[]>;
  setGalleryItemVisibility(input: {
    sessionId: string;
    resultId: number;
    hidden: boolean;
    now: number;
  }): Promise<GalleryVisibilityRecord>;
  getEquippedSticker(sessionId: string): Promise<EquippedStickerRow | undefined>;
  equipSticker(
    sessionId: string,
    sticker: EquippedStickerRow | null,
    now: number,
  ): Promise<EquippedStickerRow | undefined>;
  listDailyPool(
    dateKey: string,
    algorithmVersion: string,
    flagModelVersion?: string | null,
    canonicalAssetHash?: string | null,
  ): Promise<DailyPoolRow[]>;
  listDailyRankingRows(startsOn: string, endsOn: string): Promise<DailyRankingRow[]>;
  listDailyDatesForSessions(sessionIds: readonly string[]): Promise<DailyDateRow[]>;
  getRankingProfile(sessionId: string): Promise<RankingProfileRow>;
  updateRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "ranking_visible"> & {
      display_name_key: string | null;
    },
  ): Promise<RankingProfileRow>;
  updateRecallRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "recall_ranking_visible"> & {
      display_name_key: string | null;
    },
  ): Promise<RankingProfileRow>;
  getPublicProfileByOwner(sessionId: string): Promise<PublicProfileRecord | undefined>;
  findPublishedPublicProfile(publicKey: string): Promise<PublicProfileRecord | undefined>;
  listPublishedPublicProfiles(sessionIds: readonly string[]): Promise<PublicProfileRow[]>;
  mutatePublicProfile(input: {
    sessionId: string;
    action: PublicProfileAction;
    requestId: string;
    publicKey: string | null;
    displayName: string | null;
    displayNameKey: string | null;
    now: number;
  }): Promise<PublicProfileMutationRecord>;
  findDailyResult(sessionId: string, dateKey: string): Promise<ResultRow | undefined>;
  findArchiveResult(sessionId: string, dateKey: string): Promise<ResultRow | undefined>;
  listArchiveResultSummaries(sessionId: string): Promise<ArchiveResultSummaryRow[]>;
  findResultById(resultId: number): Promise<ResultRow | undefined>;
  countRecentResults(sessionId: string, since: number): Promise<number>;
  insertResult(result: ResultInsert): Promise<ResultRow>;
  materializeBountyBoard(input: BountyBoardRecord): Promise<BountyBoardRecord>;
  findBountyBoard(dateKey: string): Promise<BountyBoardRecord | undefined>;
  insertBountyResult(input: {
    sessionId: string;
    resultKey: string;
    dateKey: string;
    targetKey: string;
    result: ResultInsert;
    now: number;
  }): Promise<ResultRow>;
  findBountyResultByKey(
    sessionId: string,
    resultKey: string,
  ): Promise<ResultRow | undefined>;
  listBountyResults(sessionId: string, boardId: string): Promise<ResultRow[]>;
  listBountyClaims(sessionId: string, boardId: string): Promise<BountyClaimRow[]>;
  findBountyReward(sessionId: string, boardId: string): Promise<BountyRewardRow | undefined>;
  claimBountyTarget(input: {
    sessionId: string;
    dateKey: string;
    targetKey: string;
    resultKey: string;
    requestId: string;
    requestDigest: string;
    rollBasisPoints: number;
    candidateKeys: string[];
    claimId: string;
    starterGrantId: string;
    starterPackKey: string;
    now: number;
  }): Promise<BountyTargetClaimRecord>;
  claimBountyReward(input: {
    sessionId: string;
    dateKey: string;
    requestId: string;
    requestDigest: string;
    rewardId: string;
    grantId: string | null;
    selection: { kind: "pack"; packKey: string } | { kind: "all_owned" };
    eligiblePacks: BountyPackEligibility[];
    now: number;
  }): Promise<BountyRewardClaimRecord>;
  createDrawChallenge(input: {
    id: string;
    creatorEntryId: string;
    creatorSessionId: string;
    sourceResultId: number;
    requestId: string;
    tokenHash: string;
    gradeConfigVersion: string;
    rulesVersion: DrawChallengeRulesVersion;
    expiresAt: number;
    rateWindowStartsAt?: number;
    maxCreates?: number;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; deduplicated: boolean }>;
  createDrawChallengeRematch(input: {
    id: string;
    creatorEntryId: string;
    parentTokenHash: string;
    creatorSessionId: string;
    requestId: string;
    tokenHash: string;
    rulesVersion: DrawChallengeRulesVersion;
    expiresAt: number;
    rateWindowStartsAt?: number;
    maxCreates?: number;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; deduplicated: boolean }>;
  findDrawChallengeByTokenHash(tokenHash: string): Promise<DrawChallengeRecord | undefined>;
  listDrawChallengeChain(input: {
    tokenHash: string;
    sessionId: string;
    maxRecords?: number;
  }): Promise<DrawChallengeHistoryRecord[]>;
  cancelDrawChallenge(input: {
    tokenHash: string;
    sessionId: string;
    requestId: string;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; deduplicated: boolean }>;
  findDrawChallengeByCreatorRequest(
    sessionId: string,
    requestId: string,
  ): Promise<DrawChallengeRecord | undefined>;
  countRecentDrawChallenges(sessionId: string, since: number): Promise<number>;
  acceptDrawChallenge(input: {
    tokenHash: string;
    sessionId: string;
    opponentEntryId: string;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; deduplicated: boolean }>;
  completeDrawChallengeWithExistingResult(input: {
    tokenHash: string;
    sessionId: string;
    submissionRequestId: string;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; result: ResultRow; deduplicated: boolean }>;
  completeDrawChallengeWithNewResult(input: {
    tokenHash: string;
    sessionId: string;
    submissionRequestId: string;
    result: ResultInsert;
    rateWindowStartsAt?: number;
    maxResults?: number;
    now: number;
  }): Promise<{ record: DrawChallengeRecord; result: ResultRow; deduplicated: boolean }>;
  findRecallRun(sessionId: string, runId: string): Promise<RecallRunRow | undefined>;
  findRecallRunById(runId: string): Promise<RecallRunRow | undefined>;
  findDailyRecallRun(sessionId: string, dateKey: string): Promise<RecallRunRow | undefined>;
  findArchiveRecallRun(sessionId: string, dateKey: string): Promise<RecallRunRow | undefined>;
  listArchiveRecallRunSummaries(sessionId: string): Promise<ArchiveRecallSummaryRow[]>;
  listRecallRankingRows(startsOn: string, endsOn: string): Promise<RecallRankingRow[]>;
  listDailyRecallRunsForSessions(sessionIds: readonly string[]): Promise<RecallRunRow[]>;
  listRecallRoundsForRuns(runIds: readonly string[]): Promise<RecallRoundRow[]>;
  insertRecallRun(run: RecallRunInsert, rounds: RecallRoundInsert[]): Promise<RecallRunRow>;
  updateRecallRun(sessionId: string, runId: string, patch: RecallRunPatch): Promise<RecallRunRow>;
  listRecallRounds(runId: string): Promise<RecallRoundRow[]>;
  startRecallRound(
    runId: string,
    roundIndex: number,
    times: Pick<RecallRoundRow, "flash_started_at" | "flash_starts_at" | "flash_ends_at">,
  ): Promise<RecallRoundRow>;
  selectRecallTemplate(
    runId: string,
    roundIndex: number,
    templateId: BuildTemplateId,
  ): Promise<RecallRoundRow>;
  submitRecallRound(
    runId: string,
    roundIndex: number,
    patch: Pick<
      RecallRoundRow,
      | "colors_by_region"
      | "accuracy"
      | "memory_strength"
      | "base_points"
      | "final_points"
      | "response_ms"
      | "shape_correct"
      | "submitted_at"
    >,
  ): Promise<RecallRoundRow>;
  listCompletedDailyRecallDates(sessionId: string): Promise<string[]>;
  getGrowthProgress(sessionId: string): Promise<GrowthProgressRow | undefined>;
  awardGrowthSteps(input: {
    sessionId: string;
    sourceKey: string;
    sourceType: GrowthSourceType;
    mode: "daily" | "practice" | "bounty";
    dateKey: string;
    requestedSteps: number;
    reason: string;
    rollBasisPoints: number;
    candidateKeys: string[];
    claimId: string;
    starterGrantId: string;
    starterPackKey: string;
    now: number;
  }): Promise<GrowthAwardRow>;
  findGrowthAward(sessionId: string, sourceKey: string): Promise<GrowthAwardRow | undefined>;
  listGrowthClaims(sessionId: string): Promise<GrowthClaimRow[]>;
  listAccessGrants(sessionId: string): Promise<AccessGrantRow[]>;
  claimGrowthReward(input: {
    sessionId: string;
    claimId: string;
    packKey: string;
    grantId: string;
    now: number;
  }): Promise<{ claim: GrowthClaimRow; grant: AccessGrantRow; deduplicated: boolean }>;
  findBuildRun(sessionId: string, runId: string): Promise<BuildRunRow | undefined>;
  findDailyBuildRun(sessionId: string, dateKey: string): Promise<BuildRunRow | undefined>;
  findArchiveBuildRun(sessionId: string, dateKey: string): Promise<BuildRunRow | undefined>;
  listArchiveBuildRunSummaries(sessionId: string): Promise<ArchiveBuildSummaryRow[]>;
  insertBuildRun(run: BuildRunInsert): Promise<BuildRunRow>;
  updateBuildRun(
    sessionId: string,
    runId: string,
    patch: Partial<Pick<BuildRunRow, "status" | "attempts_used" | "growth_steps_awarded" | "growth_reason" | "growth_processed_at" | "updated_at" | "completed_at">>,
  ): Promise<BuildRunRow>;
  listBuildAttempts(runId: string): Promise<BuildAttemptRow[]>;
  insertBuildAttempt(attempt: BuildAttemptInsert): Promise<BuildAttemptRow>;
  commitBuildAttempt(input: {
    sessionId: string;
    attempt: BuildAttemptInsert;
    nextStatus: BuildRunStatus;
    now: number;
  }): Promise<{ run: BuildRunRow; deduplicated: boolean }>;
  getBuildStatsRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<BuildStatsRowsRecord>;
  listPackProgress(sessionId: string, packKey?: string): Promise<PackProgressRow[]>;
  hasPackTrophy(sessionId: string, packKey: string, contentVersion?: string): Promise<boolean>;
  recordPackScore(input: {
    sessionId: string;
    packKey: string;
    flagCode: string;
    score: number;
    activity: PackActivity;
    sourceKey: string;
    stickerThreshold: number;
    packFlagCount: number;
    contentVersion: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }): Promise<PackScoreRecord>;
  listArchiveUnlocks(sessionId: string): Promise<ArchiveUnlockRow[]>;
  findArchiveUnlock(sessionId: string, dateKey: string): Promise<ArchiveUnlockRow | undefined>;
  unlockArchiveDaily(input: {
    sessionId: string;
    dateKey: string;
    flagCode: string;
    requestId: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }): Promise<ArchiveUnlockRecord>;
  completeArchiveUnlock(input: {
    sessionId: string;
    dateKey: string;
    resultId: number;
    now: number;
  }): Promise<ArchiveUnlockRow>;
  deleteSessionData(sessionId: string): Promise<number>;
  healthCheck(): Promise<void>;
}

declare global {
  var vexleDatabase: VexleDatabase | undefined;
  var vexleDatabaseMode: string | undefined;
}

function requiredSupabaseConfig() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    throw new Error(
      "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY).",
    );
  }
  return { url, key };
}

function assertNoError(error: { message: string } | null) {
  if (error) throw new Error(error.message);
}

type ChallengeRpcError = { message: string; code?: string };

async function runChallengeRpc(
  operation: () => PromiseLike<{ data: unknown; error: ChallengeRpcError | null }>,
) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await operation();
    if (!response.error) return response.data;
    const retryable = response.error.code === "40P01" || response.error.code === "40001";
    if (retryable && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 8 * (attempt + 1)));
      continue;
    }
    if (/\bCHALLENGE_[A-Z_]+\b/.test(response.error.message)) {
      throw new DatabaseConflictError(response.error.message);
    }
    throw new Error("The Draw Challenge database transaction failed.");
  }
  throw new Error("The Draw Challenge database transaction failed.");
}

async function runBountyRpc(
  operation: () => PromiseLike<{ data: unknown; error: ChallengeRpcError | null }>,
) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await operation();
    if (!response.error) {
      const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
        | Record<string, unknown>
        | null
        | undefined;
      if (!raw) throw new Error("The Daily Bounty transaction returned no record.");
      if (raw.ok === false) {
        throw new BountyDatabaseError(String(raw.error_code ?? "BOUNTY_TRANSACTION_FAILED"));
      }
      return raw;
    }
    const retryable = response.error.code === "40P01" || response.error.code === "40001";
    if (retryable && attempt < 2) {
      await new Promise((resolve) => setTimeout(resolve, 8 * (attempt + 1)));
      continue;
    }
    const stableCode = response.error.message.match(
      /\b(?:BOUNTY|DAILY|IDEMPOTENCY)_[A-Z_]+\b/,
    )?.[0];
    if (stableCode) throw new BountyDatabaseError(stableCode);
    throw new Error("The Daily Bounty database transaction failed.");
  }
  throw new Error("The Daily Bounty database transaction failed.");
}

function nullableString(value: unknown) {
  return value === null || value === undefined ? null : String(value);
}

const FLAG_MODEL_VERSION_PATTERN = /^flag-model-v[1-9][0-9]*$/;
const CANONICAL_ASSET_HASH_PATTERN = /^sha256:[0-9a-f]{64}$/;
const PACK_CONTENT_VERSION_PATTERN = /^pack-content-v[1-9][0-9]*$/;
const DRAW_CHALLENGE_TOKEN_HASH_PATTERN = /^(?:sha256:)?[0-9a-f]{64}$/;
const FRIEND_INVITE_TOKEN_HASH_PATTERN = /^sha256:[0-9a-f]{64}$/;
const PRIVATE_LEAGUE_TOKEN_HASH_PATTERN = /^sha256:[0-9a-f]{64}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const SHA256_HASH_PATTERN = /^sha256:[0-9a-f]{64}$/;
const DRAW_CHALLENGE_RATE_WINDOW_MS = 10 * 60_000;
const DRAW_CHALLENGE_MAX_CREATES = 20;
const DRAW_CHALLENGE_MAX_RESULTS = 60;
const DRAW_CHALLENGE_TTL_MS = 7 * 24 * 60 * 60 * 1_000;
const DRAW_CHALLENGE_CHAIN_MAX_RECORDS = 64;
const RECALL_ANALYSIS_RUN_PAGE_SIZE = 200;
const RECALL_ANALYSIS_ROUND_ID_CHUNK_SIZE = 100;
const STATS_RESULT_PAGE_SIZE = 500;
const STATS_RECALL_RUN_PAGE_SIZE = 500;

function assertFlagModelProvenancePair(
  flagModelVersion: string | null | undefined,
  canonicalAssetHash: string | null | undefined,
) {
  if ((flagModelVersion === undefined) !== (canonicalAssetHash === undefined)) {
    throw new DatabaseValidationError(
      "Flag model version and canonical asset hash must be supplied together.",
    );
  }
  if (flagModelVersion === undefined && canonicalAssetHash === undefined) return;
  if ((flagModelVersion === null) !== (canonicalAssetHash === null)) {
    throw new DatabaseValidationError(
      "Flag model version and canonical asset hash must both be null or both be versioned.",
    );
  }
  if (flagModelVersion === null && canonicalAssetHash === null) return;
  if (!FLAG_MODEL_VERSION_PATTERN.test(flagModelVersion as string)) {
    throw new DatabaseValidationError("Flag model version has an invalid format.");
  }
  if (!CANONICAL_ASSET_HASH_PATTERN.test(canonicalAssetHash as string)) {
    throw new DatabaseValidationError("Canonical asset hash has an invalid format.");
  }
}

function assertPackContentVersion(packContentVersion: string | null | undefined) {
  if (
    packContentVersion !== null &&
    packContentVersion !== undefined &&
    !PACK_CONTENT_VERSION_PATTERN.test(packContentVersion)
  ) {
    throw new DatabaseValidationError("Pack content version has an invalid format.");
  }
}

function resolveResultGradeSnapshot(
  score: number,
  gradeLabel: GradeLabel | undefined,
  gradeConfigVersion: string | undefined,
) {
  if ((gradeLabel === undefined) !== (gradeConfigVersion === undefined)) {
    throw new DatabaseValidationError(
      "Result Grade label and configuration version must be supplied together.",
    );
  }
  if (gradeLabel === undefined && gradeConfigVersion === undefined) {
    return currentGradeSnapshot(score);
  }
  if (!isGradeLabel(gradeLabel) || !isGradeConfigVersion(gradeConfigVersion)) {
    throw new DatabaseValidationError("Result Grade provenance is unsupported.");
  }
  if (currentGradeSnapshot(score).label !== gradeLabel) {
    throw new DatabaseValidationError("Result Grade does not match its configuration version.");
  }
  return { label: gradeLabel, version: gradeConfigVersion } as const;
}

function cloneBountyBoardRecord(record: BountyBoardRecord): BountyBoardRecord {
  return {
    board: { ...record.board },
    targets: record.targets
      .map((target) => ({ ...target }))
      .sort((left, right) => left.position - right.position),
  };
}

function bountyBoardFrozenProjection(record: BountyBoardRecord) {
  return {
    dateKey: record.board.date_key,
    rulesVersion: record.board.rules_version,
    contentHash: record.board.content_hash,
    startsAt: record.board.starts_at,
    endsAt: record.board.ends_at,
    threshold: record.board.threshold,
    targets: record.targets
      .map((target) => ({
        targetKey: target.target_key,
        position: target.position,
        flagCode: target.flag_code,
        flagCatalogVersion: target.flag_catalog_version,
        modelVersion: target.model_version,
        modelHash: target.model_hash,
        scoringVersion: target.scoring_version,
        gradeRulesVersion: target.grade_rules_version,
        threshold: target.threshold,
      }))
      .sort((left, right) => left.position - right.position),
  };
}

function assertBountyBoardRecord(record: BountyBoardRecord) {
  const { board, targets } = record;
  if (
    !UUID_PATTERN.test(board.id) ||
    !DATE_KEY_PATTERN.test(board.date_key) ||
    board.rules_version !== "daily-bounty-v1" ||
    !SHA256_HASH_PATTERN.test(board.content_hash) ||
    board.threshold !== 65 ||
    !Number.isSafeInteger(board.starts_at) ||
    !Number.isSafeInteger(board.ends_at) ||
    !Number.isSafeInteger(board.created_at) ||
    board.starts_at < 0 ||
    board.ends_at - board.starts_at !== 86_400_000 ||
    new Date(board.starts_at).toISOString() !== `${board.date_key}T00:00:00.000Z` ||
    targets.length !== 3
  ) {
    throw new DatabaseValidationError("The Daily Bounty board is invalid.");
  }
  const positions = new Set<number>();
  const keys = new Set<string>();
  const flags = new Set<string>();
  for (const target of targets) {
    if (
      target.board_id !== board.id ||
      ![0, 1, 2].includes(target.position) ||
      !target.target_key ||
      !/^[a-z]{2}$/.test(target.flag_code) ||
      !target.flag_catalog_version ||
      !FLAG_MODEL_VERSION_PATTERN.test(target.model_version) ||
      !CANONICAL_ASSET_HASH_PATTERN.test(target.model_hash) ||
      !target.scoring_version ||
      !target.grade_rules_version ||
      target.threshold !== 65
    ) {
      throw new DatabaseValidationError("A Daily Bounty target is invalid.");
    }
    positions.add(target.position);
    keys.add(target.target_key);
    flags.add(target.flag_code);
  }
  if (positions.size !== 3 || keys.size !== 3 || flags.size !== 3) {
    throw new DatabaseValidationError("Daily Bounty targets must be distinct and complete.");
  }
}

function assertBountyMutationIdentity(...values: string[]) {
  if (values.some((value) => !UUID_PATTERN.test(value))) {
    throw new DatabaseValidationError("A Daily Bounty UUID is invalid.");
  }
}

function normalizeResult(row: Record<string, unknown>): ResultRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  const packContentVersion = nullableString(row.pack_content_version);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  assertPackContentVersion(packContentVersion);
  if (!isGradeLabel(row.grade_label) || !isGradeConfigVersion(row.grade_config_version)) {
    throw new DatabaseValidationError("The stored result Grade provenance is unsupported.");
  }
  return {
    id: Number(row.id),
    session_id: String(row.session_id),
    puzzle_id: String(row.puzzle_id),
    date_key: row.date_key === null ? null : String(row.date_key),
    mode: row.mode as GameMode,
    pack_key: row.pack_key === null || row.pack_key === undefined ? null : String(row.pack_key),
    pack_position:
      row.pack_position === null || row.pack_position === undefined
        ? null
        : Number(row.pack_position),
    flag_code: String(row.flag_code),
    score: Number(row.score),
    grade_label: row.grade_label,
    grade_config_version: row.grade_config_version,
    algorithm_version: String(row.algorithm_version),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    pack_content_version: packContentVersion,
    score_breakdown: (row.score_breakdown as ScoreBreakdown | null | undefined) ?? null,
    drawing_timeline: (row.drawing_timeline as DrawingTimeline | null | undefined) ?? null,
    drawing_png_base64: String(row.drawing_png_base64),
    gallery_hidden_at:
      row.gallery_hidden_at === null || row.gallery_hidden_at === undefined
        ? null
        : Number(row.gallery_hidden_at),
    bounty_result_key: nullableString(row.bounty_result_key),
    bounty_board_id: nullableString(row.bounty_board_id),
    bounty_target_key: nullableString(row.bounty_target_key),
    bounty_rules_version: nullableString(row.bounty_rules_version),
    bounty_board_content_hash: nullableString(row.bounty_board_content_hash),
    bounty_flag_catalog_version: nullableString(row.bounty_flag_catalog_version),
    bounty_scoring_version: nullableString(row.bounty_scoring_version),
    bounty_grade_rules_version: nullableString(row.bounty_grade_rules_version),
    created_at: Number(row.created_at),
  };
}

function normalizeBountyBoard(row: Record<string, unknown>): BountyBoardRow {
  return {
    id: String(row.id),
    date_key: String(row.date_key),
    rules_version: String(row.rules_version) as BountyRulesVersion,
    content_hash: String(row.content_hash),
    starts_at: Number(row.starts_at),
    ends_at: Number(row.ends_at),
    threshold: Number(row.threshold) as 65,
    created_at: Number(row.created_at),
  };
}

function normalizeBountyTarget(row: Record<string, unknown>): BountyBoardTargetRow {
  return {
    board_id: String(row.board_id),
    target_key: String(row.target_key),
    position: Number(row.position) as 0 | 1 | 2,
    flag_code: String(row.flag_code),
    flag_catalog_version: String(row.flag_catalog_version),
    model_version: String(row.model_version),
    model_hash: String(row.model_hash),
    scoring_version: String(row.scoring_version),
    grade_rules_version: String(row.grade_rules_version),
    threshold: Number(row.threshold) as 65,
  };
}

function normalizeBountyBoardRecord(value: unknown): BountyBoardRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  const board = raw.board as Record<string, unknown> | null | undefined;
  const targets = Array.isArray(raw.targets) ? raw.targets : [];
  if (!board || targets.length !== 3) {
    throw new DatabaseValidationError("The Daily Bounty board is incomplete.");
  }
  return {
    board: normalizeBountyBoard(board),
    targets: targets
      .map((row) => normalizeBountyTarget(row as Record<string, unknown>))
      .sort((left, right) => left.position - right.position),
  };
}

function normalizeBountyClaim(row: Record<string, unknown>): BountyClaimRow {
  return {
    id: String(row.id),
    owner_id: String(row.owner_id),
    board_id: String(row.board_id),
    target_key: String(row.target_key),
    result_id: Number(row.result_id),
    result_key: String(row.result_key),
    request_id: String(row.request_id),
    request_digest: String(row.request_digest),
    steps_awarded: Number(row.steps_awarded) as 1 | 3,
    growth_source_key: String(row.growth_source_key),
    growth_event_id: Number(row.growth_event_id),
    claimed_at: Number(row.claimed_at),
  };
}

function normalizeBountyReward(row: Record<string, unknown>): BountyRewardRow {
  return {
    id: String(row.id),
    owner_id: String(row.owner_id),
    board_id: String(row.board_id),
    request_id: String(row.request_id),
    request_digest: String(row.request_digest),
    status: String(row.status) as BountyRewardRow["status"],
    pack_key: nullableString(row.pack_key),
    pack_content_version: nullableString(row.pack_content_version),
    starts_at: row.starts_at === null || row.starts_at === undefined ? null : Number(row.starts_at),
    ends_at: row.ends_at === null || row.ends_at === undefined ? null : Number(row.ends_at),
    completed_at: Number(row.completed_at),
  };
}

function normalizeDrawChallenge(row: Record<string, unknown>): DrawChallengeRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  if (!flagModelVersion || !canonicalAssetHash) {
    throw new DatabaseValidationError("A Challenge requires versioned flag model provenance.");
  }
  return {
    id: String(row.id),
    token_hash: String(row.token_hash),
    challenge_kind: row.challenge_kind === "rematch" ? "rematch" : "source",
    parent_challenge_id:
      row.parent_challenge_id === null || row.parent_challenge_id === undefined
        ? null
        : String(row.parent_challenge_id),
    intended_opponent_session_id:
      row.intended_opponent_session_id === null || row.intended_opponent_session_id === undefined
        ? null
        : String(row.intended_opponent_session_id),
    creator_session_id: String(row.creator_session_id),
    request_id: String(row.request_id),
    source_result_id: Number(row.source_result_id),
    source_mode: row.source_mode as DrawChallengeSourceMode,
    source_date_key:
      row.source_date_key === null || row.source_date_key === undefined
        ? null
        : String(row.source_date_key),
    flag_code: String(row.flag_code),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    algorithm_version: String(row.algorithm_version),
    grade_config_version: String(row.grade_config_version),
    rules_version: row.rules_version as DrawChallengeRulesVersion,
    status: row.status as DrawChallengeStoredStatus,
    cancel_reason:
      row.cancel_reason === null || row.cancel_reason === undefined
        ? null
        : (String(row.cancel_reason) as DrawChallengeRow["cancel_reason"]),
    cancel_request_id:
      row.cancel_request_id === null || row.cancel_request_id === undefined
        ? null
        : String(row.cancel_request_id),
    created_at: Number(row.created_at),
    expires_at: Number(row.expires_at),
    accepted_at:
      row.accepted_at === null || row.accepted_at === undefined
        ? null
        : Number(row.accepted_at),
    completed_at:
      row.completed_at === null || row.completed_at === undefined
        ? null
        : Number(row.completed_at),
    cancelled_at:
      row.cancelled_at === null || row.cancelled_at === undefined
        ? null
        : Number(row.cancelled_at),
  };
}

function normalizeDrawChallengeEntry(row: Record<string, unknown>): DrawChallengeEntryRow {
  return {
    id: String(row.id),
    challenge_id: String(row.challenge_id),
    session_id: String(row.session_id),
    role: row.role as DrawChallengeEntryRow["role"],
    result_id:
      row.result_id === null || row.result_id === undefined ? null : Number(row.result_id),
    result_mode:
      row.result_mode === null || row.result_mode === undefined
        ? null
        : (String(row.result_mode) as DrawChallengeEntryRow["result_mode"]),
    submission_request_id:
      row.submission_request_id === null || row.submission_request_id === undefined
        ? null
        : String(row.submission_request_id),
    accepted_at: Number(row.accepted_at),
    completed_at:
      row.completed_at === null || row.completed_at === undefined
        ? null
        : Number(row.completed_at),
  };
}

function normalizeDrawChallengeRecord(value: unknown): DrawChallengeRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  const challenge = raw.challenge as Record<string, unknown> | null | undefined;
  const creatorEntry = raw.creator_entry as Record<string, unknown> | null | undefined;
  const creatorResult = raw.creator_result as Record<string, unknown> | null | undefined;
  if (!challenge || !creatorEntry) {
    throw new Error("The Challenge record is incomplete.");
  }
  const normalizedChallenge = normalizeDrawChallenge(challenge);
  if (normalizedChallenge.challenge_kind === "source" && !creatorResult) {
    throw new Error("The source Challenge record is incomplete.");
  }
  const opponentEntry = raw.opponent_entry as Record<string, unknown> | null | undefined;
  const opponentResult = raw.opponent_result as Record<string, unknown> | null | undefined;
  return {
    challenge: normalizedChallenge,
    creatorEntry: normalizeDrawChallengeEntry(creatorEntry),
    opponentEntry: opponentEntry ? normalizeDrawChallengeEntry(opponentEntry) : null,
    creatorResult: creatorResult ? normalizeResult(creatorResult) : null,
    opponentResult: opponentResult ? normalizeResult(opponentResult) : null,
  };
}

function normalizeDrawChallengeHistoryEntry(
  row: Record<string, unknown>,
): DrawChallengeHistoryEntryRow {
  return {
    id: String(row.id),
    challenge_id: String(row.challenge_id),
    session_id: String(row.session_id),
    role: row.role as DrawChallengeHistoryEntryRow["role"],
    result_id:
      row.result_id === null || row.result_id === undefined ? null : Number(row.result_id),
  };
}

function normalizeDrawChallengeHistoryResult(
  row: Record<string, unknown>,
): DrawChallengeHistoryResultRow {
  return {
    id: Number(row.id),
    session_id: String(row.session_id),
    score: Number(row.score),
  };
}

function normalizeDrawChallengeHistoryRecord(value: unknown): DrawChallengeHistoryRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  const challenge = raw.challenge as Record<string, unknown> | null | undefined;
  const creatorEntry = raw.creator_entry as Record<string, unknown> | null | undefined;
  const creatorResult = raw.creator_result as Record<string, unknown> | null | undefined;
  if (!challenge || !creatorEntry) {
    throw new DatabaseValidationError("The Challenge history record is incomplete.");
  }
  const normalizedChallenge = normalizeDrawChallenge(challenge);
  if (normalizedChallenge.challenge_kind === "source" && !creatorResult) {
    throw new DatabaseValidationError("The source Challenge history record is incomplete.");
  }
  const opponentEntry = raw.opponent_entry as Record<string, unknown> | null | undefined;
  const opponentResult = raw.opponent_result as Record<string, unknown> | null | undefined;
  return {
    challenge: normalizedChallenge,
    creatorEntry: normalizeDrawChallengeHistoryEntry(creatorEntry),
    opponentEntry: opponentEntry ? normalizeDrawChallengeHistoryEntry(opponentEntry) : null,
    creatorResult: creatorResult ? normalizeDrawChallengeHistoryResult(creatorResult) : null,
    opponentResult: opponentResult ? normalizeDrawChallengeHistoryResult(opponentResult) : null,
  };
}

function normalizeGalleryResult(row: Record<string, unknown>): GalleryResultRow {
  if (!isGradeLabel(row.grade_label) || !isGradeConfigVersion(row.grade_config_version)) {
    throw new DatabaseValidationError("The Gallery result Grade provenance is unsupported.");
  }
  return {
    id: Number(row.id),
    date_key: row.date_key === null ? null : String(row.date_key),
    mode: row.mode as GameMode,
    pack_key: row.pack_key === null || row.pack_key === undefined ? null : String(row.pack_key),
    flag_code: String(row.flag_code),
    score: Number(row.score),
    grade_label: row.grade_label,
    grade_config_version: row.grade_config_version,
    gallery_hidden_at:
      row.gallery_hidden_at === null || row.gallery_hidden_at === undefined
        ? null
        : Number(row.gallery_hidden_at),
    created_at: Number(row.created_at),
  };
}

function normalizePracticeAttemptSummary(
  row: Record<string, unknown>,
): PracticeAttemptSummaryRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  if (!isGradeLabel(row.grade_label) || !isGradeConfigVersion(row.grade_config_version)) {
    throw new DatabaseValidationError("The Practice result Grade provenance is unsupported.");
  }
  return {
    id: Number(row.id),
    flag_code: String(row.flag_code),
    score: Number(row.score),
    grade_label: row.grade_label,
    grade_config_version: row.grade_config_version,
    algorithm_version: String(row.algorithm_version),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    score_breakdown: (row.score_breakdown as ScoreBreakdown | null | undefined) ?? null,
    drawing_timeline_available: row.drawing_timeline_available === true,
    created_at: Number(row.created_at),
  };
}

function normalizeGalleryExportResult(row: Record<string, unknown>): GalleryExportResultRow {
  return {
    ...normalizeGalleryResult(row),
    drawing_png_base64: String(row.drawing_png_base64),
  };
}

function normalizeRecallRun(row: Record<string, unknown>): RecallRunRow {
  const packContentVersion = nullableString(row.pack_content_version);
  assertPackContentVersion(packContentVersion);
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    date_key: row.date_key === null ? null : String(row.date_key),
    mode: row.mode as RecallPlayMode,
    pack_key: row.pack_key === null || row.pack_key === undefined ? null : String(row.pack_key),
    pack_content_version: packContentVersion,
    rules_version: String(row.rules_version),
    status: row.status as RecallRunStatus,
    current_round: Number(row.current_round),
    total_points: Number(row.total_points),
    rank: row.rank === null ? null : String(row.rank),
    streak: Number(row.streak),
    growth_steps_awarded: Number(row.growth_steps_awarded),
    growth_reason: row.growth_reason === null ? null : String(row.growth_reason),
    growth_processed_at:
      row.growth_processed_at === null ? null : Number(row.growth_processed_at),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
    completed_at: row.completed_at === null ? null : Number(row.completed_at),
  };
}

function normalizeRecallRound(row: Record<string, unknown>): RecallRoundRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  return {
    run_id: String(row.run_id),
    round_index: Number(row.round_index),
    flag_code: String(row.flag_code),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    difficulty: row.difficulty as RecallRoundRow["difficulty"],
    flash_ms: Number(row.flash_ms),
    multiplier: Number(row.multiplier) as RecallRoundRow["multiplier"],
    template_choices: row.template_choices as BuildTemplateId[],
    flash_started_at: row.flash_started_at === null ? null : Number(row.flash_started_at),
    flash_starts_at: row.flash_starts_at === null ? null : Number(row.flash_starts_at),
    flash_ends_at: row.flash_ends_at === null ? null : Number(row.flash_ends_at),
    selected_template_id:
      row.selected_template_id === null ? null : (String(row.selected_template_id) as BuildTemplateId),
    colors_by_region:
      (row.colors_by_region as Record<string, string> | null | undefined) ?? null,
    accuracy: row.accuracy === null ? null : Number(row.accuracy),
    memory_strength: row.memory_strength === null ? null : Number(row.memory_strength),
    base_points: row.base_points === null ? null : Number(row.base_points),
    final_points: row.final_points === null ? null : Number(row.final_points),
    response_ms: row.response_ms === null ? null : Number(row.response_ms),
    shape_correct: row.shape_correct === null ? null : row.shape_correct === true,
    submitted_at: row.submitted_at === null ? null : Number(row.submitted_at),
  };
}

function cloneRecallRound(row: RecallRoundRow): RecallRoundRow {
  return {
    ...row,
    template_choices: [...row.template_choices],
    colors_by_region: row.colors_by_region ? { ...row.colors_by_region } : null,
  };
}

function normalizeGrowthProgress(row: Record<string, unknown>): GrowthProgressRow {
  return {
    session_id: String(row.session_id),
    eligible_play_count: Number(row.eligible_play_count),
    total_growth_steps: Number(row.total_growth_steps ?? row.eligible_play_count ?? 0),
    growth_steps_since_unlock: Number(row.growth_steps_since_unlock),
    counted_date_key: row.counted_date_key === null ? null : String(row.counted_date_key),
    practice_steps_today: Number(row.practice_steps_today),
    archive_play_remainder: Number(row.archive_play_remainder ?? 0),
    archive_keys: Number(row.archive_keys ?? 0),
    starter_pack_granted: row.starter_pack_granted === true,
    rule_version: String(row.rule_version),
    updated_at: Number(row.updated_at),
  };
}

function normalizeGrowthClaim(row: Record<string, unknown>): GrowthClaimRow {
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    source_key: String(row.source_key),
    source_type: row.source_type as GrowthSourceType,
    candidate_keys: Array.isArray(row.candidate_keys)
      ? row.candidate_keys.map(String)
      : [],
    status: row.status as GrowthClaimRow["status"],
    selected_pack_key: row.selected_pack_key === null ? null : String(row.selected_pack_key),
    created_at: Number(row.created_at),
    claimed_at: row.claimed_at === null ? null : Number(row.claimed_at),
  };
}

function normalizeAccessGrant(row: Record<string, unknown>): AccessGrantRow {
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    entitlement_type: "growth_pack",
    entitlement_key: String(row.entitlement_key),
    source_type: row.source_type as AccessGrantRow["source_type"],
    source_key: String(row.source_key),
    granted_at: Number(row.granted_at),
    ends_at: row.ends_at === null ? null : Number(row.ends_at),
    revoked_at: row.revoked_at === null ? null : Number(row.revoked_at),
  };
}

function normalizeBuildRun(row: Record<string, unknown>): BuildRunRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  const packContentVersion = nullableString(row.pack_content_version);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  assertPackContentVersion(packContentVersion);
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    puzzle_id: String(row.puzzle_id),
    date_key: row.date_key === null ? null : String(row.date_key),
    mode: row.mode as BuildPlayMode,
    pack_key: row.pack_key === null || row.pack_key === undefined ? null : String(row.pack_key),
    flag_code: String(row.flag_code),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    pack_content_version: packContentVersion,
    rules_version: String(row.rules_version),
    status: row.status as BuildRunStatus,
    attempts_used: Number(row.attempts_used),
    growth_steps_awarded: Number(row.growth_steps_awarded),
    growth_reason: row.growth_reason === null ? null : String(row.growth_reason),
    growth_processed_at:
      row.growth_processed_at === null ? null : Number(row.growth_processed_at),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
    completed_at: row.completed_at === null ? null : Number(row.completed_at),
  };
}

function normalizeBuildAttempt(row: Record<string, unknown>): BuildAttemptRow {
  return {
    id: String(row.id),
    run_id: String(row.run_id),
    attempt_index: Number(row.attempt_index),
    template_id: String(row.template_id) as BuildTemplateId,
    colors_by_region: row.colors_by_region as Record<string, string>,
    score: Number(row.score),
    shape_correct: row.shape_correct === true,
    feedback: row.feedback as BuildAttemptFeedback[],
    submitted_at: Number(row.submitted_at),
  };
}

function normalizeBuildStatsRun(row: Record<string, unknown>): BuildStatsRunRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  const packContentVersion = nullableString(row.pack_content_version);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  assertPackContentVersion(packContentVersion);
  return {
    id: String(row.id),
    puzzle_id: String(row.puzzle_id),
    date_key: nullableString(row.date_key),
    mode: row.mode as BuildPlayMode,
    pack_key: nullableString(row.pack_key),
    flag_code: String(row.flag_code),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    pack_content_version: packContentVersion,
    rules_version: String(row.rules_version),
    status: row.status as BuildStatsRunRow["status"],
    attempts_used: Number(row.attempts_used),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
    completed_at:
      row.completed_at === null || row.completed_at === undefined
        ? Number.NaN
        : Number(row.completed_at),
  };
}

function normalizeTrainingGoal(row: Record<string, unknown>): TrainingGoalRow {
  const family = row.family;
  const scope = row.scope;
  const targetActiveDays = Number(row.target_active_days);
  const createdAt = Number(row.created_at);
  const updatedAt = Number(row.updated_at);
  if (
    !isTrainingGoalFamilyScope(family, scope) ||
    !isTrainingGoalTarget(targetActiveDays) ||
    row.rules_version !== TRAINING_GOAL_RULES_VERSION ||
    !Number.isSafeInteger(createdAt) ||
    createdAt < 0 ||
    Number.isNaN(new Date(createdAt).getTime()) ||
    !Number.isSafeInteger(updatedAt) ||
    updatedAt < createdAt ||
    Number.isNaN(new Date(updatedAt).getTime())
  ) {
    throw new DatabaseValidationError("The saved weekly training goal is invalid.");
  }
  return {
    session_id: String(row.session_id),
    family,
    scope: scope as TrainingGoalScope,
    target_active_days: targetActiveDays,
    rules_version: TRAINING_GOAL_RULES_VERSION,
    created_at: createdAt,
    updated_at: updatedAt,
  };
}

function buildStatsRunFromBuildRun(row: BuildRunRow): BuildStatsRunRow {
  if (row.status === "active" || row.completed_at === null) {
    throw new DatabaseValidationError("Build Stats can only read completed Build runs.");
  }
  return {
    id: row.id,
    puzzle_id: row.puzzle_id,
    date_key: row.date_key,
    mode: row.mode,
    pack_key: row.pack_key,
    flag_code: row.flag_code,
    flag_model_version: row.flag_model_version ?? null,
    canonical_asset_hash: row.canonical_asset_hash ?? null,
    pack_content_version: row.pack_content_version ?? null,
    rules_version: row.rules_version,
    status: row.status,
    attempts_used: row.attempts_used,
    created_at: row.created_at,
    updated_at: row.updated_at,
    completed_at: row.completed_at,
  };
}

function cloneBuildAttempt(row: BuildAttemptRow): BuildAttemptRow {
  return {
    ...row,
    colors_by_region: { ...row.colors_by_region },
    feedback: row.feedback.map((item) => ({ ...item })),
  };
}

function normalizePackProgress(row: Record<string, unknown>): PackProgressRow {
  return {
    session_id: String(row.session_id),
    pack_key: String(row.pack_key),
    flag_code: String(row.flag_code),
    best_score: Number(row.best_score),
    sticker_earned_at:
      row.sticker_earned_at === null || row.sticker_earned_at === undefined
        ? null
        : Number(row.sticker_earned_at),
    latest_activity: row.latest_activity as PackActivity,
    latest_source_key: String(row.latest_source_key),
    updated_at: Number(row.updated_at),
  };
}

function normalizeArchiveUnlock(row: Record<string, unknown>): ArchiveUnlockRow {
  const flagModelVersion = nullableString(row.flag_model_version);
  const canonicalAssetHash = nullableString(row.canonical_asset_hash);
  assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
  return {
    id: String(row.id),
    session_id: String(row.session_id),
    date_key: String(row.date_key),
    flag_code: String(row.flag_code),
    flag_model_version: flagModelVersion,
    canonical_asset_hash: canonicalAssetHash,
    request_id: String(row.request_id),
    result_id:
      row.result_id === null || row.result_id === undefined ? null : Number(row.result_id),
    unlocked_at: Number(row.unlocked_at),
    completed_at:
      row.completed_at === null || row.completed_at === undefined
        ? null
        : Number(row.completed_at),
  };
}

type BountyAccountDataSummary = AccountDataSummary & {
  results: AccountDataSummary["results"] & { bounty: number };
  bountyClaims: number;
  bountyRewards: number;
  bountyAccessGrants: number;
};

type BountyAccountMergeConflicts = AccountMergeConflicts & {
  bountyClaims: number;
  bountyRewards: number;
};

function emptyAccountDataSummary(): BountyAccountDataSummary {
  return {
    results: {
      total: 0,
      daily: 0,
      practice: 0,
      packs: 0,
      archive: 0,
      challenge: 0,
      bounty: 0,
    },
    recallRuns: 0,
    buildRuns: 0,
    packFlags: 0,
    stickers: 0,
    trophies: 0,
    eligiblePlays: 0,
    totalGrowthSteps: 0,
    archiveKeys: 0,
    pendingRewards: 0,
    accessGrants: 0,
    archiveDays: 0,
    completedArchiveDays: 0,
    trainingGoals: 0,
    bountyClaims: 0,
    bountyRewards: 0,
    bountyAccessGrants: 0,
  };
}

function normalizeAccountSummary(value: unknown): AccountDataSummary {
  const raw = (value ?? {}) as Record<string, unknown>;
  const results = (raw.results ?? {}) as Record<string, unknown>;
  return {
    results: {
      total: Number(results.total ?? 0),
      daily: Number(results.daily ?? 0),
      practice: Number(results.practice ?? 0),
      packs: Number(results.packs ?? 0),
      archive: Number(results.archive ?? 0),
      challenge: Number(results.challenge ?? 0),
      bounty: Number(results.bounty ?? 0),
    },
    recallRuns: Number(raw.recallRuns ?? raw.recall_runs ?? 0),
    buildRuns: Number(raw.buildRuns ?? raw.build_runs ?? 0),
    packFlags: Number(raw.packFlags ?? raw.pack_flags ?? 0),
    stickers: Number(raw.stickers ?? 0),
    trophies: Number(raw.trophies ?? 0),
    eligiblePlays: Number(raw.eligiblePlays ?? raw.eligible_plays ?? 0),
    totalGrowthSteps: Number(raw.totalGrowthSteps ?? raw.total_growth_steps ?? 0),
    archiveKeys: Number(raw.archiveKeys ?? raw.archive_keys ?? 0),
    pendingRewards: Number(raw.pendingRewards ?? raw.pending_rewards ?? 0),
    accessGrants: Number(raw.accessGrants ?? raw.access_grants ?? 0),
    archiveDays: Number(raw.archiveDays ?? raw.archive_days ?? 0),
    completedArchiveDays: Number(raw.completedArchiveDays ?? raw.completed_archive_days ?? 0),
    trainingGoals: Number(raw.trainingGoals ?? raw.training_goals ?? 0),
    bountyClaims: Number(raw.bountyClaims ?? raw.bounty_claims ?? 0),
    bountyRewards: Number(raw.bountyRewards ?? raw.bounty_rewards ?? 0),
    bountyAccessGrants: Number(
      raw.bountyAccessGrants ?? raw.bounty_access_grants ?? 0,
    ),
  };
}

function sanitizeBountySourceKeysForExport(
  data: Record<string, unknown>,
): Record<string, unknown> {
  const sanitizeRows = (value: unknown) => {
    if (!Array.isArray(value)) return value;
    return value.map((entry) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return entry;
      const row = entry as Record<string, unknown>;
      const sourceKey = typeof row.source_key === "string" ? row.source_key : "";
      if (row.source_type !== "bounty" && !sourceKey.startsWith("bounty:")) return row;
      const { source_key: _sourceKey, ...safe } = row;
      return safe;
    });
  };
  return {
    ...data,
    growthClaims: sanitizeRows(data.growthClaims),
    accessGrants: sanitizeRows(data.accessGrants),
  };
}

function normalizeAccountConflicts(value: unknown): AccountMergeConflicts {
  const raw = (value ?? {}) as Record<string, unknown>;
  const conflicts = {
    dailyResults: Number(raw.dailyResults ?? raw.daily_results ?? 0),
    archiveResults: Number(raw.archiveResults ?? raw.archive_results ?? 0),
    dailyRecallRuns: Number(raw.dailyRecallRuns ?? raw.daily_recall_runs ?? 0),
    archiveRecallRuns: Number(raw.archiveRecallRuns ?? raw.archive_recall_runs ?? 0),
    dailyBuildRuns: Number(raw.dailyBuildRuns ?? raw.daily_build_runs ?? 0),
    archiveBuildRuns: Number(raw.archiveBuildRuns ?? raw.archive_build_runs ?? 0),
    packFlags: Number(raw.packFlags ?? raw.pack_flags ?? 0),
    accessGrants: Number(raw.accessGrants ?? raw.access_grants ?? 0),
    archiveDays: Number(raw.archiveDays ?? raw.archive_days ?? 0),
    publicProfile: Number(raw.publicProfile ?? raw.public_profile ?? 0),
    trainingGoals: Number(raw.trainingGoals ?? raw.training_goals ?? 0),
    bountyClaims: Number(raw.bountyClaims ?? raw.bounty_claims ?? 0),
    bountyRewards: Number(raw.bountyRewards ?? raw.bounty_rewards ?? 0),
    total: 0,
  } satisfies BountyAccountMergeConflicts;
  conflicts.total = Number(
    raw.total ??
      Object.entries(conflicts)
        .filter(([key]) => key !== "total")
        .reduce((sum, [, count]) => sum + count, 0),
  );
  return conflicts;
}

function normalizeAccount(row: Record<string, unknown>): AccountRow {
  return {
    id: String(row.id),
    owner_session_id: String(row.owner_session_id),
    recovery_code_hash: String(row.recovery_code_hash),
    recovery_code_hint: String(row.recovery_code_hint),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
  };
}

function normalizeAccountOAuthIdentity(value: unknown): AccountOAuthIdentityRow {
  const row = (value ?? {}) as Record<string, unknown>;
  if (row.provider !== "google" && row.provider !== "apple") {
    throw new DatabaseValidationError("The OAuth account identity provider is invalid.");
  }
  return {
    account_id: String(row.account_id),
    provider: row.provider,
    subject_hash: String(row.subject_hash),
    linked_at: Number(row.linked_at),
  };
}

function normalizeAccountPasswordCredential(value: unknown): AccountPasswordCredentialRow {
  const row = (value ?? {}) as Record<string, unknown>;
  return {
    account_id: String(row.account_id),
    login_identifier: String(row.login_identifier),
    login_identifier_normalized: String(row.login_identifier_normalized),
    password_hash: String(row.password_hash),
    created_at: Number(row.created_at),
    updated_at: Number(row.updated_at),
  };
}

function normalizePublicProfile(value: unknown): PublicProfileRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  const profile = (raw.profile ?? raw) as Record<string, unknown>;
  const displayName = String(raw.display_name ?? raw.displayName ?? "");
  if (displayName.length < 3 || displayName.length > 20) {
    throw new Error("Public Profile data was invalid.");
  }
  return {
    profile: normalizePublicProfileRow(profile),
    display_name: displayName,
  };
}

function normalizePublicProfileRow(value: unknown): PublicProfileRow {
  const profile = (value ?? {}) as Record<string, unknown>;
  const publicKey = String(profile.public_key ?? profile.publicKey ?? "");
  if (!/^[A-Za-z0-9_-]{22}$/.test(publicKey)) {
    throw new Error("Public Profile data was invalid.");
  }
  return {
    owner_session_id: String(profile.owner_session_id ?? profile.ownerSessionId ?? ""),
    public_key: publicKey,
    enabled: profile.enabled === true,
    revision: Number(profile.revision),
    created_at: Number(profile.created_at ?? profile.createdAt),
    published_at:
      profile.published_at === null || profile.published_at === undefined
        ? null
        : Number(profile.published_at ?? profile.publishedAt),
    updated_at: Number(profile.updated_at ?? profile.updatedAt),
  };
}

function normalizeFriendInvite(row: Record<string, unknown>): FriendInviteRow {
  return {
    id: String(row.id),
    owner_session_id: String(row.owner_session_id),
    token_hash: String(row.token_hash),
    request_id: String(row.request_id),
    request_action: row.request_action as FriendInviteRow["request_action"],
    status: row.status as FriendInviteRow["status"],
    created_at: Number(row.created_at),
    expires_at: Number(row.expires_at),
    revoked_at:
      row.revoked_at === null || row.revoked_at === undefined
        ? null
        : Number(row.revoked_at),
  };
}

function normalizeFriendConnection(row: Record<string, unknown>): FriendConnectionRow {
  return {
    id: String(row.id),
    invite_id: String(row.invite_id),
    inviter_session_id: String(row.inviter_session_id),
    invitee_session_id: String(row.invitee_session_id),
    accept_request_id: String(row.accept_request_id),
    accepted_at: Number(row.accepted_at),
  };
}

function normalizeFriendConnectionSummary(value: unknown): FriendConnectionSummaryRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  const connection = raw.connection as Record<string, unknown> | null | undefined;
  if (!connection) throw new DatabaseValidationError("The Friend connection projection is incomplete.");
  return {
    connection: normalizeFriendConnection(connection),
    role: raw.role as FriendConnectionSummaryRow["role"],
    other_session_id: String(raw.other_session_id),
    public_display_name:
      raw.public_display_name === null || raw.public_display_name === undefined
        ? null
        : String(raw.public_display_name),
    shared_challenges: Number(raw.shared_challenges ?? 0),
    shared_days: Number(raw.shared_days ?? 0),
    shared_date_keys: Array.isArray(raw.shared_date_keys)
      ? raw.shared_date_keys.map(String)
      : [],
    last_shared_at:
      raw.last_shared_at === null || raw.last_shared_at === undefined
        ? null
        : Number(raw.last_shared_at),
  };
}

function normalizeSocialSafetySubject(value: unknown): SocialSafetySubjectRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  const sources = Array.isArray(raw.sources) ? raw.sources : [];
  if (!sources.every((source) => source === "friend" || source === "league")) {
    throw new DatabaseValidationError("The Social Safety subject sources are invalid.");
  }
  return {
    subject_session_id: String(raw.subject_session_id),
    display_name_snapshot: String(raw.display_name_snapshot || "Vexle player"),
    sources: [...new Set(sources)] as SocialSafetySource[],
  };
}

function normalizeSocialBlock(value: unknown): SocialBlockRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    blocker_session_id: String(raw.blocker_session_id),
    subject_session_id: String(raw.subject_session_id),
    display_name_snapshot: String(raw.display_name_snapshot || "Vexle player"),
    status: raw.status as SocialBlockRow["status"],
    created_at: Number(raw.created_at),
    updated_at: Number(raw.updated_at),
    revoked_at:
      raw.revoked_at === null || raw.revoked_at === undefined
        ? null
        : Number(raw.revoked_at),
  };
}

function normalizeSocialReport(value: unknown): SocialReportRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    reporter_session_id: String(raw.reporter_session_id),
    subject_session_id: String(raw.subject_session_id),
    source: raw.source as SocialSafetySource,
    display_name_snapshot: String(raw.display_name_snapshot || "Vexle player"),
    reason: raw.reason as SocialReportReason,
    note: raw.note === null || raw.note === undefined ? null : String(raw.note),
    status: "received",
    created_at: Number(raw.created_at),
  };
}

function normalizePrivateLeague(value: unknown): PrivateLeagueRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    owner_session_id:
      raw.owner_session_id === null || raw.owner_session_id === undefined
        ? null
        : String(raw.owner_session_id),
    name: String(raw.name),
    join_policy: raw.join_policy as PrivateLeagueRow["join_policy"],
    max_members: Number(raw.max_members) as 25,
    status: raw.status as PrivateLeagueRow["status"],
    invite_token_hash: String(raw.invite_token_hash),
    invite_request_id: String(raw.invite_request_id),
    created_at: Number(raw.created_at),
    updated_at: Number(raw.updated_at),
    closed_at:
      raw.closed_at === null || raw.closed_at === undefined
        ? null
        : Number(raw.closed_at),
  };
}

function normalizePrivateLeagueMember(value: unknown): PrivateLeagueMemberRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    league_id: String(raw.league_id),
    session_id:
      raw.session_id === null || raw.session_id === undefined
        ? null
        : String(raw.session_id),
    role: raw.role as PrivateLeagueMemberRow["role"],
    status: raw.status as PrivateLeagueMemberRow["status"],
    display_name_snapshot: String(raw.display_name_snapshot),
    requested_at: Number(raw.requested_at),
    joined_at:
      raw.joined_at === null || raw.joined_at === undefined
        ? null
        : Number(raw.joined_at),
    decided_at:
      raw.decided_at === null || raw.decided_at === undefined
        ? null
        : Number(raw.decided_at),
    exited_at:
      raw.exited_at === null || raw.exited_at === undefined
        ? null
        : Number(raw.exited_at),
  };
}

function normalizePrivateLeagueSummary(value: unknown): PrivateLeagueSummaryRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    league: normalizePrivateLeague(raw.league),
    viewer: normalizePrivateLeagueMember(raw.viewer),
    active_count: Number(raw.active_count ?? 0),
    pending_count: Number(raw.pending_count ?? 0),
  };
}

function normalizePrivateLeagueInvite(value: unknown): PrivateLeagueInviteRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    league: normalizePrivateLeague(raw.league),
    owner: normalizePrivateLeagueMember(raw.owner),
    active_count: Number(raw.active_count ?? 0),
    pending_count: Number(raw.pending_count ?? 0),
  };
}

function normalizePrivateLeagueDailyResult(value: unknown): PrivateLeagueDailyResultRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    member_id: String(raw.member_id),
    session_id: String(raw.session_id),
    date_key: String(raw.date_key),
    score: Number(raw.score),
    algorithm_version: String(raw.algorithm_version),
    flag_model_version:
      raw.flag_model_version === null || raw.flag_model_version === undefined
        ? null
        : String(raw.flag_model_version),
    canonical_asset_hash:
      raw.canonical_asset_hash === null || raw.canonical_asset_hash === undefined
        ? null
        : String(raw.canonical_asset_hash),
    created_at: Number(raw.created_at),
  };
}

function normalizePrivateLeagueDailySnapshot(
  value: unknown,
): PrivateLeagueDailySnapshotRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    league_id: String(raw.league_id),
    member_id: String(raw.member_id),
    date_key: String(raw.date_key),
    score: Number(raw.score),
    algorithm_version: String(raw.algorithm_version),
    flag_model_version:
      raw.flag_model_version === null || raw.flag_model_version === undefined
        ? null
        : String(raw.flag_model_version),
    canonical_asset_hash:
      raw.canonical_asset_hash === null || raw.canonical_asset_hash === undefined
        ? null
        : String(raw.canonical_asset_hash),
    created_at: Number(raw.created_at),
    captured_at: Number(raw.captured_at),
  };
}

function normalizePrivateLeagueMutation(value: unknown): PrivateLeagueMutationRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    league: normalizePrivateLeague(raw.league),
    member: raw.member ? normalizePrivateLeagueMember(raw.member) : null,
    deduplicated: raw.deduplicated === true,
  };
}

function normalizePartyLobby(value: unknown): PartyLobbyRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  const classicPool = partyClassicsPoolSnapshot();
  const rawFlagCodes = Array.isArray(raw.pool_flag_codes)
    ? raw.pool_flag_codes.map(String)
    : [...classicPool.flagCodes];
  return {
    id: String(raw.id),
    host_player_id: String(raw.host_player_id),
    rules_version: raw.rules_version as PartyLobbyRow["rules_version"],
    mode: raw.mode as PartyLobbyRow["mode"],
    recall_difficulty:
      raw.recall_difficulty === null || raw.recall_difficulty === undefined
        ? null
        : raw.recall_difficulty as PartyLobbyRow["recall_difficulty"],
    pool_rules_version:
      (raw.pool_rules_version as PartyLobbyRow["pool_rules_version"] | undefined) ??
      classicPool.rulesVersion,
    pool_type:
      (raw.pool_type as PartyLobbyRow["pool_type"] | undefined) ?? classicPool.type,
    pool_version: String(raw.pool_version ?? classicPool.contentVersion),
    pool_key:
      raw.pool_key === null || raw.pool_key === undefined ? null : String(raw.pool_key),
    pool_event_key:
      raw.pool_event_key === null || raw.pool_event_key === undefined
        ? null
        : String(raw.pool_event_key),
    pool_title: String(raw.pool_title ?? classicPool.title),
    pool_flag_codes: rawFlagCodes,
    pool_digest: String(raw.pool_digest ?? classicPool.digest),
    invite_token_hash: String(raw.invite_token_hash),
    room_code_hash: String(raw.room_code_hash),
    create_request_id: String(raw.create_request_id),
    status: raw.status as PartyLobbyRow["status"],
    max_players: Number(raw.max_players) as 4 | 6,
    max_rounds: Number(raw.max_rounds) as 4 | 10,
    current_round: Number(raw.current_round),
    server_sequence: Number(raw.server_sequence),
    created_at: Number(raw.created_at),
    updated_at: Number(raw.updated_at),
    expires_at: Number(raw.expires_at),
    completed_at:
      raw.completed_at === null || raw.completed_at === undefined
        ? null
        : Number(raw.completed_at),
    closed_at:
      raw.closed_at === null || raw.closed_at === undefined
        ? null
        : Number(raw.closed_at),
  };
}

function partyPoolSnapshotFromLobby(lobby: PartyLobbyRow): PartyPoolSnapshot {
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

function applyPartyPoolSnapshot(lobby: PartyLobbyRow, pool: PartyPoolSnapshot) {
  validatePartyPoolSnapshot(pool);
  lobby.pool_rules_version = pool.rulesVersion;
  lobby.pool_type = pool.type;
  lobby.pool_version = pool.contentVersion;
  lobby.pool_key = pool.packKey;
  lobby.pool_event_key = pool.eventKey;
  lobby.pool_title = pool.title;
  lobby.pool_flag_codes = [...pool.flagCodes];
  lobby.pool_digest = pool.digest;
}

function normalizePartyPlayer(value: unknown): PartyPlayerRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    lobby_id: String(raw.lobby_id),
    session_id:
      raw.session_id === null || raw.session_id === undefined
        ? null
        : String(raw.session_id),
    display_name: String(raw.display_name),
    display_name_key: String(raw.display_name_key),
    role: raw.role as PartyPlayerRow["role"],
    status: raw.status as PartyPlayerRow["status"],
    ready: raw.ready === true,
    health: Number(raw.health),
    points: Number(raw.points),
    spy_escapes: Number(raw.spy_escapes ?? 0),
    correct_spy_votes: Number(raw.correct_spy_votes ?? 0),
    join_order: Number(raw.join_order),
    last_round_score:
      raw.last_round_score === null || raw.last_round_score === undefined
        ? null
        : Number(raw.last_round_score),
    last_seen_at: Number(raw.last_seen_at),
    joined_at: Number(raw.joined_at),
    left_at:
      raw.left_at === null || raw.left_at === undefined ? null : Number(raw.left_at),
    eliminated_at:
      raw.eliminated_at === null || raw.eliminated_at === undefined
        ? null
        : Number(raw.eliminated_at),
  };
}

function normalizePartyRound(value: unknown): PartyRoundRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    lobby_id: String(raw.lobby_id),
    round_index: Number(raw.round_index),
    flag_code: String(raw.flag_code),
    flag_model_version: String(raw.flag_model_version),
    canonical_asset_hash: String(raw.canonical_asset_hash),
    algorithm_version: String(raw.algorithm_version),
    submission_nonce_hash: String(raw.submission_nonce_hash),
    status: raw.status as PartyRoundRow["status"],
    starts_at: Number(raw.starts_at),
    locks_at: Number(raw.locks_at),
    flash_starts_at:
      raw.flash_starts_at === null || raw.flash_starts_at === undefined
        ? null
        : Number(raw.flash_starts_at),
    flash_ends_at:
      raw.flash_ends_at === null || raw.flash_ends_at === undefined
        ? null
        : Number(raw.flash_ends_at),
    spy_player_id:
      raw.spy_player_id === null || raw.spy_player_id === undefined
        ? null
        : String(raw.spy_player_id),
    spy_prepare_ends_at:
      raw.spy_prepare_ends_at === null || raw.spy_prepare_ends_at === undefined
        ? null
        : Number(raw.spy_prepare_ends_at),
    spy_briefing_starts_at:
      raw.spy_briefing_starts_at === null || raw.spy_briefing_starts_at === undefined
        ? null
        : Number(raw.spy_briefing_starts_at),
    spy_briefing_ends_at:
      raw.spy_briefing_ends_at === null || raw.spy_briefing_ends_at === undefined
        ? null
        : Number(raw.spy_briefing_ends_at),
    spy_voting_starts_at:
      raw.spy_voting_starts_at === null || raw.spy_voting_starts_at === undefined
        ? null
        : Number(raw.spy_voting_starts_at),
    spy_voting_ends_at:
      raw.spy_voting_ends_at === null || raw.spy_voting_ends_at === undefined
        ? null
        : Number(raw.spy_voting_ends_at),
    spy_caught:
      raw.spy_caught === null || raw.spy_caught === undefined
        ? null
        : raw.spy_caught === true,
    spy_operative_votes:
      raw.spy_operative_votes === null || raw.spy_operative_votes === undefined
        ? null
        : Number(raw.spy_operative_votes),
    locked_at:
      raw.locked_at === null || raw.locked_at === undefined
        ? null
        : Number(raw.locked_at),
    highest_score:
      raw.highest_score === null || raw.highest_score === undefined
        ? null
        : Number(raw.highest_score),
    created_at: Number(raw.created_at),
  };
}

function normalizePartyDraft(value: unknown): PartyDraftRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    round_id: String(raw.round_id),
    player_id: String(raw.player_id),
    drawing_png_base64: String(raw.drawing_png_base64),
    drawing_timeline: raw.drawing_timeline as DrawingTimeline,
    updated_at: Number(raw.updated_at),
  };
}

function normalizePartySubmission(value: unknown): PartySubmissionRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    id: String(raw.id),
    round_id: String(raw.round_id),
    player_id: String(raw.player_id),
    request_id: String(raw.request_id),
    drawing_png_base64:
      raw.drawing_png_base64 === null || raw.drawing_png_base64 === undefined
        ? null
        : String(raw.drawing_png_base64),
    drawing_timeline:
      raw.drawing_timeline === null || raw.drawing_timeline === undefined
        ? null
        : raw.drawing_timeline as DrawingTimeline,
    score: Number(raw.score),
    damage: Number(raw.damage),
    placement: Number(raw.placement),
    submitted_at:
      raw.submitted_at === null || raw.submitted_at === undefined
        ? null
        : Number(raw.submitted_at),
  };
}

function normalizePartySpyRegion(value: unknown): PartySpyRegionRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    round_id: String(raw.round_id),
    player_id: String(raw.player_id),
    turn_index: Number(raw.turn_index),
    region_index: Number(raw.region_index),
    starts_at: Number(raw.starts_at),
    locks_at: Number(raw.locks_at),
    request_id:
      raw.request_id === null || raw.request_id === undefined
        ? null
        : String(raw.request_id),
    drawing_png_base64:
      raw.drawing_png_base64 === null || raw.drawing_png_base64 === undefined
        ? null
        : String(raw.drawing_png_base64),
    drawing_timeline:
      raw.drawing_timeline === null || raw.drawing_timeline === undefined
        ? null
        : raw.drawing_timeline as DrawingTimeline,
    submitted_at:
      raw.submitted_at === null || raw.submitted_at === undefined
        ? null
        : Number(raw.submitted_at),
    timed_out_at:
      raw.timed_out_at === null || raw.timed_out_at === undefined
        ? null
        : Number(raw.timed_out_at),
  };
}

function normalizePartySpyVote(value: unknown): PartySpyVoteRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    round_id: String(raw.round_id),
    voter_player_id: String(raw.voter_player_id),
    target_player_id: String(raw.target_player_id),
    request_id: String(raw.request_id),
    created_at: Number(raw.created_at),
  };
}

function normalizePartyState(value: unknown): PartyStateRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  if (!raw.lobby || !raw.viewer || !Array.isArray(raw.players)) {
    throw new DatabaseValidationError("The Party state projection is incomplete.");
  }
  return {
    lobby: normalizePartyLobby(raw.lobby),
    viewer: normalizePartyPlayer(raw.viewer),
    players: raw.players.map(normalizePartyPlayer),
    round: raw.round ? normalizePartyRound(raw.round) : null,
    draft: raw.draft ? normalizePartyDraft(raw.draft) : null,
    submissions: Array.isArray(raw.submissions)
      ? raw.submissions.map(normalizePartySubmission)
      : [],
    spyRegions: Array.isArray(raw.spy_regions)
      ? raw.spy_regions.map(normalizePartySpyRegion)
      : [],
    spyVotes: Array.isArray(raw.spy_votes)
      ? raw.spy_votes.map(normalizePartySpyVote)
      : [],
  };
}

function normalizePartyMutation(value: unknown): PartyMutationRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return { ...normalizePartyState(raw), deduplicated: raw.deduplicated === true };
}

function normalizePartyInvite(value: unknown): PartyInviteRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    lobby: normalizePartyLobby(raw.lobby),
    host: normalizePartyPlayer(raw.host),
    active_count: Number(raw.active_count ?? 0),
  };
}

function normalizePartyEvent(value: unknown): PartyEventRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    eventId: String(raw.event_id ?? raw.eventId),
    lobbyId: String(raw.lobby_id ?? raw.lobbyId),
    serverSequence: Number(raw.server_sequence ?? raw.serverSequence),
    server_time: Number(raw.server_time),
    type: raw.type as PartyEventRow["type"],
    payload:
      raw.payload && typeof raw.payload === "object" && !Array.isArray(raw.payload)
        ? raw.payload as PartyEventRow["payload"]
        : {},
  };
}

function normalizePartyRecapConsent(value: unknown): PartyRecapConsentRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    lobby_id: String(raw.lobby_id),
    player_id: String(raw.player_id),
    status: raw.status as PartyRecapConsentRow["status"],
    consented_at:
      raw.consented_at === null || raw.consented_at === undefined
        ? null
        : Number(raw.consented_at),
    withdrawn_at:
      raw.withdrawn_at === null || raw.withdrawn_at === undefined
        ? null
        : Number(raw.withdrawn_at),
    updated_at: Number(raw.updated_at),
  };
}

function normalizePartyRecapPublication(value: unknown): PartyRecapPublicationRow {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    lobby_id: String(raw.lobby_id),
    token_hash: String(raw.token_hash),
    status: raw.status as PartyRecapPublicationRow["status"],
    published_by_player_id: String(raw.published_by_player_id),
    publish_request_id: String(raw.publish_request_id),
    published_at: Number(raw.published_at),
    expires_at: Number(raw.expires_at),
    revoked_at:
      raw.revoked_at === null || raw.revoked_at === undefined
        ? null
        : Number(raw.revoked_at),
    revision: Number(raw.revision),
  };
}

function normalizePartyRecap(value: unknown): PartyRecapRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  if (!raw.lobby || !Array.isArray(raw.players) || !Array.isArray(raw.rounds)) {
    throw new DatabaseValidationError("The Party recap projection is incomplete.");
  }
  return {
    lobby: normalizePartyLobby(raw.lobby),
    viewer: raw.viewer ? normalizePartyPlayer(raw.viewer) : null,
    players: raw.players.map(normalizePartyPlayer),
    rounds: raw.rounds.map(normalizePartyRound),
    submissions: Array.isArray(raw.submissions)
      ? raw.submissions.map(normalizePartySubmission)
      : [],
    spyRegions: Array.isArray(raw.spy_regions)
      ? raw.spy_regions.map(normalizePartySpyRegion)
      : [],
    consents: Array.isArray(raw.consents)
      ? raw.consents.map(normalizePartyRecapConsent)
      : [],
    publication: raw.publication
      ? normalizePartyRecapPublication(raw.publication)
      : null,
  };
}

function normalizePartyRecapMutation(value: unknown): PartyRecapMutationRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return { ...normalizePartyRecap(raw), deduplicated: raw.deduplicated === true };
}

function normalizeAccountPreview(value: unknown): AccountMergePreviewRecord {
  const raw = (value ?? {}) as Record<string, unknown>;
  return {
    account: normalizeAccount((raw.account ?? {}) as Record<string, unknown>),
    source: normalizeAccountSummary(raw.source),
    destination: normalizeAccountSummary(raw.destination),
    combined: normalizeAccountSummary(raw.combined),
    conflicts: normalizeAccountConflicts(raw.conflicts),
  };
}

function trainingGoalKey(
  sessionId: string,
  family: TrainingGoalFamily,
  scope: TrainingGoalScope,
) {
  return `${sessionId}:${family}:${scope}`;
}

export class SupabaseDatabase implements VexleDatabase {
  constructor(private readonly client: SupabaseClient) {}

  private async resultGradeSnapshots(
    sessionId: string,
    resultIds: readonly number[],
  ) {
    if (resultIds.length === 0) {
      return new Map<number, { grade_label: GradeLabel; grade_config_version: string }>();
    }
    const response = await this.client.rpc("get_result_grade_snapshots_v1", {
      p_session_id: sessionId,
      p_result_ids: [...resultIds],
    });
    assertNoError(response.error);
    const rows = Array.isArray(response.data) ? response.data : [];
    const snapshots = new Map<number, { grade_label: GradeLabel; grade_config_version: string }>();
    for (const value of rows) {
      const row = value as Record<string, unknown>;
      const id = Number(row.id);
      if (!Number.isSafeInteger(id) || !isGradeLabel(row.grade_label) || !isGradeConfigVersion(row.grade_config_version)) {
        throw new DatabaseValidationError("A result Grade snapshot is invalid.");
      }
      snapshots.set(id, {
        grade_label: row.grade_label,
        grade_config_version: row.grade_config_version,
      });
    }
    if (snapshots.size !== new Set(resultIds).size) {
      throw new DatabaseValidationError("A result Grade snapshot is unavailable.");
    }
    return snapshots;
  }

  private async hydrateGrowthAward(
    sessionId: string,
    row: Record<string, unknown>,
    deduplicated = false,
  ): Promise<GrowthAwardRow> {
    const [progress, claimResponse] = await Promise.all([
      this.getGrowthProgress(sessionId),
      row.claim_id
        ? this.client
            .from("growth_reward_claims")
            .select("*")
            .eq("id", String(row.claim_id))
            .eq("session_id", sessionId)
            .limit(1)
            .maybeSingle()
        : Promise.resolve({ data: null, error: null }),
    ]);
    assertNoError(claimResponse.error);
    if (!progress) throw new Error("Growth progress was not returned.");
    return {
      counted: Number(row.awarded_steps) > 0,
      awarded_steps: Number(row.awarded_steps),
      reason: String(row.reason),
      chance_basis_points:
        row.chance_basis_points === null ? null : Number(row.chance_basis_points),
      roll_basis_points:
        row.roll_basis_points === null ? null : Number(row.roll_basis_points),
      unlock_triggered: row.unlock_triggered === true,
      trigger_reason:
        row.trigger_reason === null
          ? null
          : (String(row.trigger_reason) as GrowthAwardRow["trigger_reason"]),
      starter_pack_key:
        row.starter_pack_key === null ? null : String(row.starter_pack_key),
      archive_keys_earned: Number(row.archive_keys_earned ?? 0),
      claim: claimResponse.data
        ? normalizeGrowthClaim(claimResponse.data as Record<string, unknown>)
        : null,
      deduplicated: deduplicated || row.deduplicated === true,
      progress,
    };
  }

  async ensureSession(sessionId: string, now: number, knownNew = false) {
    const insertedPromise = this.client.from("anonymous_sessions").upsert(
      { id: sessionId, created_at: now, last_seen_at: now },
      { onConflict: "id", ignoreDuplicates: true },
    );
    if (knownNew) {
      const inserted = await insertedPromise;
      assertNoError(inserted.error);
      return;
    }
    const [inserted, updated] = await Promise.all([
      insertedPromise,
      this.client
        .from("anonymous_sessions")
        .update({ last_seen_at: now })
        .eq("id", sessionId),
    ]);
    assertNoError(inserted.error);
    assertNoError(updated.error);
  }

  async resolveSessionId(sessionId: string) {
    const response = await this.client.rpc("resolve_account_session", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    return response.data ? String(response.data) : sessionId;
  }

  async getAccountBySession(sessionId: string) {
    const response = await this.client.rpc("get_account_context", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw || !raw.account) return undefined;
    const session = (raw.session ?? {}) as Record<string, unknown>;
    return {
      account: normalizeAccount(raw.account as Record<string, unknown>),
      session: {
        account_id: String(session.account_id),
        session_id: String(session.session_id),
        device_key: String(session.device_key),
        linked_at: Number(session.linked_at),
        migrated_at: Number(session.migrated_at),
      },
      linkedDevices: Number(raw.linked_devices ?? 1),
    };
  }

  async createRecoveryAccount(input: {
    accountId: string;
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    const response = await this.client.rpc("create_recovery_account", {
      p_account_id: input.accountId,
      p_session_id: input.sessionId,
      p_recovery_code_hash: input.recoveryCodeHash,
      p_recovery_code_hint: input.recoveryCodeHint,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("Recovery account was not returned.");
    return normalizeAccount(raw);
  }

  async registerPasswordAccount(input: {
    accountId: string;
    sessionId: string;
    loginIdentifier: string;
    loginIdentifierNormalized: string;
    passwordHash: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    const response = await this.client.rpc("register_password_account_v2", {
      p_account_id: input.accountId,
      p_session_id: input.sessionId,
      p_login_identifier: input.loginIdentifier,
      p_login_identifier_normalized: input.loginIdentifierNormalized,
      p_password_hash: input.passwordHash,
      p_recovery_code_hash: input.recoveryCodeHash,
      p_recovery_code_hint: input.recoveryCodeHint,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    if (!raw.account || !raw.credential) throw new Error("Password account was not returned.");
    return {
      account: normalizeAccount(raw.account as Record<string, unknown>),
      credential: normalizeAccountPasswordCredential(raw.credential),
      createdAccount: raw.created_account === true,
    };
  }

  async consumeAccountAuthRateLimit(input: {
    scope: AccountAuthRateLimitScope;
    keyHash: string;
    now: number;
    windowMs: number;
    maxAttempts: number;
    blockMs: number;
  }) {
    const response = await this.client.rpc("consume_account_auth_rate_limit_v2", {
      p_scope: input.scope,
      p_key_hash: input.keyHash,
      p_now: input.now,
      p_window_ms: input.windowMs,
      p_max_attempts: input.maxAttempts,
      p_block_ms: input.blockMs,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    const retryAt = Number(raw.retry_at);
    if (typeof raw.allowed !== "boolean" || !Number.isSafeInteger(retryAt)) {
      throw new DatabaseValidationError("Account authentication rate limit is invalid.");
    }
    return { allowed: raw.allowed, retryAt };
  }

  async findAccountPasswordCredential(loginIdentifierNormalized: string) {
    const response = await this.client.rpc("find_password_credential_v2", {
      p_login_identifier_normalized: loginIdentifierNormalized,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizeAccountPasswordCredential(raw) : undefined;
  }

  async getAccountPasswordCredential(sessionId: string) {
    const response = await this.client.rpc("get_password_credential_for_session_v2", {
      p_session_id: sessionId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizeAccountPasswordCredential(raw) : undefined;
  }

  async listAccountDevices(sessionId: string) {
    const response = await this.client.rpc("list_account_devices", {
      p_session_id: sessionId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const rows = Array.isArray(response.data) ? response.data : [];
    return rows.map((row) => {
      const raw = row as Record<string, unknown>;
      return {
        device_key: String(raw.device_key),
        session_id: String(raw.session_id),
        linked_at: Number(raw.linked_at),
        last_seen_at: Number(raw.last_seen_at),
        primary: raw.primary === true,
      };
    });
  }

  async rotateRecoveryCode(input: {
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    const response = await this.client.rpc("rotate_recovery_code", {
      p_session_id: input.sessionId,
      p_recovery_code_hash: input.recoveryCodeHash,
      p_recovery_code_hint: input.recoveryCodeHint,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("The rotated recovery account was not returned.");
    return normalizeAccount(raw);
  }

  async revokeAccountDevice(input: { sessionId: string; deviceKey: string; now: number }) {
    const response = await this.client.rpc("revoke_account_device", {
      p_session_id: input.sessionId,
      p_device_key: input.deviceKey,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return { current: raw.current === true };
  }

  async findAccountOAuthIdentity(provider: AccountOAuthProvider, subjectHash: string) {
    const response = await this.client.rpc("find_account_oauth_identity_v1", {
      p_provider: provider,
      p_subject_hash: subjectHash,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizeAccountOAuthIdentity(raw) : undefined;
  }

  async listAccountOAuthIdentities(sessionId: string) {
    const response = await this.client.rpc("list_account_oauth_identities_v1", {
      p_session_id: sessionId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return (Array.isArray(response.data) ? response.data : []).map(
      normalizeAccountOAuthIdentity,
    );
  }

  async linkAccountOAuthIdentity(input: {
    provider: AccountOAuthProvider;
    subjectHash: string;
    sessionId: string;
    accountId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    const response = await this.client.rpc("link_account_oauth_identity_v1", {
      p_provider: input.provider,
      p_subject_hash: input.subjectHash,
      p_session_id: input.sessionId,
      p_account_id: input.accountId,
      p_recovery_code_hash: input.recoveryCodeHash,
      p_recovery_code_hint: input.recoveryCodeHint,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    if (!raw.account || !raw.identity) {
      throw new DatabaseValidationError("The OAuth account link response is incomplete.");
    }
    return {
      account: normalizeAccount(raw.account as Record<string, unknown>),
      identity: normalizeAccountOAuthIdentity(raw.identity),
      createdAccount: raw.created_account === true,
    };
  }

  async previewAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
  }) {
    const response = await this.client.rpc("preview_account_merge_by_account_id_v1", {
      p_source_session_id: input.sourceSessionId,
      p_account_id: input.accountId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizeAccountPreview(response.data);
  }

  async prepareAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }) {
    const response = await this.client.rpc("prepare_account_merge_by_account_id_v1", {
      p_source_session_id: input.sourceSessionId,
      p_account_id: input.accountId,
      p_merge_token_id: input.mergeTokenId,
      p_merge_token_hash: input.mergeTokenHash,
      p_expires_at: input.expiresAt,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizeAccountPreview(response.data);
  }

  async prepareAccountMerge(input: {
    sourceSessionId: string;
    recoveryCodeHash: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }) {
    const response = await this.client.rpc("prepare_account_merge_v2", {
      p_source_session_id: input.sourceSessionId,
      p_recovery_code_hash: input.recoveryCodeHash,
      p_merge_token_id: input.mergeTokenId,
      p_merge_token_hash: input.mergeTokenHash,
      p_expires_at: input.expiresAt,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizeAccountPreview(response.data);
  }

  async commitAccountMerge(input: {
    sourceSessionId: string;
    mergeTokenHash: string;
    now: number;
  }) {
    const response = await this.client.rpc("commit_account_merge_v2", {
      p_source_session_id: input.sourceSessionId,
      p_merge_token_hash: input.mergeTokenHash,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      ...normalizeAccountPreview(raw),
      merged_at: Number(raw.merged_at ?? input.now),
      deduplicated: raw.deduplicated === true,
    };
  }

  async getAccountDataSummary(sessionId: string) {
    const response = await this.client.rpc("get_account_data_summary_v2", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    return normalizeAccountSummary(response.data);
  }

  async exportAccountData(sessionId: string) {
    const response = await this.client.rpc("export_account_data_v2", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    const safetyOwner = (await this.getAccountBySession(sessionId))?.account.owner_session_id ?? sessionId;
    const [friendConnections, privateLeagues, socialBlocks, socialReports, partyExport] = await Promise.all([
      this.listFriendConnections(sessionId),
      this.listPrivateLeagues(sessionId),
      this.listSocialBlocks(sessionId),
      this.listSocialReports(sessionId),
      this.client.rpc("list_party_export_v1", { p_session_id: sessionId }),
    ]);
    assertNoError(partyExport.error);
    const blockedFriendSubjects = new Set(
      socialBlocks
        .filter((row) => row.status === "active")
        .flatMap((row) => {
          if (row.blocker_session_id === safetyOwner) return [row.subject_session_id];
          if (row.subject_session_id === safetyOwner) return [row.blocker_session_id];
          return [];
        }),
    );
    return {
      summary: normalizeAccountSummary(raw.summary),
      data: {
        ...sanitizeBountySourceKeysForExport(
          (raw.data ?? {}) as Record<string, unknown>,
        ),
        friendConnections: friendConnections
          .filter((row) => !blockedFriendSubjects.has(row.other_session_id))
          .map((row) => ({
            role: row.role,
            displayName: row.public_display_name,
            acceptedAt: new Date(row.connection.accepted_at).toISOString(),
            sharedChallenges: row.shared_challenges,
            sharedDays: row.shared_days,
            lastSharedAt:
              row.last_shared_at === null
                ? null
                : new Date(row.last_shared_at).toISOString(),
          })),
        socialBlocks: socialBlocks
          .filter((row) => row.blocker_session_id === safetyOwner && row.status === "active")
          .map((row) => ({
            displayName: row.display_name_snapshot,
            blockedAt: new Date(row.created_at).toISOString(),
          })),
        socialReports: socialReports.map((row) => ({
          source: row.source,
          displayName: row.display_name_snapshot,
          reason: row.reason,
          status: row.status,
          reportedAt: new Date(row.created_at).toISOString(),
        })),
        privateLeagues: privateLeagues.map((row) => ({
          name: row.league.name,
          status: row.league.status,
          joinPolicy: row.league.join_policy,
          role: row.viewer.role,
          memberStatus: row.viewer.status,
          createdAt: new Date(row.league.created_at).toISOString(),
          closedAt:
            row.league.closed_at === null
              ? null
              : new Date(row.league.closed_at).toISOString(),
        })),
        partyMatches: Array.isArray(partyExport.data) ? partyExport.data : [],
      },
    };
  }

  async deleteAccountData(sessionId: string) {
    const response = await this.client.rpc("delete_account_data", {
      p_session_id: sessionId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      deletedResults: Number(raw.deleted_results ?? 0),
      deletedDevices: Number(raw.deleted_devices ?? 0),
    };
  }

  async getActiveFriendInvite(sessionId: string, now: number) {
    const response = await this.client.rpc("get_active_friend_invite_v1", {
      p_session_id: sessionId,
      p_now: now,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizeFriendInvite(raw as Record<string, unknown>) : undefined;
  }

  async createFriendInvite(input: Parameters<VexleDatabase["createFriendInvite"]>[0]) {
    const response = await this.client.rpc("create_friend_invite_v1", {
      p_id: input.id,
      p_session_id: input.sessionId,
      p_request_id: input.requestId,
      p_token_hash: input.tokenHash,
      p_expires_at: input.expiresAt,
      p_rotate: input.rotate,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      invite: normalizeFriendInvite((raw.invite ?? raw) as Record<string, unknown>),
      deduplicated: raw.deduplicated === true,
    };
  }

  async findFriendInviteByTokenHash(tokenHash: string) {
    if (!FRIEND_INVITE_TOKEN_HASH_PATTERN.test(tokenHash)) {
      throw new DatabaseValidationError("The Friend invite token digest is invalid.");
    }
    const response = await this.client.rpc("get_friend_invite_by_token_hash_v1", {
      p_token_hash: tokenHash,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizeFriendInvite(raw as Record<string, unknown>) : undefined;
  }

  async acceptFriendInvite(input: Parameters<VexleDatabase["acceptFriendInvite"]>[0]) {
    const response = await this.client.rpc("accept_friend_invite_v1", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_connection_id: input.connectionId,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      connection: normalizeFriendConnection(
        (raw.connection ?? {}) as Record<string, unknown>,
      ),
      invite: normalizeFriendInvite((raw.invite ?? {}) as Record<string, unknown>),
      deduplicated: raw.deduplicated === true,
    };
  }

  async listFriendConnections(sessionId: string) {
    const response = await this.client.rpc("list_friend_connections_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Friend connection list is invalid.");
    }
    return response.data.map(normalizeFriendConnectionSummary);
  }

  async listSocialSafetySubjects(sessionId: string) {
    const response = await this.client.rpc("list_social_safety_subjects_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Social Safety subject list is invalid.");
    }
    return response.data.map(normalizeSocialSafetySubject);
  }

  async listSocialBlocks(sessionId: string) {
    const response = await this.client.rpc("list_social_blocks_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Social Safety block list is invalid.");
    }
    return response.data.map(normalizeSocialBlock);
  }

  async listSocialReports(sessionId: string) {
    const response = await this.client.rpc("list_social_reports_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Social Safety report list is invalid.");
    }
    return response.data.map(normalizeSocialReport);
  }

  async mutateSocialBlock(input: Parameters<VexleDatabase["mutateSocialBlock"]>[0]) {
    const response = await this.client.rpc("mutate_social_block_v1", {
      p_id: input.id,
      p_session_id: input.sessionId,
      p_subject_session_id: input.subjectSessionId,
      p_display_name: input.displayName,
      p_action: input.action,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeSocialBlock((raw.record ?? raw) as Record<string, unknown>),
      deduplicated: raw.deduplicated === true,
    };
  }

  async createSocialReport(input: Parameters<VexleDatabase["createSocialReport"]>[0]) {
    const response = await this.client.rpc("create_social_report_v1", {
      p_id: input.id,
      p_session_id: input.sessionId,
      p_subject_session_id: input.subjectSessionId,
      p_display_name: input.displayName,
      p_source: input.source,
      p_reason: input.reason,
      p_note: input.note,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeSocialReport((raw.record ?? raw) as Record<string, unknown>),
      deduplicated: raw.deduplicated === true,
    };
  }

  async listPrivateLeagues(sessionId: string) {
    const response = await this.client.rpc("list_private_leagues_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Private League list is invalid.");
    }
    return response.data.map(normalizePrivateLeagueSummary);
  }

  async createPrivateLeague(
    input: Parameters<VexleDatabase["createPrivateLeague"]>[0],
  ) {
    const response = await this.client.rpc("create_private_league_v1", {
      p_id: input.id,
      p_owner_member_id: input.ownerMemberId,
      p_session_id: input.sessionId,
      p_display_name: input.displayName,
      p_name: input.name,
      p_join_policy: input.joinPolicy,
      p_request_id: input.requestId,
      p_invite_token_hash: input.inviteTokenHash,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePrivateLeagueMutation(response.data);
  }

  async findPrivateLeagueByTokenHash(tokenHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(tokenHash)) {
      throw new DatabaseValidationError("The Private League token digest is invalid.");
    }
    const response = await this.client.rpc("get_private_league_invite_v1", {
      p_token_hash: tokenHash,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePrivateLeagueInvite(raw) : undefined;
  }

  async joinPrivateLeague(
    input: Parameters<VexleDatabase["joinPrivateLeague"]>[0],
  ) {
    const response = await this.client.rpc("join_private_league_v1", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_member_id: input.memberId,
      p_display_name: input.displayName,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePrivateLeagueMutation(response.data);
  }

  async getPrivateLeagueDetail(
    sessionId: string,
    leagueId: string,
    startsOn: string,
    endsOn: string,
  ) {
    const response = await this.client.rpc("get_private_league_detail_v1", {
      p_session_id: sessionId,
      p_league_id: leagueId,
      p_starts_on: startsOn,
      p_ends_on: endsOn,
    });
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | null
      | undefined;
    if (!raw) return undefined;
    const summary = normalizePrivateLeagueSummary(raw);
    return {
      ...summary,
      members: Array.isArray(raw.members)
        ? raw.members.map(normalizePrivateLeagueMember)
        : [],
      daily_results: Array.isArray(raw.daily_results)
        ? raw.daily_results.map(normalizePrivateLeagueDailyResult)
        : [],
      daily_snapshots: Array.isArray(raw.daily_snapshots)
        ? raw.daily_snapshots.map(normalizePrivateLeagueDailySnapshot)
        : [],
    };
  }

  async mutatePrivateLeague(
    input: Parameters<VexleDatabase["mutatePrivateLeague"]>[0],
  ) {
    const response = await this.client.rpc("mutate_private_league_v1", {
      p_session_id: input.sessionId,
      p_league_id: input.leagueId,
      p_action: input.action,
      p_join_policy: input.joinPolicy ?? null,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePrivateLeagueMutation(response.data);
  }

  async mutatePrivateLeagueMember(
    input: Parameters<VexleDatabase["mutatePrivateLeagueMember"]>[0],
  ) {
    const response = await this.client.rpc("mutate_private_league_member_v1", {
      p_session_id: input.sessionId,
      p_league_id: input.leagueId,
      p_member_id: input.memberId,
      p_action: input.action,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePrivateLeagueMutation(response.data);
  }

  async rotatePrivateLeagueInvite(
    input: Parameters<VexleDatabase["rotatePrivateLeagueInvite"]>[0],
  ) {
    const response = await this.client.rpc("rotate_private_league_invite_v1", {
      p_session_id: input.sessionId,
      p_league_id: input.leagueId,
      p_request_id: input.requestId,
      p_invite_token_hash: input.inviteTokenHash,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePrivateLeagueMutation(response.data);
  }

  async listPrivateActivitySources(sessionId: string, since: number, limit: number) {
    const response = await this.client.rpc("list_private_activity_sources_v1", {
      p_session_id: sessionId,
      p_since: since,
      p_limit: limit,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The private activity source list is invalid.");
    }
    return response.data.map((row) => {
      const raw = row as Record<string, unknown>;
      return {
        source_key: String(raw.source_key),
        kind: String(raw.kind) as PrivateActivitySourceKind,
        actor_display_name:
          raw.actor_display_name === null ? null : String(raw.actor_display_name),
        context_label: raw.context_label === null ? null : String(raw.context_label),
        occurred_at: Number(raw.occurred_at),
        challenge_id: raw.challenge_id === null ? null : String(raw.challenge_id),
        challenge_request_id:
          raw.challenge_request_id === null ? null : String(raw.challenge_request_id),
        challenge_token_hash:
          raw.challenge_token_hash === null ? null : String(raw.challenge_token_hash),
      } satisfies PrivateActivitySourceRow;
    });
  }

  async listPrivateActivityReads(sessionId: string) {
    const response = await this.client.rpc("list_private_activity_reads_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The private activity read list is invalid.");
    }
    return response.data.map((row) => {
      const raw = row as Record<string, unknown>;
      return {
        event_fingerprint: String(raw.event_fingerprint),
        read_at: Number(raw.read_at),
      };
    });
  }

  async markPrivateActivityRead(
    input: Parameters<VexleDatabase["markPrivateActivityRead"]>[0],
  ) {
    const response = await this.client.rpc("mark_private_activity_read_v1", {
      p_session_id: input.sessionId,
      p_request_id: input.requestId,
      p_request_digest: input.requestDigest,
      p_event_fingerprints: input.eventFingerprints,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      read_at: Number(raw.read_at ?? input.now),
      marked_read: Number(raw.marked_read ?? 0),
      deduplicated: raw.deduplicated === true,
    };
  }

  async createPartyLobby(
    input: Parameters<VexleDatabase["createPartyLobby"]>[0],
  ) {
    const response = await this.client.rpc("create_party_lobby_v1", {
      p_lobby: input.lobby,
      p_host: input.host,
      p_request_id: input.requestId,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async findPartyLobbyByInviteHash(inviteTokenHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(inviteTokenHash)) {
      throw new DatabaseValidationError("The Party invite digest is invalid.");
    }
    const response = await this.client.rpc("get_party_lobby_invite_v1", {
      p_kind: "invite",
      p_hash: inviteTokenHash,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePartyInvite(raw) : undefined;
  }

  async findPartyLobbyByCodeHash(roomCodeHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(roomCodeHash)) {
      throw new DatabaseValidationError("The Party room-code digest is invalid.");
    }
    const response = await this.client.rpc("get_party_lobby_invite_v1", {
      p_kind: "code",
      p_hash: roomCodeHash,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePartyInvite(raw) : undefined;
  }

  async joinPartyLobby(
    input: Parameters<VexleDatabase["joinPartyLobby"]>[0],
  ) {
    const response = await this.client.rpc("join_party_lobby_v1", {
      p_lookup_kind: input.lookup.kind,
      p_lookup_hash: input.lookup.hash,
      p_player: input.player,
      p_request_id: input.requestId,
      p_now: input.now,
      p_rate_window_starts_at: input.rateWindowStartsAt,
      p_max_attempts: input.maxAttempts,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async getPartyLobbyState(sessionId: string, lobbyId: string, now: number) {
    const response = await this.client.rpc("get_party_lobby_state_v1", {
      p_session_id: sessionId,
      p_lobby_id: lobbyId,
      p_now: now,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePartyState(raw) : undefined;
  }

  async mutatePartyLobby(
    input: Parameters<VexleDatabase["mutatePartyLobby"]>[0],
  ) {
    const response = await this.client.rpc("mutate_party_lobby_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_action: input.action,
      p_ready: input.ready ?? null,
      p_mode: input.mode ?? null,
      p_recall_difficulty: input.recallDifficulty ?? null,
      p_pool: input.pool ?? null,
      p_request_id: input.requestId,
      p_now: input.now,
      p_round: input.round ?? null,
      p_spy_regions: input.spyRegions ?? [],
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async savePartyDraft(
    input: Parameters<VexleDatabase["savePartyDraft"]>[0],
  ) {
    const response = await this.client.rpc("save_party_draft_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_round_id: input.roundId,
      p_request_id: input.requestId,
      p_drawing_png_base64: input.drawingPngBase64,
      p_drawing_timeline: input.drawingTimeline,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async submitPartyRound(
    input: Parameters<VexleDatabase["submitPartyRound"]>[0],
  ) {
    const response = await this.client.rpc("submit_party_round_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_round_id: input.roundId,
      p_submission_id: input.submissionId,
      p_request_id: input.requestId,
      p_drawing_png_base64: input.drawingPngBase64,
      p_drawing_timeline: input.drawingTimeline,
      p_score: input.score,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async submitPartySpyVote(
    input: Parameters<VexleDatabase["submitPartySpyVote"]>[0],
  ) {
    const response = await this.client.rpc("submit_party_spy_vote_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_round_id: input.roundId,
      p_target_player_id: input.targetPlayerId,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyMutation(response.data);
  }

  async listPartyEvents(
    sessionId: string,
    lobbyId: string,
    afterSequence: number,
    limit: number,
    now: number,
  ) {
    const response = await this.client.rpc("list_party_events_v1", {
      p_session_id: sessionId,
      p_lobby_id: lobbyId,
      p_after_sequence: afterSequence,
      p_limit: limit,
      p_now: now,
    });
    assertNoError(response.error);
    if (!Array.isArray(response.data)) {
      throw new DatabaseValidationError("The Party event list is invalid.");
    }
    return response.data.map(normalizePartyEvent);
  }

  async getPartyRecap(sessionId: string, lobbyId: string, now: number) {
    const response = await this.client.rpc("get_party_recap_v1", {
      p_session_id: sessionId,
      p_lobby_id: lobbyId,
      p_now: now,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePartyRecap(raw) : undefined;
  }

  async findPartyPublicRecapByTokenHash(tokenHash: string, now: number) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(tokenHash)) {
      throw new DatabaseValidationError("The Party recap digest is invalid.");
    }
    const response = await this.client.rpc("get_public_party_recap_v1", {
      p_token_hash: tokenHash,
      p_now: now,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    return raw ? normalizePartyRecap(raw) : undefined;
  }

  async mutatePartyRecapConsent(
    input: Parameters<VexleDatabase["mutatePartyRecapConsent"]>[0],
  ) {
    const response = await this.client.rpc("mutate_party_recap_consent_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_action: input.action,
      p_request_id: input.requestId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyRecapMutation(response.data);
  }

  async mutatePartyRecapPublication(
    input: Parameters<VexleDatabase["mutatePartyRecapPublication"]>[0],
  ) {
    const response = await this.client.rpc("mutate_party_recap_publication_v1", {
      p_session_id: input.sessionId,
      p_lobby_id: input.lobbyId,
      p_action: input.action,
      p_request_id: input.requestId,
      p_token_hash: input.tokenHash ?? null,
      p_expires_at: input.expiresAt ?? null,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    return normalizePartyRecapMutation(response.data);
  }

  async getTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ) {
    const response = await this.client.rpc("get_training_goal_v1", {
      p_session_id: sessionId,
      p_family: family,
      p_scope: scope,
    });
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | null
      | undefined;
    return raw ? normalizeTrainingGoal(raw) : undefined;
  }

  async setTrainingGoal(input: {
    sessionId: string;
    family: TrainingGoalFamily;
    scope: TrainingGoalScope;
    targetActiveDays: number;
    now: number;
  }) {
    const response = await this.client.rpc("set_training_goal_v1", {
      p_session_id: input.sessionId,
      p_family: input.family,
      p_scope: input.scope,
      p_target_active_days: input.targetActiveDays,
      p_now: input.now,
    });
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | null
      | undefined;
    if (!raw) throw new Error("The saved weekly training goal was not returned.");
    return normalizeTrainingGoal(raw);
  }

  async deleteTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ) {
    const response = await this.client.rpc("delete_training_goal_v1", {
      p_session_id: sessionId,
      p_family: family,
      p_scope: scope,
    });
    assertNoError(response.error);
    return response.data === true;
  }

  async listResultsForSession(sessionId: string) {
    const rows: StatsRow[] = [];
    let cursorCreatedAt: number | null = null;
    let cursorId: number | null = null;
    while (true) {
      let query = this.client
        .from("results")
        .select("id, date_key, score, grade_label, grade_config_version, mode, flag_code, created_at")
        .eq("session_id", sessionId)
        .in("mode", ["daily", "practice", "pack", "archive"])
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(STATS_RESULT_PAGE_SIZE);
      if (cursorCreatedAt !== null && cursorId !== null) {
        query = query.or(
          `created_at.lt.${cursorCreatedAt},and(created_at.eq.${cursorCreatedAt},id.lt.${cursorId})`,
        );
      }
      const response = await query;
      assertNoError(response.error);
      const page = response.data ?? [];
      rows.push(...page.map((row) => {
        if (!isGradeLabel(row.grade_label) || !isGradeConfigVersion(row.grade_config_version)) {
          throw new DatabaseValidationError("A Stats result Grade snapshot is unsupported.");
        }
        return {
          date_key: row.date_key === null ? null : String(row.date_key),
          score: Number(row.score),
          grade_label: row.grade_label,
          grade_config_version: row.grade_config_version,
          mode: row.mode as GameMode,
          flag_code: String(row.flag_code),
          created_at: Number(row.created_at),
        };
      }));
      if (page.length === 0) break;
      const last = page.at(-1);
      if (!last) throw new Error("Stats result paging returned an invalid row.");
      cursorCreatedAt = Number(last.created_at);
      cursorId = Number(last.id);
    }
    return rows;
  }

  async getGameStatsSnapshot(sessionId: string) {
    const dailyRowsPromise = (async () => {
      const rows: DailyGameStatsRow[] = [];
      let cursorId: number | null = null;
      while (true) {
        let query = this.client
          .from("results")
          .select("id, date_key, score")
          .eq("session_id", sessionId)
          .eq("mode", "daily")
          .order("id", { ascending: false })
          .limit(STATS_RESULT_PAGE_SIZE);
        if (cursorId !== null) query = query.lt("id", cursorId);
        const response = await query;
        assertNoError(response.error);
        const page = response.data ?? [];
        rows.push(...page.map((row) => ({
          date_key: row.date_key === null ? null : String(row.date_key),
          score: Number(row.score),
        })));
        if (page.length < STATS_RESULT_PAGE_SIZE) break;
        const last = page.at(-1);
        if (!last) throw new Error("Daily Stats paging returned an invalid row.");
        cursorId = Number(last.id);
      }
      return rows;
    })();
    const [daily, practiceResponse] = await Promise.all([
      dailyRowsPromise,
      this.client
        .from("results")
        .select("id", { count: "exact", head: true })
        .eq("session_id", sessionId)
        .eq("mode", "practice"),
    ]);
    assertNoError(practiceResponse.error);
    return {
      daily,
      practiceCount: practiceResponse.count ?? 0,
    };
  }

  async listPublicProfileDrawRows(sessionId: string) {
    const rows: PublicProfileDrawRow[] = [];
    let cursorCreatedAt: number | null = null;
    let cursorId: number | null = null;
    while (true) {
      let query = this.client
        .from("results")
        .select("id, date_key, mode, pack_key, flag_code, score, algorithm_version, flag_model_version, canonical_asset_hash, pack_content_version, created_at")
        .eq("session_id", sessionId)
        .in("mode", ["daily", "practice", "pack", "archive"])
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(STATS_RESULT_PAGE_SIZE);
      if (cursorCreatedAt !== null && cursorId !== null) {
        query = query.or(
          `created_at.lt.${cursorCreatedAt},and(created_at.eq.${cursorCreatedAt},id.lt.${cursorId})`,
        );
      }
      const response = await query;
      assertNoError(response.error);
      const page = response.data ?? [];
      rows.push(...page.map((row) => ({
        date_key: row.date_key === null ? null : String(row.date_key),
        mode: row.mode as GameMode,
        pack_key: row.pack_key === null ? null : String(row.pack_key),
        flag_code: String(row.flag_code),
        score: Number(row.score),
        algorithm_version: String(row.algorithm_version),
        flag_model_version: row.flag_model_version === null ? null : String(row.flag_model_version),
        canonical_asset_hash: row.canonical_asset_hash === null ? null : String(row.canonical_asset_hash),
        pack_content_version: row.pack_content_version === null ? null : String(row.pack_content_version),
        created_at: Number(row.created_at),
      })));
      if (page.length === 0) break;
      const last = page.at(-1);
      if (!last) throw new Error("Public Profile Draw paging returned an invalid row.");
      cursorCreatedAt = Number(last.created_at);
      cursorId = Number(last.id);
    }
    return rows;
  }

  async listCompletedRecallRunsForSession(sessionId: string) {
    const rows: RecallStatsRow[] = [];
    let cursorCompletedAt: number | null = null;
    let cursorId: string | null = null;
    while (true) {
      let query = this.client
        .from("recall_runs")
        .select("id, date_key, mode, rules_version, total_points, completed_at")
        .eq("session_id", sessionId)
        .eq("status", "completed")
        .not("completed_at", "is", null)
        .order("completed_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(STATS_RECALL_RUN_PAGE_SIZE);
      if (cursorCompletedAt !== null && cursorId !== null) {
        query = query.or(
          `completed_at.lt.${cursorCompletedAt},and(completed_at.eq.${cursorCompletedAt},id.lt.${cursorId})`,
        );
      }
      const response = await query;
      assertNoError(response.error);
      const page = response.data ?? [];
      rows.push(...page.flatMap((row) => {
        if (row.completed_at === null) return [];
        return [{
          date_key: row.date_key === null ? null : String(row.date_key),
          mode: row.mode as RecallPlayMode,
          rules_version: String(row.rules_version),
          total_points: Number(row.total_points),
          completed_at: Number(row.completed_at),
        }];
      }));
      if (page.length === 0) break;
      const last = page.at(-1);
      if (!last || last.completed_at === null) {
        throw new Error("Recall Stats paging returned an invalid completed run.");
      }
      cursorCompletedAt = Number(last.completed_at);
      cursorId = String(last.id);
    }
    return rows;
  }

  async getRecallAnalysisRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<RecallAnalysisRowsRecord> {
    if (!Number.isSafeInteger(snapshotAt) || snapshotAt < 0) {
      throw new DatabaseValidationError("Recall analysis snapshot time is invalid.");
    }

    const runs: RecallRunRow[] = [];
    let cursorCompletedAt: number | null = null;
    let cursorRunId: string | null = null;

    while (true) {
      let query = this.client
        .from("recall_runs")
        .select("*")
        .eq("session_id", sessionId)
        .eq("status", "completed")
        .not("completed_at", "is", null)
        .lte("completed_at", snapshotAt)
        .order("completed_at", { ascending: false })
        .order("id", { ascending: false })
        .limit(RECALL_ANALYSIS_RUN_PAGE_SIZE);
      if (cursorCompletedAt !== null && cursorRunId !== null) {
        query = query.or(
          `completed_at.lt.${cursorCompletedAt},and(completed_at.eq.${cursorCompletedAt},id.lt.${cursorRunId})`,
        );
      }

      const response = await query;
      assertNoError(response.error);
      const page = (response.data ?? []).map((row) =>
        normalizeRecallRun(row as Record<string, unknown>),
      );
      runs.push(...page);
      if (page.length < RECALL_ANALYSIS_RUN_PAGE_SIZE) break;

      const lastRun = page.at(-1);
      if (!lastRun || lastRun.completed_at === null) {
        throw new Error("Recall analysis paging returned an invalid completed run.");
      }
      cursorCompletedAt = lastRun.completed_at;
      cursorRunId = lastRun.id;
    }

    const rounds: RecallRoundRow[] = [];
    for (let offset = 0; offset < runs.length; offset += RECALL_ANALYSIS_ROUND_ID_CHUNK_SIZE) {
      const runIds = runs
        .slice(offset, offset + RECALL_ANALYSIS_ROUND_ID_CHUNK_SIZE)
        .map((run) => run.id);
      const response = await this.client
        .from("recall_rounds")
        .select("*")
        .in("run_id", runIds)
        .order("run_id", { ascending: true })
        .order("round_index", { ascending: true });
      assertNoError(response.error);
      rounds.push(
        ...(response.data ?? []).map((row) =>
          cloneRecallRound(normalizeRecallRound(row as Record<string, unknown>)),
        ),
      );
    }
    rounds.sort(
      (left, right) =>
        left.run_id.localeCompare(right.run_id) || left.round_index - right.round_index,
    );
    return { runs, rounds };
  }

  async getGalleryPage(sessionId: string, input: GalleryPageInput) {
    const response = await this.client.rpc("get_gallery_page_v2", {
      p_session_id: sessionId,
      p_visibility: input.visibility,
      p_expected_revision: input.expectedRevision ?? null,
      p_mode: input.mode ?? null,
      p_country: input.country ?? null,
      p_pack: input.pack ?? null,
      p_minimum_score: input.minimumScore ?? null,
      p_maximum_score: input.maximumScore ?? null,
      p_from: input.from ?? null,
      p_to: input.to ?? null,
      p_snapshot_at: input.snapshotAt,
      p_cursor_created_at: input.cursorCreatedAt ?? null,
      p_cursor_id: input.cursorId ?? null,
      p_limit: input.limit,
    });
    if (response.error?.message.includes("STALE_GALLERY_CURSOR")) {
      throw new DatabaseConflictError("STALE_GALLERY_CURSOR");
    }
    assertNoError(response.error);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    const items = Array.isArray(raw.items) ? raw.items : [];
    const gradeSnapshots = await this.resultGradeSnapshots(
      sessionId,
      items.map((row) => Number((row as Record<string, unknown>).id)),
    );
    return {
      total: Number(raw.total ?? 0),
      rows: items.map((row) => {
        const rawRow = row as Record<string, unknown>;
        return normalizeGalleryResult({
          ...rawRow,
          ...gradeSnapshots.get(Number(rawRow.id)),
        });
      }),
      hasMore: raw.has_more === true,
      countryCodes: (Array.isArray(raw.country_codes) ? raw.country_codes : []).map(String),
      visibilityCounts: {
        visible: Number(raw.visible_count ?? 0),
        hidden: Number(raw.hidden_count ?? 0),
      },
      revision: Number(raw.revision ?? 0),
    };
  }

  async getPracticeAttemptPage(
    sessionId: string,
    input: PracticeAttemptPageInput,
  ): Promise<PracticeAttemptPageRecord> {
    const response = await this.client.rpc("get_practice_attempt_page_v1", {
      p_session_id: sessionId,
      p_country: input.country ?? null,
      p_snapshot_at: input.snapshotAt,
      p_cursor_created_at: input.cursorCreatedAt ?? null,
      p_cursor_id: input.cursorId ?? null,
      p_limit: input.limit,
    });
    if (response.error?.message.includes("INVALID_PRACTICE_ATTEMPT_CURSOR")) {
      throw new DatabaseValidationError("INVALID_PRACTICE_ATTEMPT_CURSOR");
    }
    assertNoError(response.error);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    const items = Array.isArray(raw.items) ? raw.items : [];
    const gradeSnapshots = await this.resultGradeSnapshots(
      sessionId,
      items.map((row) => Number((row as Record<string, unknown>).id)),
    );
    return {
      total: Number(raw.total ?? 0),
      rows: items.map((row) => {
        const rawRow = row as Record<string, unknown>;
        return normalizePracticeAttemptSummary({
          ...rawRow,
          ...gradeSnapshots.get(Number(rawRow.id)),
        });
      }),
      hasMore: raw.has_more === true,
      countryCodes: (Array.isArray(raw.country_codes) ? raw.country_codes : []).map(String),
    };
  }

  async findPracticeAttempt(sessionId: string, resultId: number) {
    const ownerId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", ownerId)
      .eq("mode", "practice")
      .eq("id", resultId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data
      ? normalizeResult(response.data as Record<string, unknown>)
      : undefined;
  }

  async listGalleryResultsByIds(sessionId: string, resultIds: readonly number[]) {
    if (resultIds.length === 0) return [];
    const response = await this.client.rpc("get_gallery_export_rows_v1", {
      p_session_id: sessionId,
      p_result_ids: [...resultIds],
      p_max_total_bytes: 48 * 1024 * 1024,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    const items = Array.isArray(raw.items) ? raw.items : [];
    const gradeSnapshots = await this.resultGradeSnapshots(sessionId, resultIds);
    return items.map((row) => {
      const rawRow = row as Record<string, unknown>;
      return normalizeGalleryExportResult({
        ...rawRow,
        ...gradeSnapshots.get(Number(rawRow.id)),
      });
    });
  }

  async setGalleryItemVisibility(input: {
    sessionId: string;
    resultId: number;
    hidden: boolean;
    now: number;
  }) {
    const response = await this.client.rpc("set_gallery_item_visibility_v1", {
      p_session_id: input.sessionId,
      p_result_id: input.resultId,
      p_hidden: input.hidden,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | null
      | undefined;
    if (!raw) throw new DatabaseConflictError("GALLERY_ITEM_NOT_FOUND");
    return {
      resultId: Number(raw.result_id ?? input.resultId),
      hiddenAt:
        raw.hidden_at === null || raw.hidden_at === undefined
          ? null
          : Number(raw.hidden_at),
    };
  }

  async getEquippedSticker(sessionId: string) {
    const response = await this.client
      .from("anonymous_sessions")
      .select("equipped_sticker_pack_key, equipped_sticker_flag_code")
      .eq("id", sessionId)
      .single();
    assertNoError(response.error);
    if (!response.data?.equipped_sticker_pack_key || !response.data.equipped_sticker_flag_code) {
      return undefined;
    }
    return {
      pack_key: String(response.data.equipped_sticker_pack_key),
      flag_code: String(response.data.equipped_sticker_flag_code),
    };
  }

  async equipSticker(sessionId: string, sticker: EquippedStickerRow | null, now: number) {
    const response = await this.client.rpc("equip_pack_sticker", {
      p_session_id: sessionId,
      p_pack_key: sticker?.pack_key ?? null,
      p_flag_code: sticker?.flag_code ?? null,
      p_now: now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    if (!sticker) return undefined;
    return { ...sticker };
  }

  async listDailyPool(
    dateKey: string,
    algorithmVersion: string,
    flagModelVersion?: string | null,
    canonicalAssetHash?: string | null,
  ) {
    assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
    let query = this.client
      .from("results")
      .select("id, score")
      .eq("mode", "daily")
      .eq("date_key", dateKey)
      .eq("algorithm_version", algorithmVersion);
    if (flagModelVersion !== undefined && canonicalAssetHash !== undefined) {
      query = flagModelVersion === null || canonicalAssetHash === null
        ? query.is("flag_model_version", null).is("canonical_asset_hash", null)
        : query
            .eq("flag_model_version", flagModelVersion)
            .eq("canonical_asset_hash", canonicalAssetHash);
    }
    const response = await query;
    assertNoError(response.error);
    return (response.data ?? []).map((row) => ({
      id: Number(row.id),
      score: Number(row.score),
    }));
  }

  async listDailyRankingRows(startsOn: string, endsOn: string) {
    const response = await this.client
      .from("results")
      .select(
        "session_id, date_key, flag_code, score, algorithm_version, flag_model_version, canonical_asset_hash, created_at, anonymous_sessions!inner(public_display_name, ranking_visible, equipped_sticker_pack_key, equipped_sticker_flag_code)",
      )
      .eq("mode", "daily")
      .gte("date_key", startsOn)
      .lte("date_key", endsOn);
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) => {
      if (row.date_key === null) return [];
      const related = Array.isArray(row.anonymous_sessions)
        ? row.anonymous_sessions[0]
        : row.anonymous_sessions;
      const profile = (related ?? {}) as Record<string, unknown>;
      return [{
        session_id: String(row.session_id),
        date_key: String(row.date_key),
        flag_code: String(row.flag_code),
        score: Number(row.score),
        algorithm_version: String(row.algorithm_version),
        flag_model_version: nullableString(row.flag_model_version),
        canonical_asset_hash: nullableString(row.canonical_asset_hash),
        created_at: Number(row.created_at),
        public_display_name:
          profile.public_display_name === null || profile.public_display_name === undefined
            ? null
            : String(profile.public_display_name),
        ranking_visible: profile.ranking_visible === true,
        equipped_sticker_pack_key:
          profile.equipped_sticker_pack_key === null || profile.equipped_sticker_pack_key === undefined
            ? null
            : String(profile.equipped_sticker_pack_key),
        equipped_sticker_flag_code:
          profile.equipped_sticker_flag_code === null || profile.equipped_sticker_flag_code === undefined
            ? null
            : String(profile.equipped_sticker_flag_code),
      }];
    });
  }

  async listDailyDatesForSessions(sessionIds: readonly string[]) {
    if (sessionIds.length === 0) return [];
    const response = await this.client
      .from("results")
      .select(
        "session_id, date_key, flag_code, algorithm_version, flag_model_version, canonical_asset_hash",
      )
      .eq("mode", "daily")
      .in("session_id", [...sessionIds]);
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) => {
      if (row.date_key === null) return [];
      const flagModelVersion = nullableString(row.flag_model_version);
      const canonicalAssetHash = nullableString(row.canonical_asset_hash);
      assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
      return [{
        session_id: String(row.session_id),
        date_key: String(row.date_key),
        flag_code: String(row.flag_code),
        algorithm_version: String(row.algorithm_version),
        flag_model_version: flagModelVersion,
        canonical_asset_hash: canonicalAssetHash,
      }];
    });
  }

  async getRankingProfile(sessionId: string) {
    const response = await this.client
      .from("anonymous_sessions")
      .select("public_display_name, ranking_visible, recall_ranking_visible")
      .eq("id", sessionId)
      .single();
    assertNoError(response.error);
    return {
      display_name: response.data?.public_display_name ?? null,
      ranking_visible: response.data?.ranking_visible === true,
      recall_ranking_visible: response.data?.recall_ranking_visible === true,
    };
  }

  async updateRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "ranking_visible"> & {
      display_name_key: string | null;
    },
  ) {
    const response = await this.client
      .from("anonymous_sessions")
      .update({
        public_display_name: profile.display_name,
        public_display_name_key: profile.display_name_key,
        ranking_visible: profile.ranking_visible,
      })
      .eq("id", sessionId)
      .select("public_display_name, ranking_visible, recall_ranking_visible")
      .single();
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("That public name is already in use.");
    }
    assertNoError(response.error);
    return {
      display_name: response.data?.public_display_name ?? null,
      ranking_visible: response.data?.ranking_visible === true,
      recall_ranking_visible: response.data?.recall_ranking_visible === true,
    };
  }

  async updateRecallRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "recall_ranking_visible"> & {
      display_name_key: string | null;
    },
  ) {
    const response = await this.client
      .from("anonymous_sessions")
      .update({
        public_display_name: profile.display_name,
        public_display_name_key: profile.display_name_key,
        recall_ranking_visible: profile.recall_ranking_visible,
      })
      .eq("id", sessionId)
      .select("public_display_name, ranking_visible, recall_ranking_visible")
      .single();
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("That public name is already in use.");
    }
    assertNoError(response.error);
    return {
      display_name: response.data?.public_display_name ?? null,
      ranking_visible: response.data?.ranking_visible === true,
      recall_ranking_visible: response.data?.recall_ranking_visible === true,
    };
  }

  async getPublicProfileByOwner(sessionId: string) {
    const response = await this.client.rpc("get_public_profile_owner_v1", {
      p_session_id: sessionId,
    });
    assertNoError(response.error);
    if (!response.data) return undefined;
    return normalizePublicProfile(response.data);
  }

  async findPublishedPublicProfile(publicKey: string) {
    const response = await this.client.rpc("get_public_profile_by_key_v1", {
      p_public_key: publicKey,
    });
    assertNoError(response.error);
    if (!response.data) return undefined;
    return normalizePublicProfile(response.data);
  }

  async listPublishedPublicProfiles(sessionIds: readonly string[]) {
    const uniqueIds = [...new Set(sessionIds)];
    if (uniqueIds.length === 0) return [];
    const response = await this.client
      .from("public_profiles")
      .select("owner_session_id, public_key, enabled, revision, created_at, published_at, updated_at")
      .in("owner_session_id", uniqueIds)
      .eq("enabled", true);
    assertNoError(response.error);
    return (response.data ?? []).map(normalizePublicProfileRow);
  }

  async mutatePublicProfile(input: Parameters<VexleDatabase["mutatePublicProfile"]>[0]) {
    const response = await this.client.rpc("mutate_public_profile_v1", {
      p_session_id: input.sessionId,
      p_action: input.action,
      p_request_id: input.requestId,
      p_public_key: input.publicKey,
      p_display_name: input.displayName,
      p_display_name_key: input.displayNameKey,
      p_now: input.now,
    });
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("PUBLIC_PROFILE_NAME_OR_KEY_CONFLICT");
    }
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (response.data ?? {}) as Record<string, unknown>;
    return {
      ...normalizePublicProfile(raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async findDailyResult(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "daily")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeResult(response.data) : undefined;
  }

  async findArchiveResult(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeResult(response.data) : undefined;
  }

  async listArchiveResultSummaries(sessionId: string) {
    const response = await this.client
      .from("results")
      .select("id,date_key,created_at")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .order("date_key", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) => {
      const id = Number(row.id);
      const dateKey = typeof row.date_key === "string" ? row.date_key : null;
      const createdAt = Number(row.created_at);
      if (!Number.isSafeInteger(id) || id < 1 || !dateKey || !Number.isFinite(createdAt)) {
        throw new DatabaseValidationError("Archive result summary is invalid.");
      }
      return [{ id, date_key: dateKey, created_at: createdAt }];
    });
  }

  async findResultById(resultId: number) {
    const response = await this.client
      .from("results")
      .select("*")
      .eq("id", resultId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeResult(response.data) : undefined;
  }

  async countRecentResults(sessionId: string, since: number) {
    const response = await this.client
      .from("results")
      .select("id", { count: "exact", head: true })
      .eq("session_id", sessionId)
      .gte("created_at", since);
    assertNoError(response.error);
    return response.count ?? 0;
  }

  async insertResult(result: ResultInsert) {
    assertFlagModelProvenancePair(
      result.flag_model_version,
      result.canonical_asset_hash,
    );
    assertPackContentVersion(result.pack_content_version);
    const gradeSnapshot = resolveResultGradeSnapshot(
      result.score,
      result.grade_label,
      result.grade_config_version,
    );
    const response = await this.client.from("results").insert({
      ...result,
      grade_label: gradeSnapshot.label,
      grade_config_version: gradeSnapshot.version,
    }).select("*").single();
    assertNoError(response.error);
    return normalizeResult(response.data as Record<string, unknown>);
  }

  async materializeBountyBoard(input: BountyBoardRecord) {
    assertBountyBoardRecord(input);
    const raw = await runBountyRpc(() => this.client.rpc("materialize_bounty_board_v1", {
      p_board: input.board,
      p_targets: input.targets,
    }));
    return normalizeBountyBoardRecord(raw.record ?? raw);
  }

  async findBountyBoard(dateKey: string) {
    if (!DATE_KEY_PATTERN.test(dateKey)) {
      throw new DatabaseValidationError("The Daily Bounty date key is invalid.");
    }
    const boardResponse = await this.client
      .from("bounty_boards")
      .select("*")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(boardResponse.error);
    if (!boardResponse.data) return undefined;
    const targetResponse = await this.client
      .from("bounty_board_targets")
      .select("*")
      .eq("board_id", String(boardResponse.data.id))
      .order("position", { ascending: true });
    assertNoError(targetResponse.error);
    return normalizeBountyBoardRecord({
      board: boardResponse.data,
      targets: targetResponse.data ?? [],
    });
  }

  async insertBountyResult(input: Parameters<VexleDatabase["insertBountyResult"]>[0]) {
    assertBountyMutationIdentity(input.sessionId, input.resultKey);
    if (!DATE_KEY_PATTERN.test(input.dateKey) || !input.targetKey) {
      throw new DatabaseValidationError("The Daily Bounty result identity is invalid.");
    }
    assertFlagModelProvenancePair(
      input.result.flag_model_version,
      input.result.canonical_asset_hash,
    );
    const raw = await runBountyRpc(() => this.client.rpc("insert_bounty_result_v1", {
      p_session_id: input.sessionId,
      p_result_key: input.resultKey,
      p_date_key: input.dateKey,
      p_target_key: input.targetKey,
      p_result: input.result,
      p_now: input.now,
    }));
    return normalizeResult((raw.result ?? raw) as Record<string, unknown>);
  }

  async findBountyResultByKey(sessionId: string, resultKey: string) {
    assertBountyMutationIdentity(sessionId, resultKey);
    const ownerId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", ownerId)
      .eq("mode", "bounty")
      .eq("bounty_result_key", resultKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeResult(response.data as Record<string, unknown>) : undefined;
  }

  async listBountyResults(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("results")
      .select("*")
      .eq("session_id", ownerId)
      .eq("mode", "bounty")
      .eq("bounty_board_id", boardId)
      .order("created_at", { ascending: false })
      .order("id", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeResult(row as Record<string, unknown>));
  }

  async listBountyClaims(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("bounty_claims")
      .select("*")
      .eq("owner_id", ownerId)
      .eq("board_id", boardId)
      .order("claimed_at", { ascending: true })
      .order("id", { ascending: true });
    assertNoError(response.error);
    return (response.data ?? []).map((row) =>
      normalizeBountyClaim(row as Record<string, unknown>),
    );
  }

  async findBountyReward(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("bounty_rewards")
      .select("*")
      .eq("owner_id", ownerId)
      .eq("board_id", boardId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data
      ? normalizeBountyReward(response.data as Record<string, unknown>)
      : undefined;
  }

  async claimBountyTarget(input: Parameters<VexleDatabase["claimBountyTarget"]>[0]) {
    assertBountyMutationIdentity(
      input.sessionId,
      input.resultKey,
      input.requestId,
      input.claimId,
      input.starterGrantId,
    );
    const raw = await runBountyRpc(() => this.client.rpc("claim_bounty_target_v1", {
      p_session_id: input.sessionId,
      p_date_key: input.dateKey,
      p_target_key: input.targetKey,
      p_result_key: input.resultKey,
      p_request_id: input.requestId,
      p_request_digest: input.requestDigest,
      p_roll_basis_points: input.rollBasisPoints,
      p_candidate_keys: input.candidateKeys,
      p_claim_id: input.claimId,
      p_starter_grant_id: input.starterGrantId,
      p_starter_pack_key: input.starterPackKey,
      p_now: input.now,
    }));
    const claim = normalizeBountyClaim((raw.claim ?? {}) as Record<string, unknown>);
    return {
      claim,
      award: await this.hydrateGrowthAward(
        claim.owner_id,
        (raw.growth ?? {}) as Record<string, unknown>,
        raw.deduplicated === true,
      ),
      deduplicated: raw.deduplicated === true,
    };
  }

  async claimBountyReward(input: Parameters<VexleDatabase["claimBountyReward"]>[0]) {
    assertBountyMutationIdentity(
      input.sessionId,
      input.requestId,
      input.rewardId,
      ...(input.grantId ? [input.grantId] : []),
    );
    for (const pack of input.eligiblePacks) assertPackContentVersion(pack.contentVersion);
    const raw = await runBountyRpc(() => this.client.rpc("claim_bounty_reward_v1", {
      p_session_id: input.sessionId,
      p_date_key: input.dateKey,
      p_request_id: input.requestId,
      p_request_digest: input.requestDigest,
      p_reward_id: input.rewardId,
      p_grant_id: input.grantId,
      p_selection: input.selection.kind === "pack"
        ? { kind: "pack", pack_key: input.selection.packKey }
        : { kind: "all_owned" },
      p_eligible_packs: input.eligiblePacks.map((pack) => ({
        pack_key: pack.packKey,
        content_version: pack.contentVersion,
      })),
      p_now: input.now,
    }));
    return {
      reward: normalizeBountyReward((raw.reward ?? {}) as Record<string, unknown>),
      grant: raw.grant
        ? normalizeAccessGrant(raw.grant as Record<string, unknown>)
        : null,
      deduplicated: raw.deduplicated === true,
    };
  }

  async createDrawChallenge(input: Parameters<VexleDatabase["createDrawChallenge"]>[0]) {
    const rateWindowStartsAt = input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS;
    const maxCreates = input.maxCreates ?? DRAW_CHALLENGE_MAX_CREATES;
    const data = await runChallengeRpc(() => this.client.rpc("create_draw_challenge_v1", {
      p_id: input.id,
      p_creator_entry_id: input.creatorEntryId,
      p_creator_session_id: input.creatorSessionId,
      p_source_result_id: input.sourceResultId,
      p_request_id: input.requestId,
      p_token_hash: input.tokenHash,
      p_grade_config_version: input.gradeConfigVersion,
      p_rules_version: input.rulesVersion,
      p_expires_at: input.expiresAt,
      p_rate_window_starts_at: rateWindowStartsAt,
      p_max_creates: maxCreates,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeDrawChallengeRecord(raw.record ?? raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async createDrawChallengeRematch(
    input: Parameters<VexleDatabase["createDrawChallengeRematch"]>[0],
  ) {
    const data = await runChallengeRpc(() => this.client.rpc("create_draw_challenge_rematch_v1", {
      p_id: input.id,
      p_creator_entry_id: input.creatorEntryId,
      p_parent_token_hash: input.parentTokenHash,
      p_creator_session_id: input.creatorSessionId,
      p_request_id: input.requestId,
      p_token_hash: input.tokenHash,
      p_rules_version: input.rulesVersion,
      p_expires_at: input.expiresAt,
      p_rate_window_starts_at:
        input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS,
      p_max_creates: input.maxCreates ?? DRAW_CHALLENGE_MAX_CREATES,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeDrawChallengeRecord(raw.record ?? raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async findDrawChallengeByTokenHash(tokenHash: string) {
    const response = await this.client.rpc("get_draw_challenge_by_token_hash_v2", {
      p_token_hash: tokenHash,
    });
    assertNoError(response.error);
    return response.data ? normalizeDrawChallengeRecord(response.data) : undefined;
  }

  async listDrawChallengeChain(input: Parameters<VexleDatabase["listDrawChallengeChain"]>[0]) {
    const data = await runChallengeRpc(() => this.client.rpc("get_draw_challenge_chain_v1", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_max_records: input.maxRecords ?? DRAW_CHALLENGE_CHAIN_MAX_RECORDS,
    }));
    if (!Array.isArray(data)) {
      throw new Error("The Draw Challenge chain response is invalid.");
    }
    return data.map(normalizeDrawChallengeHistoryRecord);
  }

  async cancelDrawChallenge(input: Parameters<VexleDatabase["cancelDrawChallenge"]>[0]) {
    const data = await runChallengeRpc(() => this.client.rpc("cancel_draw_challenge_v1", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_cancel_request_id: input.requestId,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeDrawChallengeRecord(raw.record ?? raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async findDrawChallengeByCreatorRequest(sessionId: string, requestId: string) {
    const response = await this.client.rpc("get_draw_challenge_by_request_v2", {
      p_creator_session_id: sessionId,
      p_request_id: requestId,
    });
    assertNoError(response.error);
    return response.data ? normalizeDrawChallengeRecord(response.data) : undefined;
  }

  async countRecentDrawChallenges(sessionId: string, since: number) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const response = await this.client
      .from("draw_challenges")
      .select("id", { count: "exact", head: true })
      .eq("creator_session_id", ownerSessionId)
      .gte("created_at", since);
    assertNoError(response.error);
    return response.count ?? 0;
  }

  async acceptDrawChallenge(input: {
    tokenHash: string;
    sessionId: string;
    opponentEntryId: string;
    now: number;
  }) {
    const data = await runChallengeRpc(() => this.client.rpc("accept_draw_challenge_v2", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_opponent_entry_id: input.opponentEntryId,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    return {
      record: normalizeDrawChallengeRecord(raw.record ?? raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async completeDrawChallengeWithExistingResult(input: {
    tokenHash: string;
    sessionId: string;
    submissionRequestId: string;
    now: number;
  }) {
    const data = await runChallengeRpc(() => this.client.rpc("complete_draw_challenge_existing_v1", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_submission_request_id: input.submissionRequestId,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    const record = normalizeDrawChallengeRecord(raw.record ?? raw);
    if (!record.opponentResult) throw new Error("The completed Challenge result is missing.");
    return {
      record,
      result: record.opponentResult,
      deduplicated: raw.deduplicated === true,
    };
  }

  async completeDrawChallengeWithNewResult(input: Parameters<VexleDatabase["completeDrawChallengeWithNewResult"]>[0]) {
    assertFlagModelProvenancePair(
      input.result.flag_model_version,
      input.result.canonical_asset_hash,
    );
    const data = await runChallengeRpc(() => this.client.rpc("complete_draw_challenge_new_v2", {
      p_token_hash: input.tokenHash,
      p_session_id: input.sessionId,
      p_submission_request_id: input.submissionRequestId,
      p_result: input.result,
      p_rate_window_starts_at: input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS,
      p_max_results: input.maxResults ?? DRAW_CHALLENGE_MAX_RESULTS,
      p_now: input.now,
    }));
    const raw = (data ?? {}) as Record<string, unknown>;
    const record = normalizeDrawChallengeRecord(raw.record ?? raw);
    const resultRaw = raw.result as Record<string, unknown> | null | undefined;
    const result = resultRaw
      ? normalizeResult(resultRaw)
      : record.creatorEntry.session_id === input.sessionId
        ? record.creatorResult
        : record.opponentResult;
    if (!result) throw new Error("The completed Challenge result is missing.");
    return {
      record,
      result,
      deduplicated: raw.deduplicated === true,
    };
  }

  async findRecallRun(sessionId: string, runId: string) {
    const response = await this.client
      .from("recall_runs")
      .select("*")
      .eq("id", runId)
      .eq("session_id", sessionId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeRecallRun(response.data) : undefined;
  }

  async findRecallRunById(runId: string) {
    const response = await this.client
      .from("recall_runs")
      .select("*")
      .eq("id", runId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeRecallRun(response.data) : undefined;
  }

  async findDailyRecallRun(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("recall_runs")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "daily")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeRecallRun(response.data) : undefined;
  }

  async findArchiveRecallRun(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("recall_runs")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeRecallRun(response.data) : undefined;
  }

  async listArchiveRecallRunSummaries(sessionId: string) {
    const response = await this.client
      .from("recall_runs")
      .select("date_key, status, updated_at")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .not("date_key", "is", null)
      .order("date_key", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) =>
      row.date_key === null
        ? []
        : [{
            date_key: String(row.date_key),
            status: row.status as RecallRunStatus,
            updated_at: Number(row.updated_at),
          }],
    );
  }

  async listRecallRankingRows(startsOn: string, endsOn: string) {
    const response = await this.client
      .from("recall_runs")
      .select(
        "*, anonymous_sessions!inner(public_display_name, recall_ranking_visible, equipped_sticker_pack_key, equipped_sticker_flag_code)",
      )
      .eq("mode", "daily")
      .eq("status", "completed")
      .gte("date_key", startsOn)
      .lte("date_key", endsOn)
      .not("completed_at", "is", null);
    assertNoError(response.error);
    return (response.data ?? []).map((row) => {
      const related = Array.isArray(row.anonymous_sessions)
        ? row.anonymous_sessions[0]
        : row.anonymous_sessions;
      const profile = (related ?? {}) as Record<string, unknown>;
      return {
        ...normalizeRecallRun(row as Record<string, unknown>),
        public_display_name:
          profile.public_display_name === null || profile.public_display_name === undefined
            ? null
            : String(profile.public_display_name),
        recall_ranking_visible: profile.recall_ranking_visible === true,
        equipped_sticker_pack_key:
          profile.equipped_sticker_pack_key === null || profile.equipped_sticker_pack_key === undefined
            ? null
            : String(profile.equipped_sticker_pack_key),
        equipped_sticker_flag_code:
          profile.equipped_sticker_flag_code === null || profile.equipped_sticker_flag_code === undefined
            ? null
            : String(profile.equipped_sticker_flag_code),
      };
    });
  }

  async listDailyRecallRunsForSessions(sessionIds: readonly string[]) {
    if (sessionIds.length === 0) return [];
    const response = await this.client
      .from("recall_runs")
      .select("*")
      .eq("mode", "daily")
      .eq("status", "completed")
      .in("session_id", [...sessionIds])
      .not("completed_at", "is", null);
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeRecallRun(row));
  }

  async listRecallRoundsForRuns(runIds: readonly string[]) {
    if (runIds.length === 0) return [];
    const response = await this.client
      .from("recall_rounds")
      .select("*")
      .in("run_id", [...runIds])
      .order("run_id", { ascending: true })
      .order("round_index", { ascending: true });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeRecallRound(row));
  }

  async insertRecallRun(run: RecallRunInsert, rounds: RecallRoundInsert[]) {
    assertPackContentVersion(run.pack_content_version);
    for (const round of rounds) {
      assertFlagModelProvenancePair(
        round.flag_model_version,
        round.canonical_asset_hash,
      );
    }
    const created = await this.client.from("recall_runs").insert(run).select("*").single();
    if (created.error?.code === "23505") {
      throw new DatabaseConflictError("A Daily Recall run already exists.");
    }
    assertNoError(created.error);
    const insertedRounds = await this.client.from("recall_rounds").insert(rounds);
    if (insertedRounds.error) {
      await this.client.from("recall_runs").delete().eq("id", run.id);
      assertNoError(insertedRounds.error);
    }
    return normalizeRecallRun(created.data as Record<string, unknown>);
  }

  async updateRecallRun(sessionId: string, runId: string, patch: RecallRunPatch) {
    const response = await this.client
      .from("recall_runs")
      .update(patch)
      .eq("id", runId)
      .eq("session_id", sessionId)
      .select("*")
      .single();
    assertNoError(response.error);
    return normalizeRecallRun(response.data as Record<string, unknown>);
  }

  async listRecallRounds(runId: string) {
    const response = await this.client
      .from("recall_rounds")
      .select("*")
      .eq("run_id", runId)
      .order("round_index", { ascending: true });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeRecallRound(row));
  }

  async startRecallRound(
    runId: string,
    roundIndex: number,
    times: Pick<RecallRoundRow, "flash_started_at" | "flash_starts_at" | "flash_ends_at">,
  ) {
    const response = await this.client
      .from("recall_rounds")
      .update(times)
      .eq("run_id", runId)
      .eq("round_index", roundIndex)
      .is("flash_started_at", null)
      .select("*")
      .maybeSingle();
    assertNoError(response.error);
    if (response.data) return normalizeRecallRound(response.data);
    const existing = await this.client
      .from("recall_rounds")
      .select("*")
      .eq("run_id", runId)
      .eq("round_index", roundIndex)
      .single();
    assertNoError(existing.error);
    return normalizeRecallRound(existing.data as Record<string, unknown>);
  }

  async selectRecallTemplate(runId: string, roundIndex: number, templateId: BuildTemplateId) {
    const response = await this.client
      .from("recall_rounds")
      .update({ selected_template_id: templateId })
      .eq("run_id", runId)
      .eq("round_index", roundIndex)
      .is("submitted_at", null)
      .select("*")
      .single();
    assertNoError(response.error);
    return normalizeRecallRound(response.data as Record<string, unknown>);
  }

  async submitRecallRound(
    runId: string,
    roundIndex: number,
    patch: Pick<
      RecallRoundRow,
      | "colors_by_region"
      | "accuracy"
      | "memory_strength"
      | "base_points"
      | "final_points"
      | "response_ms"
      | "shape_correct"
      | "submitted_at"
    >,
  ) {
    const response = await this.client
      .from("recall_rounds")
      .update(patch)
      .eq("run_id", runId)
      .eq("round_index", roundIndex)
      .is("submitted_at", null)
      .select("*")
      .maybeSingle();
    assertNoError(response.error);
    if (response.data) return normalizeRecallRound(response.data);
    const existing = await this.client
      .from("recall_rounds")
      .select("*")
      .eq("run_id", runId)
      .eq("round_index", roundIndex)
      .single();
    assertNoError(existing.error);
    return normalizeRecallRound(existing.data as Record<string, unknown>);
  }

  async listCompletedDailyRecallDates(sessionId: string) {
    const response = await this.client
      .from("recall_runs")
      .select("date_key")
      .eq("session_id", sessionId)
      .eq("mode", "daily")
      .eq("status", "completed");
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) =>
      row.date_key === null ? [] : [String(row.date_key)],
    );
  }

  async getGrowthProgress(sessionId: string) {
    const response = await this.client
      .from("play_progress")
      .select("*")
      .eq("session_id", sessionId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeGrowthProgress(response.data) : undefined;
  }

  async awardGrowthSteps(input: {
    sessionId: string;
    sourceKey: string;
    sourceType: GrowthSourceType;
    mode: "daily" | "practice" | "bounty";
    dateKey: string;
    requestedSteps: number;
    reason: string;
    rollBasisPoints: number;
    candidateKeys: string[];
    claimId: string;
    starterGrantId: string;
    starterPackKey: string;
    now: number;
  }) {
    const response = await this.client.rpc("process_growth_play", {
      p_session_id: input.sessionId,
      p_source_key: input.sourceKey,
      p_source_type: input.sourceType,
      p_mode: input.mode,
      p_date_key: input.dateKey,
      p_requested_steps: input.requestedSteps,
      p_reason: input.reason,
      p_roll_basis_points: input.rollBasisPoints,
      p_candidate_keys: input.candidateKeys,
      p_claim_id: input.claimId,
      p_starter_grant_id: input.starterGrantId,
      p_starter_pack_key: input.starterPackKey,
      p_now: input.now,
    });
    assertNoError(response.error);
    const raw = Array.isArray(response.data) ? response.data[0] : response.data;
    if (!raw) throw new Error("Growth progress was not returned.");
    return this.hydrateGrowthAward(input.sessionId, raw as Record<string, unknown>);
  }

  async findGrowthAward(sessionId: string, sourceKey: string) {
    const response = await this.client
      .from("growth_step_events")
      .select("*")
      .eq("session_id", sessionId)
      .eq("source_key", sourceKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data
      ? this.hydrateGrowthAward(sessionId, response.data as Record<string, unknown>, true)
      : undefined;
  }

  async listGrowthClaims(sessionId: string) {
    const response = await this.client
      .from("growth_reward_claims")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeGrowthClaim(row));
  }

  async listAccessGrants(sessionId: string) {
    const response = await this.client
      .from("access_grants")
      .select("*")
      .eq("session_id", sessionId)
      .eq("entitlement_type", "growth_pack")
      .is("revoked_at", null)
      .order("granted_at", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeAccessGrant(row));
  }

  async claimGrowthReward(input: {
    sessionId: string;
    claimId: string;
    packKey: string;
    grantId: string;
    now: number;
  }) {
    const response = await this.client.rpc("claim_growth_reward", {
      p_session_id: input.sessionId,
      p_claim_id: input.claimId,
      p_pack_key: input.packKey,
      p_grant_id: input.grantId,
      p_now: input.now,
    });
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("That Growth Pack is already unlocked.");
    }
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("The Growth reward could not be claimed.");
    const [claimResponse, grantResponse] = await Promise.all([
      this.client
        .from("growth_reward_claims")
        .select("*")
        .eq("id", input.claimId)
        .eq("session_id", input.sessionId)
        .single(),
      this.client
        .from("access_grants")
        .select("*")
        .eq("id", String(raw.grant_id))
        .eq("session_id", input.sessionId)
        .single(),
    ]);
    assertNoError(claimResponse.error);
    assertNoError(grantResponse.error);
    return {
      claim: normalizeGrowthClaim(claimResponse.data as Record<string, unknown>),
      grant: normalizeAccessGrant(grantResponse.data as Record<string, unknown>),
      deduplicated: raw.deduplicated === true,
    };
  }

  async findBuildRun(sessionId: string, runId: string) {
    const response = await this.client
      .from("build_runs")
      .select("*")
      .eq("id", runId)
      .eq("session_id", sessionId)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeBuildRun(response.data) : undefined;
  }

  async findDailyBuildRun(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("build_runs")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "daily")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeBuildRun(response.data) : undefined;
  }

  async findArchiveBuildRun(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("build_runs")
      .select("*")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeBuildRun(response.data) : undefined;
  }

  async listArchiveBuildRunSummaries(sessionId: string) {
    const response = await this.client
      .from("build_runs")
      .select("date_key, status, updated_at")
      .eq("session_id", sessionId)
      .eq("mode", "archive")
      .not("date_key", "is", null)
      .order("date_key", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).flatMap((row) =>
      row.date_key === null
        ? []
        : [{
            date_key: String(row.date_key),
            status: row.status as BuildRunStatus,
            updated_at: Number(row.updated_at),
          }],
    );
  }

  async insertBuildRun(run: BuildRunInsert) {
    assertFlagModelProvenancePair(run.flag_model_version, run.canonical_asset_hash);
    assertPackContentVersion(run.pack_content_version);
    const response = await this.client.from("build_runs").insert(run).select("*").single();
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("A Daily Build run already exists.");
    }
    assertNoError(response.error);
    return normalizeBuildRun(response.data as Record<string, unknown>);
  }

  async updateBuildRun(
    sessionId: string,
    runId: string,
    patch: Partial<Pick<BuildRunRow, "status" | "attempts_used" | "growth_steps_awarded" | "growth_reason" | "growth_processed_at" | "updated_at" | "completed_at">>,
  ) {
    const response = await this.client
      .from("build_runs")
      .update(patch)
      .eq("id", runId)
      .eq("session_id", sessionId)
      .select("*")
      .single();
    assertNoError(response.error);
    return normalizeBuildRun(response.data as Record<string, unknown>);
  }

  async listBuildAttempts(runId: string) {
    const response = await this.client
      .from("build_attempts")
      .select("*")
      .eq("run_id", runId)
      .order("attempt_index", { ascending: true });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeBuildAttempt(row));
  }

  async insertBuildAttempt(attempt: BuildAttemptInsert) {
    const response = await this.client
      .from("build_attempts")
      .insert(attempt)
      .select("*")
      .single();
    if (response.error?.code === "23505") {
      throw new DatabaseConflictError("That Build attempt already exists.");
    }
    assertNoError(response.error);
    return normalizeBuildAttempt(response.data as Record<string, unknown>);
  }

  async commitBuildAttempt(input: {
    sessionId: string;
    attempt: BuildAttemptInsert;
    nextStatus: BuildRunStatus;
    now: number;
  }) {
    const response = await this.client.rpc("commit_build_attempt", {
      p_session_id: input.sessionId,
      p_run_id: input.attempt.run_id,
      p_attempt_id: input.attempt.id,
      p_attempt_index: input.attempt.attempt_index,
      p_template_id: input.attempt.template_id,
      p_colors_by_region: input.attempt.colors_by_region,
      p_score: input.attempt.score,
      p_shape_correct: input.attempt.shape_correct,
      p_feedback: input.attempt.feedback,
      p_next_status: input.nextStatus,
      p_now: input.now,
    });
    if (
      response.error?.code === "23505" ||
      /attempt|already complete|out of order/i.test(response.error?.message ?? "")
    ) {
      throw new DatabaseConflictError(response.error?.message ?? "The Build attempt conflicts with saved state.");
    }
    assertNoError(response.error);
    const raw = response.data as Record<string, unknown> | null;
    if (!raw) throw new Error("The Build attempt was not committed.");
    return {
      run: normalizeBuildRun(raw),
      deduplicated: raw.deduplicated === true,
    };
  }

  async getBuildStatsRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<BuildStatsRowsRecord> {
    if (!Number.isSafeInteger(snapshotAt) || snapshotAt < 0) {
      throw new DatabaseValidationError("Build Stats snapshot time is invalid.");
    }

    const response = await this.client.rpc("get_build_stats_snapshot_v1", {
      p_session_id: sessionId,
      p_snapshot_at: snapshotAt,
    });
    assertNoError(response.error);
    if (!response.data || typeof response.data !== "object" || Array.isArray(response.data)) {
      throw new DatabaseValidationError("Build Stats snapshot response is invalid.");
    }
    const raw = response.data as Record<string, unknown>;
    if (
      raw.version !== 1 ||
      raw.snapshot_at !== snapshotAt ||
      !Array.isArray(raw.runs) ||
      !Array.isArray(raw.attempts) ||
      raw.runs.some((row) => !row || typeof row !== "object" || Array.isArray(row)) ||
      raw.attempts.some((row) => !row || typeof row !== "object" || Array.isArray(row))
    ) {
      throw new DatabaseValidationError("Build Stats snapshot response is invalid.");
    }

    const runs = raw.runs.map((row) =>
      normalizeBuildStatsRun(row as Record<string, unknown>),
    );
    runs.sort(
      (left, right) =>
        right.completed_at - left.completed_at || right.id.localeCompare(left.id),
    );
    const runIds = new Set(runs.map((run) => run.id));
    const attempts = raw.attempts.map((row) =>
      cloneBuildAttempt(normalizeBuildAttempt(row as Record<string, unknown>)),
    );
    if (attempts.some((attempt) => !runIds.has(attempt.run_id))) {
      throw new DatabaseValidationError("Build Stats snapshot contains an unscoped attempt.");
    }
    attempts.sort(
      (left, right) =>
        left.run_id.localeCompare(right.run_id) || left.attempt_index - right.attempt_index,
    );
    return {
      runs: runs.map((run) => ({ ...run })),
      attempts: attempts.map(cloneBuildAttempt),
    };
  }

  async listPackProgress(sessionId: string, packKey?: string) {
    let query = this.client
      .from("pack_progress")
      .select("*")
      .eq("session_id", sessionId)
      .order("updated_at", { ascending: false });
    if (packKey) query = query.eq("pack_key", packKey);
    const response = await query;
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizePackProgress(row));
  }

  async hasPackTrophy(sessionId: string, packKey: string, contentVersion?: string) {
    let query = this.client
      .from("pack_trophies")
      .select("pack_key", { count: "exact", head: true })
      .eq("session_id", sessionId)
      .eq("pack_key", packKey);
    if (contentVersion) query = query.eq("content_version", contentVersion);
    const response = await query;
    assertNoError(response.error);
    return (response.count ?? 0) > 0;
  }

  async recordPackScore(input: {
    sessionId: string;
    packKey: string;
    flagCode: string;
    score: number;
    activity: PackActivity;
    sourceKey: string;
    stickerThreshold: number;
    packFlagCount: number;
    contentVersion: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }) {
    assertFlagModelProvenancePair(input.flagModelVersion, input.canonicalAssetHash);
    assertPackContentVersion(input.contentVersion);
    const response = await this.client.rpc("record_pack_score", {
      p_session_id: input.sessionId,
      p_pack_key: input.packKey,
      p_flag_code: input.flagCode,
      p_score: input.score,
      p_activity: input.activity,
      p_source_key: input.sourceKey,
      p_sticker_threshold: input.stickerThreshold,
      p_pack_flag_count: input.packFlagCount,
      p_content_version: input.contentVersion,
      p_now: input.now,
      p_flag_model_version: input.flagModelVersion ?? null,
      p_canonical_asset_hash: input.canonicalAssetHash ?? null,
    });
    assertNoError(response.error);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("Pack progress was not returned.");
    return {
      progress: normalizePackProgress(raw),
      stickerEarned: raw.sticker_earned === true,
      trophyEarned: raw.trophy_earned === true,
      deduplicated: raw.deduplicated === true,
    };
  }

  async listArchiveUnlocks(sessionId: string) {
    const response = await this.client
      .from("archive_unlocks")
      .select("*")
      .eq("session_id", sessionId)
      .order("date_key", { ascending: false });
    assertNoError(response.error);
    return (response.data ?? []).map((row) => normalizeArchiveUnlock(row));
  }

  async findArchiveUnlock(sessionId: string, dateKey: string) {
    const response = await this.client
      .from("archive_unlocks")
      .select("*")
      .eq("session_id", sessionId)
      .eq("date_key", dateKey)
      .limit(1)
      .maybeSingle();
    assertNoError(response.error);
    return response.data ? normalizeArchiveUnlock(response.data) : undefined;
  }

  async unlockArchiveDaily(input: {
    sessionId: string;
    dateKey: string;
    flagCode: string;
    requestId: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }) {
    assertFlagModelProvenancePair(input.flagModelVersion, input.canonicalAssetHash);
    const response = await this.client.rpc("unlock_archive_daily", {
      p_session_id: input.sessionId,
      p_date_key: input.dateKey,
      p_flag_code: input.flagCode,
      p_request_id: input.requestId,
      p_now: input.now,
      p_flag_model_version: input.flagModelVersion ?? null,
      p_canonical_asset_hash: input.canonicalAssetHash ?? null,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("Archive unlock was not returned.");
    return {
      unlock: normalizeArchiveUnlock(raw),
      archiveKeys: Number(raw.archive_keys),
      deduplicated: raw.deduplicated === true,
    };
  }

  async completeArchiveUnlock(input: {
    sessionId: string;
    dateKey: string;
    resultId: number;
    now: number;
  }) {
    const response = await this.client.rpc("complete_archive_unlock", {
      p_session_id: input.sessionId,
      p_date_key: input.dateKey,
      p_result_id: input.resultId,
      p_now: input.now,
    });
    if (response.error) throw new DatabaseConflictError(response.error.message);
    const raw = (Array.isArray(response.data) ? response.data[0] : response.data) as
      | Record<string, unknown>
      | undefined;
    if (!raw) throw new Error("Archive completion was not returned.");
    return normalizeArchiveUnlock(raw);
  }

  async deleteSessionData(sessionId: string) {
    const invalidatedChallenges = await this.client.rpc("delete_draw_challenges_for_owner_v1", {
      p_session_id: sessionId,
    });
    assertNoError(invalidatedChallenges.error);
    const deletedResults = await this.client
      .from("results")
      .delete({ count: "exact" })
      .eq("session_id", sessionId);
    assertNoError(deletedResults.error);

    const deletedSession = await this.client.from("anonymous_sessions").delete().eq("id", sessionId);
    assertNoError(deletedSession.error);
    return deletedResults.count ?? 0;
  }

  async healthCheck() {
    const response = await this.client.from("anonymous_sessions").select("id", { head: true, count: "exact" });
    assertNoError(response.error);
  }
}

class MemoryDatabase implements VexleDatabase {
  private readonly sessions = new Map<
    string,
    {
      createdAt: number;
      lastSeenAt: number;
      displayName: string | null;
      displayNameKey: string | null;
      rankingVisible: boolean;
      recallRankingVisible: boolean;
      equippedStickerPackKey: string | null;
      equippedStickerFlagCode: string | null;
      galleryRevision: number;
    }
  >();
  private readonly results: ResultRow[] = [];
  private readonly bountyBoards = new Map<string, BountyBoardRecord>();
  private readonly bountyClaims = new Map<string, BountyClaimRow>();
  private readonly bountyRewards = new Map<string, BountyRewardRow>();
  private readonly bountyIdempotencyReceipts = new Map<string, BountyIdempotencyReceiptMemory>();
  private readonly recallRuns = new Map<string, RecallRunRow>();
  private readonly recallRounds: RecallRoundRow[] = [];
  private readonly growthProgress = new Map<string, GrowthProgressRow>();
  private readonly growthEvents = new Map<
    string,
    GrowthAwardRow & {
      sourceType: GrowthSourceType;
      mode: "daily" | "practice" | "bounty";
      dateKey: string;
      createdAt: number;
      eventId: number;
    }
  >();
  private readonly growthClaims = new Map<string, GrowthClaimRow>();
  private readonly accessGrants = new Map<string, AccessGrantRow>();
  private readonly buildRuns = new Map<string, BuildRunRow>();
  private readonly buildAttempts: BuildAttemptRow[] = [];
  private readonly packProgress = new Map<string, PackProgressRow>();
  private readonly packScoreEvents = new Map<
    string,
    {
      sessionId: string;
      stickerEarned: boolean;
      trophyEarned: boolean;
      contentVersion: string;
      flagModelVersion: string | null;
      canonicalAssetHash: string | null;
    }
  >();
  private readonly packTrophies = new Map<string, number>();
  private readonly archiveUnlocks = new Map<string, ArchiveUnlockRow>();
  private readonly drawChallenges = new Map<string, DrawChallengeRow>();
  private readonly drawChallengeEntries = new Map<string, DrawChallengeEntryRow>();
  private readonly friendInvites = new Map<string, FriendInviteRow>();
  private readonly friendInviteRequests = new Map<string, FriendInviteRequestMemory>();
  private readonly friendConnections = new Map<string, FriendConnectionRow>();
  private readonly socialBlocks = new Map<string, SocialBlockRow>();
  private readonly socialReports = new Map<string, SocialReportRow>();
  private readonly socialSafetyReceipts = new Map<string, SocialSafetyReceiptMemory>();
  private readonly publicProfiles = new Map<string, PublicProfileRow>();
  private readonly publicProfileReceipts = new Map<string, PublicProfileReceiptMemory>();
  private readonly privateLeagues = new Map<string, PrivateLeagueRow>();
  private readonly privateLeagueMembers = new Map<string, PrivateLeagueMemberRow>();
  private readonly privateLeagueDailySnapshots = new Map<
    string,
    PrivateLeagueDailySnapshotRow
  >();
  private readonly privateLeagueReceipts = new Map<string, PrivateLeagueReceiptMemory>();
  private readonly privateActivityReads = new Map<string, PrivateActivityReadRow & {
    owner_session_id: string;
  }>();
  private readonly privateActivityMutationReceipts = new Map<
    string,
    PrivateActivityMutationReceiptMemory
  >();
  private readonly partyLobbies = new Map<string, PartyLobbyRow>();
  private readonly partyPlayers = new Map<string, PartyPlayerRow>();
  private readonly partyRounds = new Map<string, PartyRoundRow>();
  private readonly partyDrafts = new Map<string, PartyDraftRow>();
  private readonly partySubmissions = new Map<string, PartySubmissionRow>();
  private readonly partySpyRegions = new Map<string, PartySpyRegionRow>();
  private readonly partySpyVotes = new Map<string, PartySpyVoteRow>();
  private readonly partyRecapConsents = new Map<string, PartyRecapConsentRow>();
  private readonly partyRecapPublications = new Map<string, PartyRecapPublicationRow>();
  private readonly partyEvents: PartyEventRow[] = [];
  private readonly partyReceipts = new Map<string, PartyReceiptMemory>();
  private readonly partyJoinAttempts = new Map<string, number[]>();
  private readonly accounts = new Map<string, AccountRow>();
  private readonly accountSessions = new Map<string, AccountSessionRow>();
  private readonly accountOAuthIdentities = new Map<string, AccountOAuthIdentityRow>();
  private readonly accountPasswordCredentials = new Map<string, AccountPasswordCredentialRow>();
  private readonly accountAuthRateLimits = new Map<
    string,
    { windowStartedAt: number; attempts: number; blockedUntil: number | null; updatedAt: number }
  >();
  private readonly accountMergeTokens = new Map<string, AccountMergeTokenMemory>();
  private readonly trainingGoals = new Map<string, TrainingGoalRow>();
  private nextResultId = 1;
  private nextGrowthEventId = 1;
  private drawChallengeMutationTail: Promise<void> = Promise.resolve();
  private bountyMutationTail: Promise<void> = Promise.resolve();
  private friendInviteMutationTail: Promise<void> = Promise.resolve();
  private privateLeagueMutationTail: Promise<void> = Promise.resolve();
  private partyMutationTail: Promise<void> = Promise.resolve();
  private publicProfileMutationTail: Promise<void> = Promise.resolve();
  private accountOAuthMutationTail: Promise<void> = Promise.resolve();

  private async withAccountOAuthMutation<T>(operation: () => Promise<T>) {
    const previous = this.accountOAuthMutationTail;
    let release!: () => void;
    this.accountOAuthMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withDrawChallengeMutation<T>(operation: () => Promise<T>) {
    const previous = this.drawChallengeMutationTail;
    let release!: () => void;
    this.drawChallengeMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withBountyMutation<T>(operation: () => Promise<T>) {
    const previous = this.bountyMutationTail;
    let release!: () => void;
    this.bountyMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withPublicProfileMutation<T>(operation: () => Promise<T>) {
    const previous = this.publicProfileMutationTail;
    let release!: () => void;
    this.publicProfileMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withFriendInviteMutation<T>(operation: () => Promise<T>) {
    const previous = this.friendInviteMutationTail;
    let release!: () => void;
    this.friendInviteMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withPrivateLeagueMutation<T>(operation: () => Promise<T>) {
    const previous = this.privateLeagueMutationTail;
    let release!: () => void;
    this.privateLeagueMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private async withPartyMutation<T>(operation: () => Promise<T>) {
    const previous = this.partyMutationTail;
    let release!: () => void;
    this.partyMutationTail = new Promise<void>((resolve) => {
      release = resolve;
    });
    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }

  private friendInviteRequestKey(ownerSessionId: string, requestId: string) {
    return `${ownerSessionId}:${requestId}`;
  }

  private socialSafetyReceiptKey(actorSessionId: string, requestId: string) {
    return `${actorSessionId}:${requestId}`;
  }

  private socialPairBlocked(firstSessionId: string, secondSessionId: string) {
    return [...this.socialBlocks.values()].some(
      (block) =>
        block.status === "active" &&
        ((block.blocker_session_id === firstSessionId &&
          block.subject_session_id === secondSessionId) ||
          (block.blocker_session_id === secondSessionId &&
            block.subject_session_id === firstSessionId)),
    );
  }

  private privateLeagueReceiptKey(actorSessionId: string, requestId: string) {
    return `${actorSessionId}:${requestId}`;
  }

  private privateLeagueSnapshotKey(memberId: string, dateKey: string) {
    return `${memberId}:${dateKey}`;
  }

  private privateLeagueCounts(leagueId: string) {
    const members = [...this.privateLeagueMembers.values()].filter(
      (member) => member.league_id === leagueId,
    );
    return {
      active_count: members.filter((member) => member.status === "active").length,
      pending_count: members.filter((member) => member.status === "pending").length,
    };
  }

  private partyReceiptKey(actorSessionId: string, requestId: string) {
    return `${actorSessionId}:${requestId}`;
  }

  private partyRequestDigest(value: unknown) {
    return createHash("sha256").update(JSON.stringify(value)).digest("hex");
  }

  private partyDraftKey(roundId: string, playerId: string) {
    return `${roundId}:${playerId}`;
  }

  private partySpyRegionKey(roundId: string, playerId: string) {
    return `${roundId}:${playerId}`;
  }

  private partySpyVoteKey(roundId: string, playerId: string) {
    return `${roundId}:${playerId}`;
  }

  private partyRecapConsentKey(lobbyId: string, playerId: string) {
    return `${lobbyId}:${playerId}`;
  }

  private partyPlayersForLobby(lobbyId: string) {
    return [...this.partyPlayers.values()]
      .filter((player) => player.lobby_id === lobbyId)
      .sort(
        (left, right) =>
          left.join_order - right.join_order || left.id.localeCompare(right.id),
      );
  }

  private partyRoundForLobby(lobbyId: string) {
    return [...this.partyRounds.values()]
      .filter((round) => round.lobby_id === lobbyId)
      .sort((left, right) => right.round_index - left.round_index)[0] ?? null;
  }

  private partyPlayerForSession(lobbyId: string, sessionId: string) {
    return this.partyPlayersForLobby(lobbyId).find(
      (player) => player.session_id === sessionId && player.status !== "deleted",
    );
  }

  private clonePartyState(record: PartyStateRecord): PartyStateRecord {
    return {
      lobby: { ...record.lobby, pool_flag_codes: [...record.lobby.pool_flag_codes] },
      viewer: { ...record.viewer },
      players: record.players.map((player) => ({ ...player })),
      round: record.round ? { ...record.round } : null,
      draft: record.draft
        ? { ...record.draft, drawing_timeline: structuredClone(record.draft.drawing_timeline) }
        : null,
      submissions: record.submissions.map((submission) => ({
        ...submission,
        drawing_timeline: submission.drawing_timeline
          ? structuredClone(submission.drawing_timeline)
          : null,
      })),
      spyRegions: record.spyRegions.map((region) => ({
        ...region,
        drawing_timeline: region.drawing_timeline
          ? structuredClone(region.drawing_timeline)
          : null,
      })),
      spyVotes: record.spyVotes.map((vote) => ({ ...vote })),
    };
  }

  private partyState(lobby: PartyLobbyRow, viewer: PartyPlayerRow): PartyStateRecord {
    const round = this.partyRoundForLobby(lobby.id);
    const roundIds = new Set(
      [...this.partyRounds.values()]
        .filter((candidate) => candidate.lobby_id === lobby.id)
        .map((candidate) => candidate.id),
    );
    return this.clonePartyState({
      lobby,
      viewer,
      players: this.partyPlayersForLobby(lobby.id),
      round,
      draft: round
        ? this.partyDrafts.get(this.partyDraftKey(round.id, viewer.id)) ?? null
        : null,
      submissions: [...this.partySubmissions.values()]
        .filter((submission) => roundIds.has(submission.round_id))
        .sort(
          (left, right) =>
            left.placement - right.placement || left.player_id.localeCompare(right.player_id),
        ),
      spyRegions: [...this.partySpyRegions.values()]
        .filter((region) => roundIds.has(region.round_id))
        .sort(
          (left, right) =>
            left.turn_index - right.turn_index || left.player_id.localeCompare(right.player_id),
        ),
      spyVotes: [...this.partySpyVotes.values()]
        .filter((vote) => roundIds.has(vote.round_id))
        .sort((left, right) => left.created_at - right.created_at),
    });
  }

  private clonePartyRecap(record: PartyRecapRecord): PartyRecapRecord {
    return {
      lobby: { ...record.lobby, pool_flag_codes: [...record.lobby.pool_flag_codes] },
      viewer: record.viewer ? { ...record.viewer } : null,
      players: record.players.map((player) => ({ ...player })),
      rounds: record.rounds.map((round) => ({ ...round })),
      submissions: record.submissions.map((submission) => ({
        ...submission,
        drawing_timeline: submission.drawing_timeline
          ? structuredClone(submission.drawing_timeline)
          : null,
      })),
      spyRegions: record.spyRegions.map((region) => ({
        ...region,
        drawing_timeline: region.drawing_timeline
          ? structuredClone(region.drawing_timeline)
          : null,
      })),
      consents: record.consents.map((consent) => ({ ...consent })),
      publication: record.publication ? { ...record.publication } : null,
    };
  }

  private partyRecapRecord(
    lobby: PartyLobbyRow,
    viewer: PartyPlayerRow | null,
  ): PartyRecapRecord {
    const rounds = [...this.partyRounds.values()]
      .filter((round) => round.lobby_id === lobby.id)
      .sort((left, right) => left.round_index - right.round_index);
    const roundIds = new Set(rounds.map((round) => round.id));
    return this.clonePartyRecap({
      lobby,
      viewer,
      players: this.partyPlayersForLobby(lobby.id),
      rounds,
      submissions: [...this.partySubmissions.values()]
        .filter((submission) => roundIds.has(submission.round_id))
        .sort(
          (left, right) =>
            left.placement - right.placement || left.player_id.localeCompare(right.player_id),
        ),
      spyRegions: [...this.partySpyRegions.values()]
        .filter((region) => roundIds.has(region.round_id))
        .sort(
          (left, right) =>
            left.turn_index - right.turn_index || left.player_id.localeCompare(right.player_id),
        ),
      consents: [...this.partyRecapConsents.values()]
        .filter((consent) => consent.lobby_id === lobby.id)
        .sort((left, right) => left.player_id.localeCompare(right.player_id)),
      publication: this.partyRecapPublications.get(lobby.id) ?? null,
    });
  }

  private emitPartyEvent(
    lobby: PartyLobbyRow,
    type: PartyEventRow["type"],
    payload: PartyEventRow["payload"],
    now: number,
  ) {
    lobby.server_sequence += 1;
    lobby.updated_at = now;
    const event: PartyEventRow = {
      eventId: randomUUID(),
      lobbyId: lobby.id,
      serverSequence: lobby.server_sequence,
      server_time: now,
      type,
      payload: { ...payload },
    };
    this.partyEvents.push(event);
    return event;
  }

  private emitPartyEventOnce(
    lobby: PartyLobbyRow,
    type: PartyEventRow["type"],
    payload: PartyEventRow["payload"],
    now: number,
  ) {
    const signature = JSON.stringify(payload);
    const exists = this.partyEvents.some(
      (event) =>
        event.lobbyId === lobby.id &&
        event.type === type &&
        JSON.stringify(event.payload) === signature,
    );
    return exists ? null : this.emitPartyEvent(lobby, type, payload, now);
  }

  private deletePartyDraftsForRound(roundId: string) {
    for (const [key, draft] of this.partyDrafts) {
      if (draft.round_id === roundId) this.partyDrafts.delete(key);
    }
  }

  private finalizePartyRound(lobby: PartyLobbyRow, round: PartyRoundRow, now: number) {
    if (round.status === "result") return;
    const eligible = this.partyPlayersForLobby(lobby.id).filter(
      (player) => player.status === "active" && player.health > 0,
    );
    const byPlayer = new Map(
      [...this.partySubmissions.values()]
        .filter((submission) => submission.round_id === round.id)
        .map((submission) => [submission.player_id, submission]),
    );
    const scored = eligible.length
      ? scorePartyRound(
          eligible.map((player) => ({
            playerId: player.id,
            joinOrder: player.join_order,
            health: player.health,
            points: player.points,
            score: byPlayer.get(player.id)?.score ?? null,
          })),
        )
      : [];
    const highestScore = scored.reduce(
      (highest, player) => Math.max(highest, player.score ?? 0),
      0,
    );
    for (const result of scored) {
      const player = this.partyPlayers.get(result.playerId)!;
      let submission = byPlayer.get(result.playerId);
      if (!submission) {
        submission = {
          id: randomUUID(),
          round_id: round.id,
          player_id: player.id,
          request_id: randomUUID(),
          drawing_png_base64: null,
          drawing_timeline: null,
          score: 0,
          damage: result.damage,
          placement: result.roundPlacement,
          submitted_at: null,
        };
        this.partySubmissions.set(submission.id, submission);
      } else {
        submission.damage = result.damage;
        submission.placement = result.roundPlacement;
      }
      player.health = result.nextHealth;
      player.points = result.nextPoints;
      player.last_round_score = result.score;
      if (player.health === 0 && player.status === "active") {
        player.status = "eliminated";
        player.eliminated_at = now;
      }
    }
    round.status = "result";
    round.locked_at = now;
    round.highest_score = highestScore;
    lobby.status = "round-result";
    this.deletePartyDraftsForRound(round.id);
    this.emitPartyEvent(lobby, "round.lock", { roundIndex: round.round_index }, now);
    this.emitPartyEvent(
      lobby,
      "round.result",
      { roundIndex: round.round_index, highestScore },
      now,
    );
  }

  private finalizePartySpyRound(lobby: PartyLobbyRow, round: PartyRoundRow, now: number) {
    if (round.status === "result") return;
    if (!round.spy_player_id) {
      throw new DatabaseValidationError("The Party Spy round is incomplete.");
    }
    const players = this.partyPlayersForLobby(lobby.id);
    const ballots = [...this.partySpyVotes.values()]
      .filter((vote) => vote.round_id === round.id)
      .map((vote) => ({
        voterPlayerId: vote.voter_player_id,
        targetPlayerId: vote.target_player_id,
      }));
    const outcome = scorePartySpyRound(
      players.map((player) => player.id),
      round.spy_player_id,
      ballots,
    );
    const pointWinners = new Set(outcome.pointWinners);
    for (const player of players) {
      // Keep the memory adapter aligned with the SQL finalizer: a player whose
      // account was deleted can still occupy the frozen four-seat round for
      // deterministic scoring, but must not receive points or lifetime stats.
      if (player.status === "deleted") continue;
      if (pointWinners.has(player.id)) player.points += 1;
      if (player.id === round.spy_player_id && !outcome.caught) player.spy_escapes += 1;
      if (
        player.id !== round.spy_player_id &&
        ballots.some(
          (ballot) =>
            ballot.voterPlayerId === player.id &&
            ballot.targetPlayerId === round.spy_player_id,
        )
      ) {
        player.correct_spy_votes += 1;
      }
      player.last_round_score = null;
    }
    round.status = "result";
    round.locked_at = now;
    round.highest_score = null;
    round.spy_caught = outcome.caught;
    round.spy_operative_votes = outcome.operativeVotesForSpy;
    lobby.status = "round-result";
    this.deletePartyDraftsForRound(round.id);
    this.emitPartyEventOnce(
      lobby,
      "round.lock",
      { roundIndex: round.round_index },
      now,
    );
    this.emitPartyEventOnce(
      lobby,
      "spy.result",
      {
        roundIndex: round.round_index,
        caught: outcome.caught,
        operativeVotes: outcome.operativeVotesForSpy,
      },
      now,
    );
    this.emitPartyEventOnce(
      lobby,
      "round.result",
      { roundIndex: round.round_index, highestScore: null },
      now,
    );
  }

  private materializePartySpyState(lobby: PartyLobbyRow, round: PartyRoundRow, now: number) {
    const timeline = partySpyTimeline(round.created_at);
    for (const region of [...this.partySpyRegions.values()]
      .filter((candidate) => candidate.round_id === round.id)
      .sort((left, right) => left.turn_index - right.turn_index)) {
      if (
        region.submitted_at === null &&
        region.timed_out_at === null &&
        now >= region.locks_at
      ) {
        region.timed_out_at = region.locks_at;
        this.partyDrafts.delete(this.partyDraftKey(round.id, region.player_id));
        this.emitPartyEventOnce(
          lobby,
          "spy.region.locked",
          {
            roundIndex: round.round_index,
            turnIndex: region.turn_index,
            regionIndex: region.region_index,
            timedOut: true,
          },
          region.locks_at,
        );
      }
    }
    const phase = partySpyPhase(timeline, now, round.status);
    if (phase === "briefing") {
      this.emitPartyEventOnce(
        lobby,
        "spy.briefing",
        { roundIndex: round.round_index, deadline: timeline.briefingEndsAt },
        now,
      );
    } else if (phase === "drawing") {
      const turn = timeline.turns.find(
        (candidate) => now >= candidate.startsAt && now < candidate.locksAt,
      );
      if (turn) {
        this.emitPartyEventOnce(
          lobby,
          "spy.turn",
          { roundIndex: round.round_index, turnIndex: turn.turnIndex, deadline: turn.locksAt },
          now,
        );
      }
    } else if (phase === "voting") {
      this.emitPartyEventOnce(
        lobby,
        "spy.voting",
        { roundIndex: round.round_index, deadline: timeline.votingEndsAt },
        now,
      );
    }
    const eligibleVoters = this.partyPlayersForLobby(lobby.id).filter(
      (player) => player.status === "active",
    );
    const voted = new Set(
      [...this.partySpyVotes.values()]
        .filter((vote) => vote.round_id === round.id)
        .map((vote) => vote.voter_player_id),
    );
    if (
      now >= timeline.votingEndsAt ||
      (now >= timeline.votingStartsAt && eligibleVoters.every((player) => voted.has(player.id)))
    ) {
      this.finalizePartySpyRound(lobby, round, now);
    }
  }

  private storePartyRound(
    lobby: PartyLobbyRow,
    round: PartyRoundRow | undefined,
    spyRegions: PartySpyRegionRow[] | undefined,
    expectedRoundIndex: number,
  ) {
    if (
      !round ||
      round.lobby_id !== lobby.id ||
      round.round_index !== expectedRoundIndex ||
      round.status !== "active" ||
      this.partyRounds.has(round.id) ||
      !lobby.pool_flag_codes.includes(round.flag_code)
    ) {
      throw new DatabaseValidationError("The Party round is invalid.");
    }
    if (lobby.mode === "spy") {
      const timeline = partySpyTimeline(round.created_at);
      const players = this.partyPlayersForLobby(lobby.id);
      const playerIds = new Set(players.map((player) => player.id));
      const validRegions =
        Array.isArray(spyRegions) &&
        spyRegions.length === PARTY_SPY_PLAYER_COUNT &&
        new Set(spyRegions.map((region) => region.player_id)).size === PARTY_SPY_PLAYER_COUNT &&
        new Set(spyRegions.map((region) => region.turn_index)).size === PARTY_SPY_PLAYER_COUNT &&
        new Set(spyRegions.map((region) => region.region_index)).size === PARTY_SPY_PLAYER_COUNT &&
        spyRegions.every((region) => {
          const turn = timeline.turns[region.turn_index];
          return (
            region.round_id === round.id &&
            playerIds.has(region.player_id) &&
            Number.isInteger(region.turn_index) &&
            region.turn_index >= 0 &&
            region.turn_index < PARTY_SPY_PLAYER_COUNT &&
            Number.isInteger(region.region_index) &&
            region.region_index >= 0 &&
            region.region_index < PARTY_SPY_PLAYER_COUNT &&
            region.starts_at === turn?.startsAt &&
            region.locks_at === turn?.locksAt &&
            region.request_id === null &&
            region.drawing_png_base64 === null &&
            region.drawing_timeline === null &&
            region.submitted_at === null &&
            region.timed_out_at === null
          );
        });
      if (
        !round.spy_player_id ||
        !playerIds.has(round.spy_player_id) ||
        round.flash_starts_at !== null ||
        round.flash_ends_at !== null ||
        round.spy_prepare_ends_at !== timeline.prepareEndsAt ||
        round.spy_briefing_starts_at !== timeline.briefingStartsAt ||
        round.spy_briefing_ends_at !== timeline.briefingEndsAt ||
        round.spy_voting_starts_at !== timeline.votingStartsAt ||
        round.spy_voting_ends_at !== timeline.votingEndsAt ||
        round.starts_at !== timeline.turns[0]!.startsAt ||
        round.locks_at !== timeline.votingEndsAt ||
        round.spy_caught !== null ||
        round.spy_operative_votes !== null ||
        !validRegions
      ) {
        throw new DatabaseValidationError("The Party Spy round is invalid.");
      }
      this.partyRounds.set(round.id, { ...round });
      for (const region of spyRegions!) {
        this.partySpyRegions.set(this.partySpyRegionKey(round.id, region.player_id), {
          ...region,
          drawing_timeline: null,
        });
      }
      return;
    }
    if (
      (spyRegions?.length ?? 0) !== 0 ||
      round.spy_player_id !== null ||
      round.spy_prepare_ends_at !== null ||
      round.spy_briefing_starts_at !== null ||
      round.spy_briefing_ends_at !== null ||
      round.spy_voting_starts_at !== null ||
      round.spy_voting_ends_at !== null ||
      round.spy_caught !== null ||
      round.spy_operative_votes !== null ||
      (lobby.mode === "draw"
        ? round.flash_starts_at !== null || round.flash_ends_at !== null
        : round.flash_starts_at === null ||
          round.flash_ends_at === null ||
          round.flash_starts_at < round.created_at ||
          round.flash_ends_at <= round.flash_starts_at ||
          round.starts_at !== round.flash_ends_at)
    ) {
      throw new DatabaseValidationError("The Party round is invalid.");
    }
    this.partyRounds.set(round.id, { ...round });
  }

  private materializePartyState(lobby: PartyLobbyRow, now: number) {
    if (lobby.status !== "closed" && lobby.expires_at <= now) {
      lobby.status = "closed";
      lobby.closed_at = now;
      this.emitPartyEvent(lobby, "lobby.closed", { reason: "expired" }, now);
      return;
    }
    if (lobby.status !== "round-active") return;
    const round = this.partyRoundForLobby(lobby.id);
    if (!round || round.status !== "active") return;
    for (const player of this.partyPlayersForLobby(lobby.id)) {
      if (
        player.status === "active" &&
        player.health > 0 &&
        partyConnectionState(player.last_seen_at, now) === "disconnected"
      ) {
        player.health = 0;
        player.status = "eliminated";
        player.eliminated_at = now;
        this.partyDrafts.delete(this.partyDraftKey(round.id, player.id));
        if (lobby.mode === "spy") {
          this.partySpyVotes.delete(this.partySpyVoteKey(round.id, player.id));
        }
        this.emitPartyEvent(
          lobby,
          "player.connection.changed",
          { playerId: player.id, connectionState: "disconnected" },
          now,
        );
      }
    }
    if (lobby.mode === "spy") {
      this.materializePartySpyState(lobby, round, now);
      return;
    }
    const active = this.partyPlayersForLobby(lobby.id).filter(
      (player) => player.status === "active" && player.health > 0,
    );
    const submittedPlayerIds = new Set(
      [...this.partySubmissions.values()]
        .filter(
          (submission) => submission.round_id === round.id && submission.submitted_at !== null,
        )
        .map((submission) => submission.player_id),
    );
    if (now >= round.locks_at || active.every((player) => submittedPlayerIds.has(player.id))) {
      this.finalizePartyRound(lobby, round, now);
    }
  }

  private capturePrivateLeagueMemberSnapshot(member: PrivateLeagueMemberRow, now: number) {
    if (!member.session_id) return;
    const endsOn = new Date(now).toISOString().slice(0, 10);
    const startsOn = new Date(Date.parse(`${endsOn}T00:00:00.000Z`) - 6 * 86_400_000)
      .toISOString()
      .slice(0, 10);
    const rows = this.results
      .filter(
        (row) =>
          row.session_id === member.session_id &&
          row.mode === "daily" &&
          row.date_key !== null &&
          row.date_key >= startsOn &&
          row.date_key <= endsOn,
      )
      .sort((left, right) => left.created_at - right.created_at);
    for (const row of rows) {
      const dateKey = row.date_key as string;
      const key = this.privateLeagueSnapshotKey(member.id, dateKey);
      if (this.privateLeagueDailySnapshots.has(key)) continue;
      this.privateLeagueDailySnapshots.set(key, {
        league_id: member.league_id,
        member_id: member.id,
        date_key: dateKey,
        score: row.score,
        algorithm_version: row.algorithm_version,
        flag_model_version: row.flag_model_version ?? null,
        canonical_asset_hash: row.canonical_asset_hash ?? null,
        created_at: row.created_at,
        captured_at: now,
      });
    }
  }

  private findPermanentAccessGrant(sessionId: string, packKey: string) {
    return [...this.accessGrants.values()].find(
      (grant) =>
        grant.session_id === sessionId &&
        grant.entitlement_type === "growth_pack" &&
        grant.entitlement_key === packKey &&
        grant.ends_at === null &&
        grant.revoked_at === null,
    );
  }

  private bountyReceiptKey(ownerId: string, requestId: string) {
    return `${ownerId}:${requestId}`;
  }

  private cloneBountyClaimRecord(record: BountyTargetClaimRecord): BountyTargetClaimRecord {
    return {
      claim: { ...record.claim },
      award: {
        ...record.award,
        progress: { ...record.award.progress },
        claim: record.award.claim
          ? { ...record.award.claim, candidate_keys: [...record.award.claim.candidate_keys] }
          : null,
      },
      deduplicated: record.deduplicated,
    };
  }

  private cloneBountyRewardRecord(record: BountyRewardClaimRecord): BountyRewardClaimRecord {
    return {
      reward: { ...record.reward },
      grant: record.grant ? { ...record.grant } : null,
      deduplicated: record.deduplicated,
    };
  }

  private drawChallengeRecord(challenge: DrawChallengeRow): DrawChallengeRecord {
    const creatorEntry = [...this.drawChallengeEntries.values()].find(
      (entry) => entry.challenge_id === challenge.id && entry.role === "creator",
    );
    const opponentEntry = [...this.drawChallengeEntries.values()].find(
      (entry) => entry.challenge_id === challenge.id && entry.role === "opponent",
    );
    const creatorResult = creatorEntry?.result_id
      ? this.results.find((result) => result.id === creatorEntry.result_id)
      : undefined;
    const opponentResult = opponentEntry?.result_id
      ? this.results.find((result) => result.id === opponentEntry.result_id)
      : undefined;
    if (!creatorEntry || (challenge.challenge_kind === "source" && !creatorResult)) {
      throw new Error("The Challenge record is incomplete.");
    }
    return {
      challenge: { ...challenge },
      creatorEntry: { ...creatorEntry },
      opponentEntry: opponentEntry ? { ...opponentEntry } : null,
      creatorResult: creatorResult ? { ...creatorResult } : null,
      opponentResult: opponentResult ? { ...opponentResult } : null,
    };
  }

  private drawChallengeHistoryRecord(challenge: DrawChallengeRow): DrawChallengeHistoryRecord {
    const record = this.drawChallengeRecord(challenge);
    const entry = (row: DrawChallengeEntryRow): DrawChallengeHistoryEntryRow => ({
      id: row.id,
      challenge_id: row.challenge_id,
      session_id: row.session_id,
      role: row.role,
      result_id: row.result_id,
    });
    const result = (row: ResultRow): DrawChallengeHistoryResultRow => ({
      id: row.id,
      session_id: row.session_id,
      score: row.score,
    });
    return {
      challenge: { ...record.challenge },
      creatorEntry: entry(record.creatorEntry),
      opponentEntry: record.opponentEntry ? entry(record.opponentEntry) : null,
      creatorResult: record.creatorResult ? result(record.creatorResult) : null,
      opponentResult: record.opponentResult ? result(record.opponentResult) : null,
    };
  }

  private deleteDrawChallenge(challengeId: string) {
    const childIds = [...this.drawChallenges.values()].flatMap((challenge) =>
      challenge.parent_challenge_id === challengeId ? [challenge.id] : [],
    );
    for (const childId of childIds) this.deleteDrawChallenge(childId);
    this.drawChallenges.delete(challengeId);
    for (const [entryId, entry] of this.drawChallengeEntries) {
      if (entry.challenge_id === challengeId) this.drawChallengeEntries.delete(entryId);
    }
  }

  private findStoredDrawChallengeByTokenHash(tokenHash: string) {
    return [...this.drawChallenges.values()].find(
      (challenge) => challenge.token_hash === tokenHash,
    );
  }

  private isDrawChallengeParticipant(challenge: DrawChallengeRow, sessionId: string) {
    return challenge.creator_session_id === sessionId ||
      challenge.intended_opponent_session_id === sessionId ||
      [...this.drawChallengeEntries.values()].some(
        (entry) => entry.challenge_id === challenge.id && entry.session_id === sessionId,
      );
  }

  private summarizeSession(sessionId: string): BountyAccountDataSummary {
    const summary = emptyAccountDataSummary();
    const results = this.results.filter((row) => row.session_id === sessionId);
    summary.results = {
      total: results.length,
      daily: results.filter((row) => row.mode === "daily").length,
      practice: results.filter((row) => row.mode === "practice").length,
      packs: results.filter((row) => row.mode === "pack").length,
      archive: results.filter((row) => row.mode === "archive").length,
      challenge: results.filter((row) => row.mode === "challenge").length,
      bounty: results.filter((row) => row.mode === "bounty").length,
    };
    summary.recallRuns = [...this.recallRuns.values()].filter(
      (run) => run.session_id === sessionId,
    ).length;
    summary.buildRuns = [...this.buildRuns.values()].filter(
      (run) => run.session_id === sessionId,
    ).length;
    const packRows = [...this.packProgress.values()].filter(
      (row) => row.session_id === sessionId,
    );
    summary.packFlags = packRows.length;
    summary.stickers = packRows.filter((row) => row.sticker_earned_at !== null).length;
    summary.trophies = [...this.packTrophies.keys()].filter((key) =>
      key.startsWith(`${sessionId}:`),
    ).length;
    const progress = this.growthProgress.get(sessionId);
    summary.eligiblePlays = progress?.eligible_play_count ?? 0;
    summary.totalGrowthSteps = progress?.total_growth_steps ?? 0;
    summary.archiveKeys = progress?.archive_keys ?? 0;
    summary.pendingRewards = [...this.growthClaims.values()].filter(
      (claim) => claim.session_id === sessionId && claim.status === "pending",
    ).length;
    summary.accessGrants = new Set(
      [...this.accessGrants.values()]
        .filter((grant) => grant.session_id === sessionId && grant.revoked_at === null)
        .map((grant) => grant.entitlement_key),
    ).size;
    const archiveRows = [...this.archiveUnlocks.values()].filter(
      (unlock) => unlock.session_id === sessionId,
    );
    summary.archiveDays = archiveRows.length;
    summary.completedArchiveDays = archiveRows.filter(
      (unlock) => unlock.completed_at !== null || unlock.result_id !== null,
    ).length;
    summary.trainingGoals = [...this.trainingGoals.values()].filter(
      (goal) => goal.session_id === sessionId,
    ).length;
    summary.bountyClaims = [...this.bountyClaims.values()].filter(
      (claim) => claim.owner_id === sessionId,
    ).length;
    summary.bountyRewards = [...this.bountyRewards.values()].filter(
      (reward) => reward.owner_id === sessionId,
    ).length;
    summary.bountyAccessGrants = [...this.accessGrants.values()].filter(
      (grant) => grant.session_id === sessionId && grant.source_type === "bounty",
    ).length;
    return summary;
  }

  private mergeConflictSummary(
    sourceSessionId: string,
    targetSessionId: string,
  ): BountyAccountMergeConflicts {
    const targetDaily = new Set(
      this.results.flatMap((row) =>
        row.session_id === targetSessionId && row.mode === "daily" && row.date_key
          ? [row.date_key]
          : [],
      ),
    );
    const targetArchive = new Set(
      this.results.flatMap((row) =>
        row.session_id === targetSessionId && row.mode === "archive" && row.date_key
          ? [row.date_key]
          : [],
      ),
    );
    const targetDailyRecall = new Set(
      [...this.recallRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetArchiveRecall = new Set(
      [...this.recallRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "archive" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetDailyBuild = new Set(
      [...this.buildRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetArchiveBuild = new Set(
      [...this.buildRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "archive" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetPackFlags = new Set(
      [...this.packProgress.values()].flatMap((row) =>
        row.session_id === targetSessionId ? [`${row.pack_key}:${row.flag_code}`] : [],
      ),
    );
    const targetGrants = new Set(
      [...this.accessGrants.values()].flatMap((grant) =>
        grant.session_id === targetSessionId && grant.revoked_at === null
          ? [grant.entitlement_key]
          : [],
      ),
    );
    const targetArchiveDays = new Set(
      [...this.archiveUnlocks.values()].flatMap((unlock) =>
        unlock.session_id === targetSessionId ? [unlock.date_key] : [],
      ),
    );
    const sourceProfile = this.sessions.get(sourceSessionId);
    const targetProfile = this.sessions.get(targetSessionId);
    const targetTrainingGoalKeys = new Set(
      [...this.trainingGoals.values()].flatMap((goal) =>
        goal.session_id === targetSessionId ? [`${goal.family}:${goal.scope}`] : [],
      ),
    );
    const targetBountyClaimKeys = new Set(
      [...this.bountyClaims.values()].flatMap((claim) =>
        claim.owner_id === targetSessionId
          ? [`${claim.board_id}:${claim.target_key}`]
          : [],
      ),
    );
    const targetBountyRewardBoards = new Set(
      [...this.bountyRewards.values()].flatMap((reward) =>
        reward.owner_id === targetSessionId ? [reward.board_id] : [],
      ),
    );
    const conflicts = {
      dailyResults: this.results.filter(
        (row) =>
          row.session_id === sourceSessionId &&
          row.mode === "daily" &&
          row.date_key !== null &&
          targetDaily.has(row.date_key),
      ).length,
      archiveResults: this.results.filter(
        (row) =>
          row.session_id === sourceSessionId &&
          row.mode === "archive" &&
          row.date_key !== null &&
          targetArchive.has(row.date_key),
      ).length,
      dailyRecallRuns: [...this.recallRuns.values()].filter(
        (run) =>
          run.session_id === sourceSessionId &&
          run.mode === "daily" &&
          run.date_key !== null &&
          targetDailyRecall.has(run.date_key),
      ).length,
      archiveRecallRuns: [...this.recallRuns.values()].filter(
        (run) =>
          run.session_id === sourceSessionId &&
          run.mode === "archive" &&
          run.date_key !== null &&
          targetArchiveRecall.has(run.date_key),
      ).length,
      dailyBuildRuns: [...this.buildRuns.values()].filter(
        (run) =>
          run.session_id === sourceSessionId &&
          run.mode === "daily" &&
          run.date_key !== null &&
          targetDailyBuild.has(run.date_key),
      ).length,
      archiveBuildRuns: [...this.buildRuns.values()].filter(
        (run) =>
          run.session_id === sourceSessionId &&
          run.mode === "archive" &&
          run.date_key !== null &&
          targetArchiveBuild.has(run.date_key),
      ).length,
      packFlags: [...this.packProgress.values()].filter(
        (row) =>
          row.session_id === sourceSessionId &&
          targetPackFlags.has(`${row.pack_key}:${row.flag_code}`),
      ).length,
      accessGrants: [...this.accessGrants.values()].filter(
        (grant) =>
          grant.session_id === sourceSessionId &&
          grant.revoked_at === null &&
          targetGrants.has(grant.entitlement_key),
      ).length,
      archiveDays: [...this.archiveUnlocks.values()].filter(
        (unlock) =>
          unlock.session_id === sourceSessionId && targetArchiveDays.has(unlock.date_key),
      ).length,
      publicProfile:
        sourceProfile?.displayName &&
        targetProfile?.displayName &&
        sourceProfile.displayNameKey !== targetProfile.displayNameKey
          ? 1
          : 0,
      trainingGoals: [...this.trainingGoals.values()].filter(
        (goal) =>
          goal.session_id === sourceSessionId &&
          targetTrainingGoalKeys.has(`${goal.family}:${goal.scope}`),
      ).length,
      bountyClaims: [...this.bountyClaims.values()].filter(
        (claim) =>
          claim.owner_id === sourceSessionId &&
          targetBountyClaimKeys.has(`${claim.board_id}:${claim.target_key}`),
      ).length,
      bountyRewards: [...this.bountyRewards.values()].filter(
        (reward) =>
          reward.owner_id === sourceSessionId &&
          targetBountyRewardBoards.has(reward.board_id),
      ).length,
      total: 0,
    } satisfies BountyAccountMergeConflicts;
    conflicts.total = Object.entries(conflicts)
      .filter(([key]) => key !== "total")
      .reduce((sum, [, value]) => sum + value, 0);
    return conflicts;
  }

  private duplicateGrowthSourceKeys(sourceSessionId: string, targetSessionId: string) {
    const keys = new Set<string>();
    const targetDailyResults = new Set(
      this.results.flatMap((row) =>
        row.session_id === targetSessionId && row.mode === "daily" && row.date_key
          ? [row.date_key]
          : [],
      ),
    );
    for (const row of this.results) {
      if (
        row.session_id === sourceSessionId &&
        row.mode === "daily" &&
        row.date_key &&
        targetDailyResults.has(row.date_key)
      ) {
        keys.add(`draw-result:${row.id}`);
      }
    }
    const targetRecallDates = new Set(
      [...this.recallRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    for (const run of this.recallRuns.values()) {
      if (
        run.session_id === sourceSessionId &&
        run.mode === "daily" &&
        run.date_key &&
        targetRecallDates.has(run.date_key)
      ) {
        keys.add(`recall-run:${run.id}`);
      }
    }
    const targetBuildDates = new Set(
      [...this.buildRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    for (const run of this.buildRuns.values()) {
      if (
        run.session_id === sourceSessionId &&
        run.mode === "daily" &&
        run.date_key &&
        targetBuildDates.has(run.date_key)
      ) {
        keys.add(`build-run:${run.id}`);
      }
    }
    const bountyClaims = [...this.bountyClaims.values()].filter(
      (claim) => claim.owner_id === sourceSessionId || claim.owner_id === targetSessionId,
    );
    const bountyGroups = new Map<string, BountyClaimRow[]>();
    for (const claim of bountyClaims) {
      const key = `${claim.board_id}:${claim.target_key}`;
      bountyGroups.set(key, [...(bountyGroups.get(key) ?? []), claim]);
    }
    for (const claims of bountyGroups.values()) {
      const owners = new Set(claims.map((claim) => claim.owner_id));
      if (owners.size < 2) continue;
      const ordered = [...claims].sort(
        (left, right) =>
          left.claimed_at - right.claimed_at || left.id.localeCompare(right.id),
      );
      for (const duplicate of ordered.slice(1)) keys.add(duplicate.growth_source_key);
    }
    return keys;
  }

  private combinedAccountSummary(sourceSessionId: string, targetSessionId: string) {
    const source = this.summarizeSession(sourceSessionId);
    const destination = this.summarizeSession(targetSessionId);
    const conflicts = this.mergeConflictSummary(sourceSessionId, targetSessionId);
    const packRows = [...this.packProgress.values()].filter((row) =>
      row.session_id === sourceSessionId || row.session_id === targetSessionId,
    );
    const packKeys = new Set(packRows.map((row) => `${row.pack_key}:${row.flag_code}`));
    const stickerKeys = new Set(
      packRows
        .filter((row) => row.sticker_earned_at !== null)
        .map((row) => `${row.pack_key}:${row.flag_code}`),
    );
    const trophyKeys = new Set(
      [...this.packTrophies.keys()].flatMap((key) => {
        if (key.startsWith(`${sourceSessionId}:`)) return [key.slice(sourceSessionId.length + 1)];
        if (key.startsWith(`${targetSessionId}:`)) return [key.slice(targetSessionId.length + 1)];
        return [];
      }),
    );
    const pendingKeys = new Set(
      [...this.growthClaims.values()]
        .filter(
          (claim) =>
            (claim.session_id === sourceSessionId || claim.session_id === targetSessionId) &&
            claim.status === "pending",
        )
        .map((claim) => claim.source_key),
    );
    const grantKeys = new Set(
      [...this.accessGrants.values()]
        .filter(
          (grant) =>
            (grant.session_id === sourceSessionId || grant.session_id === targetSessionId) &&
            grant.revoked_at === null,
        )
        .map((grant) => grant.entitlement_key),
    );
    const archiveRows = [...this.archiveUnlocks.values()].filter(
      (unlock) =>
        unlock.session_id === sourceSessionId || unlock.session_id === targetSessionId,
    );
    const archiveDates = new Set(archiveRows.map((unlock) => unlock.date_key));
    const completedArchiveDates = new Set(
      archiveRows
        .filter((unlock) => unlock.completed_at !== null || unlock.result_id !== null)
        .map((unlock) => unlock.date_key),
    );
    const trainingGoalKeys = new Set(
      [...this.trainingGoals.values()].flatMap((goal) =>
        goal.session_id === sourceSessionId || goal.session_id === targetSessionId
          ? [`${goal.family}:${goal.scope}`]
          : [],
      ),
    );
    const bountyClaimKeys = new Set(
      [...this.bountyClaims.values()].flatMap((claim) =>
        claim.owner_id === sourceSessionId || claim.owner_id === targetSessionId
          ? [`${claim.board_id}:${claim.target_key}`]
          : [],
      ),
    );
    const bountyRewardBoards = new Set(
      [...this.bountyRewards.values()].flatMap((reward) =>
        reward.owner_id === sourceSessionId || reward.owner_id === targetSessionId
          ? [reward.board_id]
          : [],
      ),
    );
    const bountyGrantedBoards = new Set(
      [...this.bountyRewards.values()].flatMap((reward) =>
        (reward.owner_id === sourceSessionId || reward.owner_id === targetSessionId) &&
        reward.status === "pack_granted"
          ? [reward.board_id]
          : [],
      ),
    );
    const duplicateGrowthKeys = this.duplicateGrowthSourceKeys(
      sourceSessionId,
      targetSessionId,
    );
    const duplicateAwards = [...duplicateGrowthKeys]
      .map((key) => this.growthEvents.get(key))
      .filter((award): award is NonNullable<typeof award> => award !== undefined);
    const sourceProgress = this.growthProgress.get(sourceSessionId);
    const targetProgress = this.growthProgress.get(targetSessionId);
    const remainders =
      (sourceProgress?.archive_play_remainder ?? 0) +
      (targetProgress?.archive_play_remainder ?? 0);
    let combinedArchiveRemainder = remainders % 5;
    let combinedArchiveKeys =
      source.archiveKeys + destination.archiveKeys + Math.floor(remainders / 5);
    for (const award of duplicateAwards) {
      if (award.counted) {
        if (combinedArchiveRemainder === 0) {
          combinedArchiveRemainder = 4;
          combinedArchiveKeys = Math.max(0, combinedArchiveKeys - 1);
        } else {
          combinedArchiveRemainder -= 1;
        }
      }
      if (award.trigger_reason === "all_packs_archive") {
        combinedArchiveKeys = Math.max(0, combinedArchiveKeys - 1);
      }
    }
    return {
      source,
      destination,
      conflicts,
      combined: {
        results: {
          total:
            source.results.total +
            destination.results.total -
            conflicts.dailyResults -
            conflicts.archiveResults,
          daily: source.results.daily + destination.results.daily - conflicts.dailyResults,
          practice: source.results.practice + destination.results.practice,
          packs: source.results.packs + destination.results.packs,
          archive:
            source.results.archive + destination.results.archive - conflicts.archiveResults,
          challenge: source.results.challenge + destination.results.challenge,
          bounty: source.results.bounty + destination.results.bounty,
        },
        recallRuns:
          source.recallRuns + destination.recallRuns - conflicts.dailyRecallRuns -
            conflicts.archiveRecallRuns,
        buildRuns:
          source.buildRuns + destination.buildRuns - conflicts.dailyBuildRuns -
            conflicts.archiveBuildRuns,
        packFlags: packKeys.size,
        stickers: stickerKeys.size,
        trophies: trophyKeys.size,
        eligiblePlays: Math.max(
          0,
          source.eligiblePlays +
            destination.eligiblePlays -
            duplicateAwards.filter((award) => award.counted).length,
        ),
        totalGrowthSteps: Math.max(
          0,
          source.totalGrowthSteps +
            destination.totalGrowthSteps -
            duplicateAwards.reduce((sum, award) => sum + award.awarded_steps, 0),
        ),
        archiveKeys: combinedArchiveKeys,
        pendingRewards: pendingKeys.size,
        accessGrants: grantKeys.size,
        archiveDays: archiveDates.size,
        completedArchiveDays: completedArchiveDates.size,
        trainingGoals: trainingGoalKeys.size,
        bountyClaims: bountyClaimKeys.size,
        bountyRewards: bountyRewardBoards.size,
        bountyAccessGrants: bountyGrantedBoards.size,
      },
    };
  }

  private mergedGrowthProgress(
    sourceSessionId: string,
    targetSessionId: string,
    duplicateGrowthKeys: ReadonlySet<string>,
    now: number,
  ): GrowthProgressRow | undefined {
    const source = this.growthProgress.get(sourceSessionId);
    const target = this.growthProgress.get(targetSessionId);
    if (!source && !target) return undefined;
    const duplicateAwards = [...duplicateGrowthKeys]
      .map((key) => this.growthEvents.get(key))
      .filter((award): award is NonNullable<typeof award> => award !== undefined);
    const duplicateEligible = duplicateAwards.filter((award) => award.counted).length;
    const duplicateSteps = duplicateAwards.reduce(
      (sum, award) => sum + award.awarded_steps,
      0,
    );
    const duplicateSourceSteps = duplicateAwards
      .filter((award) => award.progress.session_id === sourceSessionId)
      .reduce((sum, award) => sum + award.awarded_steps, 0);
    const duplicateTargetSteps = duplicateAwards
      .filter((award) => award.progress.session_id === targetSessionId)
      .reduce((sum, award) => sum + award.awarded_steps, 0);
    const latestDate = [source?.counted_date_key, target?.counted_date_key]
      .filter((value): value is string => Boolean(value))
      .sort()
      .at(-1) ?? null;
    const practiceStepsToday = Math.min(
      6,
      (source?.counted_date_key === latestDate ? source.practice_steps_today : 0) +
        (target?.counted_date_key === latestDate ? target.practice_steps_today : 0),
    );
    const remainders =
      (source?.archive_play_remainder ?? 0) + (target?.archive_play_remainder ?? 0);
    const merged: GrowthProgressRow = {
      session_id: targetSessionId,
      eligible_play_count: Math.max(
        0,
        (source?.eligible_play_count ?? 0) +
          (target?.eligible_play_count ?? 0) -
          duplicateEligible,
      ),
      total_growth_steps: Math.max(
        0,
        (source?.total_growth_steps ?? 0) +
          (target?.total_growth_steps ?? 0) -
          duplicateSteps,
      ),
      growth_steps_since_unlock:
        Math.max(
          0,
          (target?.growth_steps_since_unlock ?? 0) - duplicateTargetSteps,
        ) +
        Math.max(
          0,
          (source?.growth_steps_since_unlock ?? 0) - duplicateSourceSteps,
        ),
      counted_date_key: latestDate,
      practice_steps_today: practiceStepsToday,
      archive_play_remainder: remainders % 5,
      archive_keys:
        (source?.archive_keys ?? 0) +
        (target?.archive_keys ?? 0) +
        Math.floor(remainders / 5),
      starter_pack_granted:
        (source?.starter_pack_granted ?? false) ||
        (target?.starter_pack_granted ?? false),
      rule_version: "growth-v2",
      updated_at: now,
    };
    for (const award of duplicateAwards) {
      if (award.counted) {
        if (merged.archive_play_remainder === 0) {
          merged.archive_play_remainder = 4;
          merged.archive_keys = Math.max(0, merged.archive_keys - 1);
        } else {
          merged.archive_play_remainder -= 1;
        }
      }
      if (award.trigger_reason === "all_packs_archive") {
        merged.archive_keys = Math.max(0, merged.archive_keys - 1);
      }
    }
    return merged;
  }

  async ensureSession(sessionId: string, now: number) {
    const existing = this.sessions.get(sessionId);
    this.sessions.set(sessionId, {
      createdAt: existing?.createdAt ?? now,
      lastSeenAt: now,
      displayName: existing?.displayName ?? null,
      displayNameKey: existing?.displayNameKey ?? null,
      rankingVisible: existing?.rankingVisible ?? true,
      recallRankingVisible: existing?.recallRankingVisible ?? false,
      equippedStickerPackKey: existing?.equippedStickerPackKey ?? null,
      equippedStickerFlagCode: existing?.equippedStickerFlagCode ?? null,
      galleryRevision: existing?.galleryRevision ?? 0,
    });
  }

  async resolveSessionId(sessionId: string) {
    const link = this.accountSessions.get(sessionId);
    const account = link ? this.accounts.get(link.account_id) : undefined;
    return account?.owner_session_id ?? sessionId;
  }

  async getAccountBySession(sessionId: string) {
    const link = this.accountSessions.get(sessionId);
    const account = link ? this.accounts.get(link.account_id) : undefined;
    if (!link || !account) return undefined;
    return {
      account: { ...account },
      session: { ...link },
      linkedDevices: [...this.accountSessions.values()].filter(
        (candidate) => candidate.account_id === account.id,
      ).length,
    };
  }

  async createRecoveryAccount(input: {
    accountId: string;
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    if (this.accountSessions.has(input.sessionId)) {
      throw new DatabaseConflictError("ACCOUNT_ALREADY_CONNECTED");
    }
    if (
      [...this.accounts.values()].some(
        (account) => account.recovery_code_hash === input.recoveryCodeHash,
      )
    ) {
      throw new DatabaseConflictError("RECOVERY_CODE_CONFLICT");
    }
    const account: AccountRow = {
      id: input.accountId,
      owner_session_id: input.sessionId,
      recovery_code_hash: input.recoveryCodeHash,
      recovery_code_hint: input.recoveryCodeHint,
      created_at: input.now,
      updated_at: input.now,
    };
    this.accounts.set(account.id, account);
    this.accountSessions.set(input.sessionId, {
      account_id: account.id,
      session_id: input.sessionId,
      device_key: randomUUID(),
      linked_at: input.now,
      migrated_at: input.now,
    });
    return { ...account };
  }

  async registerPasswordAccount(input: {
    accountId: string;
    sessionId: string;
    loginIdentifier: string;
    loginIdentifierNormalized: string;
    passwordHash: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    return this.withAccountOAuthMutation(async () => {
      if ([...this.accountPasswordCredentials.values()].some(
        (credential) => credential.login_identifier_normalized === input.loginIdentifierNormalized,
      )) {
        throw new DatabaseConflictError("PASSWORD_IDENTIFIER_EXISTS");
      }
      let context = await this.getAccountBySession(input.sessionId);
      let createdAccount = false;
      if (!context) {
        await this.createRecoveryAccount({
          accountId: input.accountId,
          sessionId: input.sessionId,
          recoveryCodeHash: input.recoveryCodeHash,
          recoveryCodeHint: input.recoveryCodeHint,
          now: input.now,
        });
        context = await this.getAccountBySession(input.sessionId);
        createdAccount = true;
      }
      if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
      if (this.accountPasswordCredentials.has(context.account.id)) {
        throw new DatabaseConflictError("PASSWORD_ACCOUNT_EXISTS");
      }
      const credential: AccountPasswordCredentialRow = {
        account_id: context.account.id,
        login_identifier: input.loginIdentifier,
        login_identifier_normalized: input.loginIdentifierNormalized,
        password_hash: input.passwordHash,
        created_at: input.now,
        updated_at: input.now,
      };
      this.accountPasswordCredentials.set(context.account.id, credential);
      const account = this.accounts.get(context.account.id)!;
      account.updated_at = input.now;
      return { account: { ...account }, credential: { ...credential }, createdAccount };
    });
  }

  async consumeAccountAuthRateLimit(input: {
    scope: AccountAuthRateLimitScope;
    keyHash: string;
    now: number;
    windowMs: number;
    maxAttempts: number;
    blockMs: number;
  }) {
    if (
      !Number.isSafeInteger(input.now) ||
      !Number.isSafeInteger(input.windowMs) ||
      !Number.isSafeInteger(input.maxAttempts) ||
      !Number.isSafeInteger(input.blockMs) ||
      input.windowMs < 1 ||
      input.maxAttempts < 1 ||
      input.blockMs < 1 ||
      !/^[A-Za-z0-9_-]{43}$/.test(input.keyHash)
    ) {
      throw new DatabaseValidationError("Account authentication rate limit is invalid.");
    }

    const key = `${input.scope}:${input.keyHash}`;
    const existing = this.accountAuthRateLimits.get(key);
    if (!existing) {
      this.accountAuthRateLimits.set(key, {
        windowStartedAt: input.now,
        attempts: 1,
        blockedUntil: null,
        updatedAt: input.now,
      });
      return { allowed: true, retryAt: input.now };
    }

    if (existing.blockedUntil !== null && existing.blockedUntil > input.now) {
      existing.updatedAt = input.now;
      return { allowed: false, retryAt: existing.blockedUntil };
    }

    if (
      existing.blockedUntil !== null ||
      input.now - existing.windowStartedAt >= input.windowMs
    ) {
      existing.windowStartedAt = input.now;
      existing.attempts = 1;
      existing.blockedUntil = null;
      existing.updatedAt = input.now;
      return { allowed: true, retryAt: input.now };
    }

    existing.attempts += 1;
    existing.updatedAt = input.now;
    if (existing.attempts > input.maxAttempts) {
      existing.blockedUntil = input.now + input.blockMs;
      return { allowed: false, retryAt: existing.blockedUntil };
    }
    return { allowed: true, retryAt: input.now };
  }

  async findAccountPasswordCredential(loginIdentifierNormalized: string) {
    const credential = [...this.accountPasswordCredentials.values()].find(
      (candidate) => candidate.login_identifier_normalized === loginIdentifierNormalized,
    );
    return credential ? { ...credential } : undefined;
  }

  async getAccountPasswordCredential(sessionId: string) {
    const context = await this.getAccountBySession(sessionId);
    if (!context) return undefined;
    const credential = this.accountPasswordCredentials.get(context.account.id);
    return credential ? { ...credential } : undefined;
  }

  async listAccountDevices(sessionId: string) {
    const context = await this.getAccountBySession(sessionId);
    if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    return [...this.accountSessions.values()]
      .filter((link) => link.account_id === context.account.id)
      .map((link) => ({
        device_key: link.device_key,
        session_id: link.session_id,
        linked_at: link.linked_at,
        last_seen_at: this.sessions.get(link.session_id)?.lastSeenAt ?? link.linked_at,
        primary: link.session_id === context.account.owner_session_id,
      }))
      .sort((left, right) => right.linked_at - left.linked_at);
  }

  async rotateRecoveryCode(input: {
    sessionId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    const context = await this.getAccountBySession(input.sessionId);
    if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    if ([...this.accounts.values()].some(
      (account) => account.id !== context.account.id && account.recovery_code_hash === input.recoveryCodeHash,
    )) {
      throw new DatabaseConflictError("RECOVERY_CODE_CONFLICT");
    }
    const account = this.accounts.get(context.account.id)!;
    account.recovery_code_hash = input.recoveryCodeHash;
    account.recovery_code_hint = input.recoveryCodeHint;
    account.updated_at = input.now;
    for (const [tokenHash, token] of this.accountMergeTokens) {
      if (token.accountId === account.id && token.consumedAt === null) {
        this.accountMergeTokens.delete(tokenHash);
      }
    }
    return { ...account };
  }

  async revokeAccountDevice(input: { sessionId: string; deviceKey: string; now: number }) {
    const context = await this.getAccountBySession(input.sessionId);
    if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    const target = [...this.accountSessions.values()].find(
      (link) => link.account_id === context.account.id && link.device_key === input.deviceKey,
    );
    if (!target) throw new DatabaseConflictError("ACCOUNT_DEVICE_NOT_FOUND");
    if (target.session_id === context.account.owner_session_id) {
      throw new DatabaseConflictError("PRIMARY_DEVICE_REQUIRED");
    }
    this.accountSessions.delete(target.session_id);
    const account = this.accounts.get(context.account.id)!;
    account.updated_at = input.now;
    return { current: target.session_id === input.sessionId };
  }

  async findAccountOAuthIdentity(provider: AccountOAuthProvider, subjectHash: string) {
    const identity = this.accountOAuthIdentities.get(`${provider}:${subjectHash}`);
    return identity ? { ...identity } : undefined;
  }

  async listAccountOAuthIdentities(sessionId: string) {
    const context = await this.getAccountBySession(sessionId);
    if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    return [...this.accountOAuthIdentities.values()]
      .filter((identity) => identity.account_id === context.account.id)
      .sort((left, right) => left.provider.localeCompare(right.provider))
      .map((identity) => ({ ...identity }));
  }

  async linkAccountOAuthIdentity(input: {
    provider: AccountOAuthProvider;
    subjectHash: string;
    sessionId: string;
    accountId: string;
    recoveryCodeHash: string;
    recoveryCodeHint: string;
    now: number;
  }) {
    return this.withAccountOAuthMutation(async () => {
      if (
        (input.provider !== "google" && input.provider !== "apple") ||
        !/^[A-Za-z0-9_-]{43}$/.test(input.subjectHash)
      ) {
        throw new DatabaseValidationError("The OAuth identity is invalid.");
      }
      const identityKey = `${input.provider}:${input.subjectHash}`;
      if (this.accountOAuthIdentities.has(identityKey)) {
        throw new DatabaseConflictError("OAUTH_IDENTITY_EXISTS");
      }
      let context = await this.getAccountBySession(input.sessionId);
      let createdAccount = false;
      if (!context) {
        await this.createRecoveryAccount({
          accountId: input.accountId,
          sessionId: input.sessionId,
          recoveryCodeHash: input.recoveryCodeHash,
          recoveryCodeHint: input.recoveryCodeHint,
          now: input.now,
        });
        context = await this.getAccountBySession(input.sessionId);
        createdAccount = true;
      }
      if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
      if ([...this.accountOAuthIdentities.values()].some(
        (identity) => identity.account_id === context.account.id && identity.provider === input.provider,
      )) {
        throw new DatabaseConflictError("OAUTH_PROVIDER_ALREADY_LINKED");
      }
      const identity: AccountOAuthIdentityRow = {
        account_id: context.account.id,
        provider: input.provider,
        subject_hash: input.subjectHash,
        linked_at: input.now,
      };
      this.accountOAuthIdentities.set(identityKey, identity);
      const account = this.accounts.get(context.account.id)!;
      account.updated_at = input.now;
      return {
        account: { ...account },
        identity: { ...identity },
        createdAccount,
      };
    });
  }

  async previewAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
  }) {
    const account = this.accounts.get(input.accountId);
    if (!account) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    const existingLink = this.accountSessions.get(input.sourceSessionId);
    if (existingLink?.account_id === account.id || account.owner_session_id === input.sourceSessionId) {
      throw new DatabaseConflictError("ACCOUNT_ALREADY_CONNECTED");
    }
    if (existingLink) throw new DatabaseConflictError("ACCOUNT_LINK_CONFLICT");
    return {
      account: { ...account },
      ...this.combinedAccountSummary(input.sourceSessionId, account.owner_session_id),
    };
  }

  async prepareAccountMergeByAccountId(input: {
    sourceSessionId: string;
    accountId: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }) {
    const preview = await this.previewAccountMergeByAccountId(input);
    for (const [tokenHash, existingToken] of this.accountMergeTokens) {
      if (
        existingToken.sourceSessionId === input.sourceSessionId &&
        existingToken.consumedAt === null
      ) {
        this.accountMergeTokens.delete(tokenHash);
      }
    }
    this.accountMergeTokens.set(input.mergeTokenHash, {
      id: input.mergeTokenId,
      tokenHash: input.mergeTokenHash,
      accountId: input.accountId,
      sourceSessionId: input.sourceSessionId,
      expiresAt: input.expiresAt,
      createdAt: input.now,
      consumedAt: null,
      preview,
      result: null,
    });
    return preview;
  }

  async prepareAccountMerge(input: {
    sourceSessionId: string;
    recoveryCodeHash: string;
    mergeTokenId: string;
    mergeTokenHash: string;
    expiresAt: number;
    now: number;
  }) {
    const account = [...this.accounts.values()].find(
      (candidate) => candidate.recovery_code_hash === input.recoveryCodeHash,
    );
    if (!account) throw new DatabaseConflictError("RECOVERY_CODE_INVALID");
    const existingLink = this.accountSessions.get(input.sourceSessionId);
    if (existingLink?.account_id === account.id || account.owner_session_id === input.sourceSessionId) {
      throw new DatabaseConflictError("ACCOUNT_ALREADY_CONNECTED");
    }
    if (existingLink) throw new DatabaseConflictError("ACCOUNT_LINK_CONFLICT");
    const data = this.combinedAccountSummary(
      input.sourceSessionId,
      account.owner_session_id,
    );
    const preview: AccountMergePreviewRecord = {
      account: { ...account },
      ...data,
    };
    for (const [tokenHash, existingToken] of this.accountMergeTokens) {
      if (
        existingToken.sourceSessionId === input.sourceSessionId &&
        existingToken.consumedAt === null
      ) {
        this.accountMergeTokens.delete(tokenHash);
      }
    }
    this.accountMergeTokens.set(input.mergeTokenHash, {
      id: input.mergeTokenId,
      tokenHash: input.mergeTokenHash,
      accountId: account.id,
      sourceSessionId: input.sourceSessionId,
      expiresAt: input.expiresAt,
      createdAt: input.now,
      consumedAt: null,
      preview,
      result: null,
    });
    return preview;
  }

  async commitAccountMerge(input: {
    sourceSessionId: string;
    mergeTokenHash: string;
    now: number;
  }) {
    const token = this.accountMergeTokens.get(input.mergeTokenHash);
    if (!token || token.sourceSessionId !== input.sourceSessionId) {
      throw new DatabaseConflictError("MERGE_TOKEN_INVALID");
    }
    if (token.result) return { ...token.result, deduplicated: true };
    if (token.expiresAt <= input.now) {
      throw new DatabaseConflictError("MERGE_TOKEN_EXPIRED");
    }
    const account = this.accounts.get(token.accountId);
    if (!account) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    if (this.accountSessions.has(input.sourceSessionId)) {
      throw new DatabaseConflictError("ACCOUNT_LINK_CONFLICT");
    }
    const targetSessionId = account.owner_session_id;
    const fresh = this.combinedAccountSummary(input.sourceSessionId, targetSessionId);
    const duplicateGrowthKeys = this.duplicateGrowthSourceKeys(
      input.sourceSessionId,
      targetSessionId,
    );
    const selfMergeChallenges = [...this.drawChallenges.values()].filter((challenge) => {
      if (
        challenge.status === "cancelled" &&
        challenge.cancel_reason !== "expired_replaced" &&
        challenge.cancel_reason !== "participant_cancelled"
      ) {
        return false;
      }
      const participantSessions = [...this.drawChallengeEntries.values()]
        .filter((entry) => entry.challenge_id === challenge.id)
        .map((entry) =>
          entry.session_id === input.sourceSessionId ? targetSessionId : entry.session_id,
        );
      if (challenge.intended_opponent_session_id) {
        participantSessions.push(
          challenge.intended_opponent_session_id === input.sourceSessionId
            ? targetSessionId
            : challenge.intended_opponent_session_id,
        );
      }
      return participantSessions.length > 1 && new Set(participantSessions).size === 1;
    });
    const selfMergeChallengeKeys = new Set<string>();
    for (const challenge of selfMergeChallenges) {
      const independentEntries = [...this.drawChallengeEntries.values()].filter(
        (entry) =>
          entry.challenge_id === challenge.id &&
          entry.result_mode === "challenge",
      );
      for (const entry of independentEntries) {
        const sourceKey = `challenge-entry:${entry.id}`;
        selfMergeChallengeKeys.add(sourceKey);
        if (this.growthEvents.has(sourceKey)) duplicateGrowthKeys.add(sourceKey);
      }
    }
    const voidedChallengeAwards = [...selfMergeChallengeKeys].flatMap((sourceKey) => {
      const award = this.growthEvents.get(sourceKey);
      return award ? [{ sourceKey, award }] : [];
    });
    const voidedChallengeClaimIds = new Set(
      [...this.growthClaims.values()].flatMap((claim) =>
        selfMergeChallengeKeys.has(claim.source_key) ? [claim.id] : [],
      ),
    );
    const duplicateGrowthClaimIds = new Set(
      [...this.growthClaims.values()].flatMap((claim) =>
        duplicateGrowthKeys.has(claim.source_key) ? [claim.id] : [],
      ),
    );
    const mergedGrowth = this.mergedGrowthProgress(
      input.sourceSessionId,
      targetSessionId,
      duplicateGrowthKeys,
      input.now,
    );
    if (mergedGrowth) {
      const voidedPracticeStepsToday = voidedChallengeAwards.reduce(
        (total, { award }) =>
          total +
          (award.mode === "practice" && award.dateKey === mergedGrowth.counted_date_key
            ? award.awarded_steps
            : 0),
        0,
      );
      mergedGrowth.practice_steps_today = Math.max(
        0,
        mergedGrowth.practice_steps_today - voidedPracticeStepsToday,
      );
    }

    for (const challenge of this.drawChallenges.values()) {
      if (challenge.creator_session_id === input.sourceSessionId) {
        challenge.creator_session_id = targetSessionId;
      }
      if (challenge.intended_opponent_session_id === input.sourceSessionId) {
        challenge.intended_opponent_session_id = targetSessionId;
      }
    }
    for (const entry of this.drawChallengeEntries.values()) {
      if (entry.session_id === input.sourceSessionId) entry.session_id = targetSessionId;
    }
    for (const challenge of selfMergeChallenges) {
      challenge.status = "cancelled";
      challenge.cancel_reason = "void_self_merge";
      challenge.cancel_request_id = null;
      challenge.cancelled_at = input.now;
    }

    const targetActiveFriendInvite = [...this.friendInvites.values()].find(
      (invite) =>
        invite.owner_session_id === targetSessionId &&
        invite.status === "active" &&
        invite.expires_at > input.now,
    );
    for (const invite of this.friendInvites.values()) {
      if (invite.owner_session_id !== input.sourceSessionId) continue;
      invite.owner_session_id = targetSessionId;
      if (targetActiveFriendInvite && invite.status === "active") {
        invite.status = "revoked";
        invite.revoked_at = input.now;
      }
    }
    for (const [key, receipt] of [...this.friendInviteRequests]) {
      if (receipt.ownerSessionId !== input.sourceSessionId) continue;
      const targetKey = this.friendInviteRequestKey(targetSessionId, receipt.requestId);
      if (!this.friendInviteRequests.has(targetKey)) {
        this.friendInviteRequests.set(targetKey, {
          ...receipt,
          ownerSessionId: targetSessionId,
        });
      }
      this.friendInviteRequests.delete(key);
    }
    for (const connection of this.friendConnections.values()) {
      if (connection.inviter_session_id === input.sourceSessionId) {
        connection.inviter_session_id = targetSessionId;
      }
      if (connection.invitee_session_id === input.sourceSessionId) {
        connection.invitee_session_id = targetSessionId;
      }
    }
    const canonicalFriendPairs = new Map<string, FriendConnectionRow>();
    for (const connection of [...this.friendConnections.values()].sort(
      (left, right) => left.accepted_at - right.accepted_at || left.id.localeCompare(right.id),
    )) {
      if (connection.inviter_session_id === connection.invitee_session_id) {
        this.friendConnections.delete(connection.id);
        continue;
      }
      const pairKey = [connection.inviter_session_id, connection.invitee_session_id]
        .sort()
        .join(":");
      if (canonicalFriendPairs.has(pairKey)) {
        this.friendConnections.delete(connection.id);
      } else {
        canonicalFriendPairs.set(pairKey, connection);
      }
    }

    for (const block of this.socialBlocks.values()) {
      if (block.blocker_session_id === input.sourceSessionId) {
        block.blocker_session_id = targetSessionId;
      }
      if (block.subject_session_id === input.sourceSessionId) {
        block.subject_session_id = targetSessionId;
      }
    }
    const canonicalBlocks = new Map<string, SocialBlockRow>();
    for (const block of [...this.socialBlocks.values()].sort(
      (left, right) => left.created_at - right.created_at || left.id.localeCompare(right.id),
    )) {
      if (block.blocker_session_id === block.subject_session_id) {
        this.socialBlocks.delete(block.id);
        continue;
      }
      const pairKey = `${block.blocker_session_id}:${block.subject_session_id}`;
      const existing = canonicalBlocks.get(pairKey);
      if (!existing) {
        canonicalBlocks.set(pairKey, block);
        continue;
      }
      if (block.status === "active" && existing.status !== "active") {
        existing.status = "active";
        existing.created_at = block.created_at;
        existing.updated_at = Math.max(existing.updated_at, block.updated_at);
        existing.revoked_at = null;
        existing.display_name_snapshot = block.display_name_snapshot;
      }
      this.socialBlocks.delete(block.id);
    }
    for (const report of this.socialReports.values()) {
      if (report.reporter_session_id === input.sourceSessionId) {
        report.reporter_session_id = targetSessionId;
      }
      if (report.subject_session_id === input.sourceSessionId) {
        report.subject_session_id = targetSessionId;
      }
      if (report.reporter_session_id === report.subject_session_id) {
        this.socialReports.delete(report.id);
      }
    }
    const recentReportWindows = new Map<string, SocialReportRow>();
    for (const report of [...this.socialReports.values()].sort(
      (left, right) => left.created_at - right.created_at || left.id.localeCompare(right.id),
    )) {
      const reportKey = `${report.reporter_session_id}:${report.subject_session_id}:${report.source}:${report.reason}`;
      const previous = recentReportWindows.get(reportKey);
      if (previous && report.created_at - previous.created_at < 24 * 60 * 60_000) {
        this.socialReports.delete(report.id);
      } else {
        recentReportWindows.set(reportKey, report);
      }
    }
    for (const [key, receipt] of [...this.socialSafetyReceipts]) {
      const block = receipt.kind === "block" ? this.socialBlocks.get(receipt.recordId) : undefined;
      const report = receipt.kind === "report" ? this.socialReports.get(receipt.recordId) : undefined;
      if (!block && !report) {
        this.socialSafetyReceipts.delete(key);
        continue;
      }
      const actorSessionId = block?.blocker_session_id ?? report!.reporter_session_id;
      const payloadKey = block
        ? `${receipt.payloadKey.split(":", 1)[0]}:${block.subject_session_id}`
        : createHash("sha256").update(JSON.stringify({
            subjectSessionId: report!.subject_session_id,
            source: report!.source,
            reason: report!.reason,
            note: report!.note,
          })).digest("hex");
      const targetKey = this.socialSafetyReceiptKey(actorSessionId, receipt.requestId);
      if (targetKey !== key && this.socialSafetyReceipts.has(targetKey)) {
        this.socialSafetyReceipts.delete(key);
        continue;
      }
      this.socialSafetyReceipts.set(targetKey, {
        ...receipt,
        actorSessionId,
        payloadKey,
      });
      if (targetKey !== key) this.socialSafetyReceipts.delete(key);
    }

    for (const league of this.privateLeagues.values()) {
      if (league.owner_session_id === input.sourceSessionId) {
        league.owner_session_id = targetSessionId;
        league.updated_at = input.now;
      }
    }
    const statusRank: Record<PrivateLeagueMemberRow["status"], number> = {
      active: 5,
      pending: 4,
      left: 3,
      removed: 2,
      rejected: 1,
    };
    const sourceMemberships = [...this.privateLeagueMembers.values()].filter(
      (member) => member.session_id === input.sourceSessionId,
    );
    for (const sourceMember of sourceMemberships) {
      const targetMember = [...this.privateLeagueMembers.values()].find(
        (candidate) =>
          candidate.id !== sourceMember.id &&
          candidate.league_id === sourceMember.league_id &&
          candidate.session_id === targetSessionId,
      );
      if (!targetMember) {
        sourceMember.session_id = targetSessionId;
        continue;
      }
      const keepSource =
        sourceMember.role === "owner" ||
        (targetMember.role !== "owner" && statusRank[sourceMember.status] > statusRank[targetMember.status]);
      const keeper = keepSource ? sourceMember : targetMember;
      const loser = keepSource ? targetMember : sourceMember;
      if (keeper.role !== "owner" && loser.role === "owner") keeper.role = "owner";
      if (statusRank[loser.status] > statusRank[keeper.status]) {
        keeper.status = loser.status;
        keeper.joined_at = loser.joined_at;
        keeper.decided_at = loser.decided_at;
        keeper.exited_at = loser.exited_at;
      }
      if (keepSource) keeper.session_id = targetSessionId;
      for (const [key, snapshot] of [...this.privateLeagueDailySnapshots]) {
        if (snapshot.member_id !== loser.id) continue;
        const targetKey = this.privateLeagueSnapshotKey(keeper.id, snapshot.date_key);
        if (!this.privateLeagueDailySnapshots.has(targetKey)) {
          this.privateLeagueDailySnapshots.set(targetKey, {
            ...snapshot,
            member_id: keeper.id,
          });
        }
        this.privateLeagueDailySnapshots.delete(key);
      }
      for (const receipt of this.privateLeagueReceipts.values()) {
        if (receipt.memberId === loser.id) receipt.memberId = keeper.id;
      }
      this.privateLeagueMembers.delete(loser.id);
    }
    for (const [key, receipt] of [...this.privateLeagueReceipts]) {
      if (receipt.actorSessionId !== input.sourceSessionId) continue;
      const targetKey = this.privateLeagueReceiptKey(targetSessionId, receipt.requestId);
      if (!this.privateLeagueReceipts.has(targetKey)) {
        this.privateLeagueReceipts.set(targetKey, {
          ...receipt,
          actorSessionId: targetSessionId,
        });
      }
      this.privateLeagueReceipts.delete(key);
    }

    const sourcePartyPlayers = [...this.partyPlayers.values()].filter(
      (player) => player.session_id === input.sourceSessionId,
    );
    for (const sourcePlayer of sourcePartyPlayers) {
      const targetPlayer = this.partyPlayersForLobby(sourcePlayer.lobby_id).find(
        (candidate) =>
          candidate.id !== sourcePlayer.id &&
          candidate.session_id === targetSessionId &&
          candidate.status !== "deleted",
      );
      if (!targetPlayer) {
        sourcePlayer.session_id = targetSessionId;
        continue;
      }
      const keeper =
        sourcePlayer.joined_at < targetPlayer.joined_at ||
        (sourcePlayer.joined_at === targetPlayer.joined_at &&
          sourcePlayer.join_order < targetPlayer.join_order)
          ? sourcePlayer
          : targetPlayer;
      const loser = keeper.id === sourcePlayer.id ? targetPlayer : sourcePlayer;
      keeper.session_id = targetSessionId;
      if (loser.role === "host" && keeper.role !== "host") {
        keeper.role = "host";
        const lobby = this.partyLobbies.get(keeper.lobby_id);
        if (lobby) lobby.host_player_id = keeper.id;
      }
      loser.session_id = null;
      loser.status = "left";
      loser.ready = false;
      loser.health = 0;
      loser.left_at = input.now;
      for (const [key, draft] of this.partyDrafts) {
        if (draft.player_id === loser.id) this.partyDrafts.delete(key);
      }
      for (const submission of this.partySubmissions.values()) {
        if (submission.player_id !== loser.id) continue;
        const round = this.partyRounds.get(submission.round_id);
        if (round?.status !== "active") continue;
        this.partySubmissions.delete(submission.id);
      }
      for (const [key, vote] of this.partySpyVotes) {
        if (vote.voter_player_id !== loser.id) continue;
        const round = this.partyRounds.get(vote.round_id);
        if (round?.status === "active") this.partySpyVotes.delete(key);
      }
      for (const region of this.partySpyRegions.values()) {
        if (region.player_id !== loser.id) continue;
        const round = this.partyRounds.get(region.round_id);
        if (
          round?.status === "active" &&
          region.submitted_at === null &&
          region.timed_out_at === null
        ) {
          region.request_id = null;
          region.drawing_png_base64 = null;
          region.drawing_timeline = null;
          region.timed_out_at = Math.max(
            region.starts_at,
            Math.min(input.now, region.locks_at),
          );
        }
      }
      for (const receipt of this.partyReceipts.values()) {
        if (receipt.playerId === loser.id) receipt.playerId = keeper.id;
      }
    }
    for (const [key, receipt] of [...this.partyReceipts]) {
      if (receipt.actorSessionId !== input.sourceSessionId) continue;
      const targetKey = this.partyReceiptKey(targetSessionId, receipt.requestId);
      if (!this.partyReceipts.has(targetKey)) {
        this.partyReceipts.set(targetKey, {
          ...receipt,
          actorSessionId: targetSessionId,
        });
      }
      this.partyReceipts.delete(key);
    }
    const sourceAttempts = this.partyJoinAttempts.get(input.sourceSessionId) ?? [];
    if (sourceAttempts.length) {
      this.partyJoinAttempts.set(targetSessionId, [
        ...(this.partyJoinAttempts.get(targetSessionId) ?? []),
        ...sourceAttempts,
      ].sort((left, right) => left - right));
      this.partyJoinAttempts.delete(input.sourceSessionId);
    }

    const targetDailyResults = new Set(
      this.results.flatMap((row) =>
        row.session_id === targetSessionId && row.mode === "daily" && row.date_key
          ? [row.date_key]
          : [],
      ),
    );
    const targetArchiveResults = new Set(
      this.results.flatMap((row) =>
        row.session_id === targetSessionId && row.mode === "archive" && row.date_key
          ? [row.date_key]
          : [],
      ),
    );
    const sourceHadGalleryRows = this.results.some(
      (row) =>
        row.session_id === input.sourceSessionId &&
        row.mode !== "challenge" &&
        row.mode !== "bounty",
    );
    for (let index = this.results.length - 1; index >= 0; index -= 1) {
      const row = this.results[index];
      if (!row || row.session_id !== input.sourceSessionId) continue;
      const conflict =
        row.date_key !== null &&
        ((row.mode === "daily" && targetDailyResults.has(row.date_key)) ||
          (row.mode === "archive" && targetArchiveResults.has(row.date_key)));
      if (conflict) {
        const sourceChallenge = [...this.drawChallenges.values()].find(
          (challenge) => challenge.source_result_id === row.id,
        );
        if (sourceChallenge) {
          row.session_id = targetSessionId;
          row.mode = "challenge";
          row.puzzle_id = `challenge:${sourceChallenge.id}:creator`;
          row.date_key = null;
          row.pack_key = null;
          row.pack_position = null;
          row.pack_content_version = null;
        } else {
          this.results.splice(index, 1);
        }
      } else row.session_id = targetSessionId;
    }
    if (sourceHadGalleryRows) {
      const targetSession = this.sessions.get(targetSessionId);
      if (targetSession) targetSession.galleryRevision += 1;
    }

    const targetRecallDates = new Set(
      [...this.recallRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetArchiveRecallDates = new Set(
      [...this.recallRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "archive" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    for (const [runId, run] of [...this.recallRuns.entries()]) {
      if (run.session_id !== input.sourceSessionId) continue;
      const conflicts = run.date_key && (
        (run.mode === "daily" && targetRecallDates.has(run.date_key)) ||
        (run.mode === "archive" && targetArchiveRecallDates.has(run.date_key))
      );
      if (conflicts) {
        this.recallRuns.delete(runId);
        for (let index = this.recallRounds.length - 1; index >= 0; index -= 1) {
          if (this.recallRounds[index]?.run_id === runId) this.recallRounds.splice(index, 1);
        }
      } else run.session_id = targetSessionId;
    }

    const targetBuildDates = new Set(
      [...this.buildRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "daily" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    const targetArchiveBuildDates = new Set(
      [...this.buildRuns.values()].flatMap((run) =>
        run.session_id === targetSessionId && run.mode === "archive" && run.date_key
          ? [run.date_key]
          : [],
      ),
    );
    for (const [runId, run] of [...this.buildRuns.entries()]) {
      if (run.session_id !== input.sourceSessionId) continue;
      if (
        run.date_key &&
        ((run.mode === "daily" && targetBuildDates.has(run.date_key)) ||
          (run.mode === "archive" && targetArchiveBuildDates.has(run.date_key)))
      ) {
        this.buildRuns.delete(runId);
        for (let index = this.buildAttempts.length - 1; index >= 0; index -= 1) {
          if (this.buildAttempts[index]?.run_id === runId) this.buildAttempts.splice(index, 1);
        }
      } else run.session_id = targetSessionId;
    }

    for (const key of duplicateGrowthKeys) this.growthEvents.delete(key);
    for (const [claimId, claim] of this.growthClaims) {
      if (
        selfMergeChallengeKeys.has(claim.source_key) ||
        duplicateGrowthKeys.has(claim.source_key)
      ) {
        this.growthClaims.delete(claimId);
      }
    }
    for (const award of this.growthEvents.values()) {
      if (award.progress.session_id !== input.sourceSessionId) continue;
      award.progress.session_id = targetSessionId;
      if (award.claim) award.claim.session_id = targetSessionId;
    }
    for (const claim of this.growthClaims.values()) {
      if (claim.session_id === input.sourceSessionId) claim.session_id = targetSessionId;
    }

    for (const [key, grant] of [...this.accessGrants.entries()]) {
      if (
        [...selfMergeChallengeKeys].some(
          (sourceKey) => grant.source_key === `${sourceKey}:starter`,
        ) ||
        [...duplicateGrowthKeys].some(
          (sourceKey) => grant.source_key === sourceKey || grant.source_key === `${sourceKey}:starter`,
        ) ||
        voidedChallengeClaimIds.has(grant.source_key) ||
        duplicateGrowthClaimIds.has(grant.source_key)
      ) {
        this.accessGrants.delete(key);
      }
    }

    const bountyClaimGroups = new Map<string, BountyClaimRow[]>();
    for (const claim of this.bountyClaims.values()) {
      if (claim.owner_id !== input.sourceSessionId && claim.owner_id !== targetSessionId) continue;
      const semanticKey = `${claim.board_id}:${claim.target_key}`;
      bountyClaimGroups.set(
        semanticKey,
        [...(bountyClaimGroups.get(semanticKey) ?? []), claim],
      );
    }
    for (const claims of bountyClaimGroups.values()) {
      const ordered = [...claims].sort(
        (left, right) =>
          left.claimed_at - right.claimed_at || left.id.localeCompare(right.id),
      );
      const winner = ordered[0]!;
      winner.owner_id = targetSessionId;
      for (const duplicate of ordered.slice(1)) this.bountyClaims.delete(duplicate.id);
      const board = [...this.bountyBoards.values()].find(
        (record) => record.board.id === winner.board_id,
      )?.board;
      if (board) {
        const canonicalSourceKey = `bounty:${board.rules_version}:${targetSessionId}:${winner.board_id}:${winner.target_key}`;
        if (winner.growth_source_key !== canonicalSourceKey) {
          const priorSourceKey = winner.growth_source_key;
          const event = this.growthEvents.get(priorSourceKey);
          if (event && !this.growthEvents.has(canonicalSourceKey)) {
            this.growthEvents.delete(priorSourceKey);
            this.growthEvents.set(canonicalSourceKey, event);
          }
          for (const growthClaim of this.growthClaims.values()) {
            if (growthClaim.source_key === priorSourceKey) {
              growthClaim.source_key = canonicalSourceKey;
            }
          }
          for (const grant of this.accessGrants.values()) {
            if (grant.source_key === priorSourceKey) grant.source_key = canonicalSourceKey;
            if (grant.source_key === `${priorSourceKey}:starter`) {
              grant.source_key = `${canonicalSourceKey}:starter`;
            }
          }
          winner.growth_source_key = canonicalSourceKey;
        }
      }
    }

    const bountyRewardGroups = new Map<string, BountyRewardRow[]>();
    for (const reward of this.bountyRewards.values()) {
      if (reward.owner_id !== input.sourceSessionId && reward.owner_id !== targetSessionId) continue;
      bountyRewardGroups.set(
        reward.board_id,
        [...(bountyRewardGroups.get(reward.board_id) ?? []), reward],
      );
    }
    const discardedRewardIds = new Set<string>();
    for (const rewards of bountyRewardGroups.values()) {
      const ordered = [...rewards].sort(
        (left, right) =>
          left.completed_at - right.completed_at || left.id.localeCompare(right.id),
      );
      const winner = ordered[0]!;
      winner.owner_id = targetSessionId;
      for (const duplicate of ordered.slice(1)) {
        discardedRewardIds.add(duplicate.id);
        this.bountyRewards.delete(duplicate.id);
      }
    }
    for (const [key, grant] of [...this.accessGrants.entries()]) {
      if (
        grant.source_type === "bounty" &&
        [...discardedRewardIds].some(
          (rewardId) => grant.source_key === `bounty-reward:${rewardId}`,
        )
      ) {
        this.accessGrants.delete(key);
      }
    }

    for (const [key, grant] of [...this.accessGrants.entries()]) {
      if (grant.session_id !== input.sourceSessionId) continue;
      if (grant.source_type === "bounty") {
        grant.session_id = targetSessionId;
        continue;
      }
      const targetKey = `${targetSessionId}:${grant.entitlement_key}`;
      if (!this.accessGrants.has(targetKey)) {
        grant.session_id = targetSessionId;
        this.accessGrants.set(targetKey, grant);
      }
      this.accessGrants.delete(key);
    }

    for (const [key, receipt] of [...this.bountyIdempotencyReceipts.entries()]) {
      if (receipt.ownerId !== input.sourceSessionId) continue;
      const targetKey = this.bountyReceiptKey(targetSessionId, receipt.requestId);
      if (!this.bountyIdempotencyReceipts.has(targetKey)) {
        receipt.ownerId = targetSessionId;
        if (receipt.action === "claim_target") {
          const saved = receipt.response as BountyTargetClaimRecord;
          const claim = this.bountyClaims.get(saved.claim.id);
          const award = claim
            ? await this.findGrowthAward(targetSessionId, claim.growth_source_key)
            : undefined;
          if (claim && award) receipt.response = { claim: { ...claim }, award, deduplicated: true };
        } else {
          const saved = receipt.response as BountyRewardClaimRecord;
          const reward = this.bountyRewards.get(saved.reward.id);
          const grant = reward
            ? [...this.accessGrants.values()].find(
                (candidate) =>
                  candidate.source_type === "bounty" &&
                  candidate.source_key === `bounty-reward:${reward.id}`,
              )
            : undefined;
          if (reward) {
            receipt.response = {
              reward: { ...reward },
              grant: grant ? { ...grant } : null,
              deduplicated: true,
            };
          }
        }
        this.bountyIdempotencyReceipts.set(targetKey, receipt);
      }
      this.bountyIdempotencyReceipts.delete(key);
    }

    for (const [key, row] of [...this.packProgress.entries()]) {
      if (row.session_id !== input.sourceSessionId) continue;
      const targetKey = `${targetSessionId}:${row.pack_key}:${row.flag_code}`;
      const target = this.packProgress.get(targetKey);
      if (!target) {
        row.session_id = targetSessionId;
        this.packProgress.set(targetKey, row);
      } else {
        const sourceIsLatest = row.updated_at > target.updated_at;
        target.best_score = Math.max(target.best_score, row.best_score);
        target.sticker_earned_at =
          target.sticker_earned_at === null
            ? row.sticker_earned_at
            : row.sticker_earned_at === null
              ? target.sticker_earned_at
              : Math.min(target.sticker_earned_at, row.sticker_earned_at);
        if (sourceIsLatest) {
          target.latest_activity = row.latest_activity;
          target.latest_source_key = row.latest_source_key;
          target.updated_at = row.updated_at;
        }
      }
      this.packProgress.delete(key);
    }
    for (const event of this.packScoreEvents.values()) {
      if (event.sessionId === input.sourceSessionId) event.sessionId = targetSessionId;
    }
    for (const [key, earnedAt] of [...this.packTrophies.entries()]) {
      if (!key.startsWith(`${input.sourceSessionId}:`)) continue;
      const suffix = key.slice(input.sourceSessionId.length + 1);
      const targetKey = `${targetSessionId}:${suffix}`;
      const targetEarnedAt = this.packTrophies.get(targetKey);
      this.packTrophies.set(
        targetKey,
        targetEarnedAt === undefined ? earnedAt : Math.min(targetEarnedAt, earnedAt),
      );
      this.packTrophies.delete(key);
    }

    for (const [key, unlock] of [...this.archiveUnlocks.entries()]) {
      if (unlock.session_id !== input.sourceSessionId) continue;
      const targetKey = `${targetSessionId}:${unlock.date_key}`;
      if (!this.archiveUnlocks.has(targetKey)) {
        unlock.session_id = targetSessionId;
        this.archiveUnlocks.set(targetKey, unlock);
      }
      this.archiveUnlocks.delete(key);
    }

    for (const [key, goal] of [...this.trainingGoals.entries()]) {
      if (goal.session_id !== input.sourceSessionId) continue;
      const targetKey = trainingGoalKey(targetSessionId, goal.family, goal.scope);
      if (!this.trainingGoals.has(targetKey)) {
        this.trainingGoals.set(targetKey, { ...goal, session_id: targetSessionId });
      }
      this.trainingGoals.delete(key);
    }

    if (mergedGrowth) {
      mergedGrowth.starter_pack_granted = [...this.accessGrants.values()].some(
        (grant) =>
          (grant.session_id === targetSessionId ||
            grant.session_id === input.sourceSessionId) &&
          grant.source_type === "progress_milestone" &&
          grant.source_key.endsWith(":starter") &&
          grant.revoked_at === null,
      );
      this.growthProgress.set(targetSessionId, mergedGrowth);
    }
    this.growthProgress.delete(input.sourceSessionId);
    for (const receipt of this.bountyIdempotencyReceipts.values()) {
      if (receipt.ownerId !== targetSessionId) continue;
      if (receipt.action === "claim_target") {
        const saved = receipt.response as BountyTargetClaimRecord;
        const claim = this.bountyClaims.get(saved.claim.id) ??
          [...this.bountyClaims.values()].find(
            (candidate) =>
              candidate.owner_id === targetSessionId &&
              candidate.board_id === saved.claim.board_id &&
              candidate.target_key === saved.claim.target_key,
          );
        const award = claim
          ? await this.findGrowthAward(targetSessionId, claim.growth_source_key)
          : undefined;
        if (claim && award) {
          receipt.response = { claim: { ...claim }, award, deduplicated: true };
        }
      } else {
        const saved = receipt.response as BountyRewardClaimRecord;
        const reward = this.bountyRewards.get(saved.reward.id) ??
          [...this.bountyRewards.values()].find(
            (candidate) =>
              candidate.owner_id === targetSessionId &&
              candidate.board_id === saved.reward.board_id,
          );
        const grant = reward
          ? [...this.accessGrants.values()].find(
              (candidate) =>
                candidate.source_type === "bounty" &&
                candidate.source_key === `bounty-reward:${reward.id}`,
            )
          : undefined;
        if (reward) {
          receipt.response = {
            reward: { ...reward },
            grant: grant ? { ...grant } : null,
            deduplicated: true,
          };
        }
      }
    }
    const sourceProfile = this.sessions.get(input.sourceSessionId);
    const targetProfile = this.sessions.get(targetSessionId);
    const sourcePublication = this.publicProfiles.get(input.sourceSessionId);
    const targetPublication = this.publicProfiles.get(targetSessionId);
    if (sourcePublication && !targetPublication) {
      this.publicProfiles.delete(input.sourceSessionId);
      this.publicProfiles.set(targetSessionId, {
        ...sourcePublication,
        owner_session_id: targetSessionId,
        revision: sourcePublication.revision + 1,
        updated_at: input.now,
      });
    } else if (sourcePublication) {
      this.publicProfiles.delete(input.sourceSessionId);
    }
    for (const [receiptKey, receipt] of this.publicProfileReceipts) {
      if (receipt.ownerSessionId === input.sourceSessionId) {
        this.publicProfileReceipts.delete(receiptKey);
      }
    }
    for (const [key, read] of [...this.privateActivityReads]) {
      if (read.owner_session_id !== input.sourceSessionId) continue;
      const targetKey = `${targetSessionId}:${read.event_fingerprint}`;
      const target = this.privateActivityReads.get(targetKey);
      if (!target || read.read_at < target.read_at) {
        this.privateActivityReads.set(targetKey, {
          ...read,
          owner_session_id: targetSessionId,
        });
      }
      this.privateActivityReads.delete(key);
    }
    for (const [key, receipt] of [...this.privateActivityMutationReceipts]) {
      if (receipt.ownerSessionId !== input.sourceSessionId) continue;
      const targetKey = `${targetSessionId}:${receipt.requestId}`;
      if (!this.privateActivityMutationReceipts.has(targetKey)) {
        this.privateActivityMutationReceipts.set(targetKey, {
          ...receipt,
          ownerSessionId: targetSessionId,
        });
      }
      this.privateActivityMutationReceipts.delete(key);
    }
    if (sourceProfile && targetProfile) {
      if (!targetProfile.displayName && sourceProfile.displayName) {
        targetProfile.displayName = sourceProfile.displayName;
        targetProfile.displayNameKey = sourceProfile.displayNameKey;
        targetProfile.rankingVisible = sourceProfile.rankingVisible;
      }
      if (!targetProfile.equippedStickerFlagCode && sourceProfile.equippedStickerFlagCode) {
        targetProfile.equippedStickerPackKey = sourceProfile.equippedStickerPackKey;
        targetProfile.equippedStickerFlagCode = sourceProfile.equippedStickerFlagCode;
      }
      sourceProfile.displayName = null;
      sourceProfile.displayNameKey = null;
      sourceProfile.rankingVisible = false;
      sourceProfile.recallRankingVisible = false;
      sourceProfile.equippedStickerPackKey = null;
      sourceProfile.equippedStickerFlagCode = null;
    }

    this.accountSessions.set(input.sourceSessionId, {
      account_id: account.id,
      session_id: input.sourceSessionId,
      device_key: randomUUID(),
      linked_at: input.now,
      migrated_at: input.now,
    });
    account.updated_at = input.now;
    token.consumedAt = input.now;
    const result: AccountMergeRecord = {
      account: { ...account },
      ...fresh,
      combined: this.summarizeSession(targetSessionId),
      merged_at: input.now,
      deduplicated: false,
    };
    token.result = result;
    return result;
  }

  async getAccountDataSummary(sessionId: string) {
    return this.summarizeSession(await this.resolveSessionId(sessionId));
  }

  async exportAccountData(sessionId: string): Promise<AccountExportRecord> {
    const targetSessionId = await this.resolveSessionId(sessionId);
    const stripSession = <T extends { session_id: string }>(row: T) => {
      const { session_id: _sessionId, ...rest } = row;
      return rest;
    };
    const runIds = new Set(
      [...this.recallRuns.values()]
        .filter((run) => run.session_id === targetSessionId)
        .map((run) => run.id),
    );
    const buildRunIds = new Set(
      [...this.buildRuns.values()]
        .filter((run) => run.session_id === targetSessionId)
        .map((run) => run.id),
    );
    const [friendConnections, privateLeagues, socialBlocks, socialReports] = await Promise.all([
      this.listFriendConnections(targetSessionId),
      this.listPrivateLeagues(targetSessionId),
      this.listSocialBlocks(targetSessionId),
      this.listSocialReports(targetSessionId),
    ]);
    const blockedFriendSubjects = new Set(
      socialBlocks
        .filter((row) => row.status === "active")
        .flatMap((row) => {
          if (row.blocker_session_id === targetSessionId) return [row.subject_session_id];
          if (row.subject_session_id === targetSessionId) return [row.blocker_session_id];
          return [];
        }),
    );
    return {
      summary: this.summarizeSession(targetSessionId),
      data: sanitizeBountySourceKeysForExport({
        results: this.results
          .filter((row) => row.session_id === targetSessionId)
          .map((row) => ({
            ...stripSession(row),
            drawingDataUrl: `data:image/png;base64,${row.drawing_png_base64}`,
            drawing_png_base64: undefined,
          })),
        recallRuns: [...this.recallRuns.values()]
          .filter((run) => run.session_id === targetSessionId)
          .map(stripSession),
        recallRounds: this.recallRounds.filter((round) => runIds.has(round.run_id)),
        buildRuns: [...this.buildRuns.values()]
          .filter((run) => run.session_id === targetSessionId)
          .map(stripSession),
        buildAttempts: this.buildAttempts.filter((attempt) => buildRunIds.has(attempt.run_id)),
        growthProgress: this.growthProgress.get(targetSessionId)
          ? stripSession(this.growthProgress.get(targetSessionId)!)
          : null,
        growthClaims: [...this.growthClaims.values()]
          .filter((claim) => claim.session_id === targetSessionId)
          .map(stripSession),
        accessGrants: [...this.accessGrants.values()]
          .filter((grant) => grant.session_id === targetSessionId)
          .map(stripSession),
        bountyBoards: [...this.bountyBoards.values()].flatMap((record) => {
          const owned = this.results.some(
            (result) =>
              result.session_id === targetSessionId &&
              result.bounty_board_id === record.board.id,
          ) || [...this.bountyClaims.values()].some(
            (claim) => claim.owner_id === targetSessionId && claim.board_id === record.board.id,
          ) || [...this.bountyRewards.values()].some(
            (reward) => reward.owner_id === targetSessionId && reward.board_id === record.board.id,
          );
          return owned ? [cloneBountyBoardRecord(record)] : [];
        }),
        bountyClaims: [...this.bountyClaims.values()]
          .filter((claim) => claim.owner_id === targetSessionId)
          .sort(
            (left, right) =>
              left.claimed_at - right.claimed_at || left.id.localeCompare(right.id),
          )
          .map((claim) => ({
            id: claim.id,
            boardId: claim.board_id,
            targetKey: claim.target_key,
            resultKey: claim.result_key,
            stepsAwarded: claim.steps_awarded,
            claimedAt: claim.claimed_at,
          })),
        bountyRewards: [...this.bountyRewards.values()]
          .filter((reward) => reward.owner_id === targetSessionId)
          .sort(
            (left, right) =>
              left.completed_at - right.completed_at || left.id.localeCompare(right.id),
          )
          .map((reward) => ({
            id: reward.id,
            boardId: reward.board_id,
            status: reward.status,
            packKey: reward.pack_key,
            packContentVersion: reward.pack_content_version,
            startsAt: reward.starts_at,
            endsAt: reward.ends_at,
            completedAt: reward.completed_at,
          })),
        bountyAccessGrants: [...this.accessGrants.values()]
          .filter(
            (grant) =>
              grant.session_id === targetSessionId && grant.source_type === "bounty",
          )
          .sort((left, right) => left.granted_at - right.granted_at)
          .map((grant) => ({
            id: grant.id,
            packKey: grant.entitlement_key,
            grantedAt: grant.granted_at,
            endsAt: grant.ends_at,
            revokedAt: grant.revoked_at,
          })),
        packProgress: [...this.packProgress.values()]
          .filter((row) => row.session_id === targetSessionId)
          .map(stripSession),
        packTrophies: [...this.packTrophies.entries()].flatMap(([key, earnedAt]) =>
          key.startsWith(`${targetSessionId}:`)
            ? [{ key: key.slice(targetSessionId.length + 1), earnedAt }]
            : [],
        ),
        archiveUnlocks: [...this.archiveUnlocks.values()]
          .filter((unlock) => unlock.session_id === targetSessionId)
          .map(stripSession),
        trainingGoals: [...this.trainingGoals.values()]
          .filter((goal) => goal.session_id === targetSessionId)
          .sort(
            (left, right) =>
              left.family.localeCompare(right.family) || left.scope.localeCompare(right.scope),
          )
          .map((goal) => ({
            family: goal.family,
            scope: goal.scope,
            targetActiveDays: goal.target_active_days,
            rulesVersion: goal.rules_version,
            createdAt: new Date(goal.created_at).toISOString(),
            updatedAt: new Date(goal.updated_at).toISOString(),
          })),
        drawChallenges: [...this.drawChallenges.values()].flatMap((challenge) => {
          const ownEntry = [...this.drawChallengeEntries.values()].find(
            (entry) =>
              entry.challenge_id === challenge.id && entry.session_id === targetSessionId,
          );
          const isIntendedOpponent =
            challenge.challenge_kind === "rematch" &&
            challenge.intended_opponent_session_id === targetSessionId;
          if (!ownEntry && !isIntendedOpponent) return [];
          const ownResult = ownEntry?.result_id
            ? this.results.find((result) => result.id === ownEntry.result_id)
            : undefined;
          return [{
            id: challenge.id,
            challengeKind: challenge.challenge_kind,
            parentChallengeId: challenge.parent_challenge_id,
            role: ownEntry?.role ?? "opponent",
            sourceMode: challenge.source_mode,
            sourceDateKey: challenge.source_date_key,
            flagCode: challenge.flag_code,
            algorithmVersion: challenge.algorithm_version,
            gradeConfigVersion: challenge.grade_config_version,
            rulesVersion: challenge.rules_version,
            status: challenge.status,
            cancelReason: challenge.cancel_reason,
            createdAt: challenge.created_at,
            expiresAt: challenge.expires_at,
            acceptedAt: challenge.accepted_at,
            completedAt: challenge.completed_at,
            cancelledAt: challenge.cancelled_at,
            ownEntry: ownEntry
              ? {
                  id: ownEntry.id,
                  resultMode: ownEntry.result_mode,
                  acceptedAt: ownEntry.accepted_at,
                  completedAt: ownEntry.completed_at,
                  drawingDataUrl: ownResult
                    ? `data:image/png;base64,${ownResult.drawing_png_base64}`
                    : null,
                }
              : null,
          }];
        }),
        friendConnections: friendConnections
          .filter((row) => !blockedFriendSubjects.has(row.other_session_id))
          .map((row) => ({
            role: row.role,
            displayName: row.public_display_name,
            acceptedAt: new Date(row.connection.accepted_at).toISOString(),
            sharedChallenges: row.shared_challenges,
            sharedDays: row.shared_days,
            lastSharedAt:
              row.last_shared_at === null
                ? null
                : new Date(row.last_shared_at).toISOString(),
          })),
        socialBlocks: socialBlocks
          .filter((row) => row.blocker_session_id === targetSessionId && row.status === "active")
          .map((row) => ({
            displayName: row.display_name_snapshot,
            blockedAt: new Date(row.created_at).toISOString(),
          })),
        socialReports: socialReports.map((row) => ({
          source: row.source,
          displayName: row.display_name_snapshot,
          reason: row.reason,
          status: row.status,
          reportedAt: new Date(row.created_at).toISOString(),
        })),
        privateLeagues: privateLeagues.map((row) => ({
          name: row.league.name,
          status: row.league.status,
          joinPolicy: row.league.join_policy,
          role: row.viewer.role,
          memberStatus: row.viewer.status,
          createdAt: new Date(row.league.created_at).toISOString(),
          closedAt:
            row.league.closed_at === null
              ? null
              : new Date(row.league.closed_at).toISOString(),
        })),
        partyMatches: [...this.partyPlayers.values()]
          .filter((player) => player.session_id === targetSessionId)
          .sort(
            (left, right) =>
              left.joined_at - right.joined_at || left.join_order - right.join_order,
          )
          .flatMap((player) => {
            const lobby = this.partyLobbies.get(player.lobby_id);
            if (!lobby) return [];
            return [{
              rulesVersion: lobby.rules_version,
              mode: lobby.mode,
              recallDifficulty: lobby.recall_difficulty,
              poolType: lobby.pool_type,
              poolTitle: lobby.pool_title,
              poolVersion: lobby.pool_version,
              poolFlagCount: lobby.pool_flag_codes.length,
              role: player.role,
              status: player.status,
              roundCount: lobby.current_round,
              finalPoints: player.points,
              finalHealth: player.health,
              spyEscapes: player.spy_escapes,
              correctSpyVotes: player.correct_spy_votes,
              recapConsentStatus:
                this.partyRecapConsents.get(this.partyRecapConsentKey(lobby.id, player.id))
                  ?.status ?? "not-given",
              recapPublicationStatus:
                this.partyRecapPublications.get(lobby.id)?.status ?? "unpublished",
              spyRoundOutcomes:
                lobby.mode === "spy"
                  ? [...this.partyRounds.values()]
                      .filter(
                        (round) =>
                          round.lobby_id === lobby.id &&
                          round.status === "result" &&
                          round.spy_player_id !== null &&
                          round.spy_caught !== null,
                      )
                      .sort((left, right) => left.round_index - right.round_index)
                      .map((round) => {
                        const ownVote = [...this.partySpyVotes.values()].find(
                          (vote) =>
                            vote.round_id === round.id &&
                            vote.voter_player_id === player.id,
                        );
                        const isSpy = round.spy_player_id === player.id;
                        return {
                          roundIndex: round.round_index,
                          viewerRole: isSpy ? "spy" : "operative",
                          outcome: isSpy
                            ? round.spy_caught
                              ? "caught"
                              : "escaped"
                            : !ownVote
                              ? "abstained"
                              : ownVote.target_player_id === round.spy_player_id
                                ? "correct"
                                : "incorrect",
                          caught: round.spy_caught,
                          completedAt:
                            round.locked_at === null
                              ? null
                              : new Date(round.locked_at).toISOString(),
                        };
                      })
                  : [],
              createdAt: new Date(lobby.created_at).toISOString(),
              completedAt:
                lobby.completed_at === null
                  ? null
                  : new Date(lobby.completed_at).toISOString(),
            }];
          }),
        publicProfile: this.sessions.get(targetSessionId)
          ? {
              displayName: this.sessions.get(targetSessionId)!.displayName,
              rankingVisible: this.sessions.get(targetSessionId)!.rankingVisible,
              recallRankingVisible: this.sessions.get(targetSessionId)!.recallRankingVisible,
              equippedStickerPackKey: this.sessions.get(targetSessionId)!.equippedStickerPackKey,
              equippedStickerFlagCode: this.sessions.get(targetSessionId)!.equippedStickerFlagCode,
            }
          : null,
        profilePublication: this.publicProfiles.get(targetSessionId)
          ? {
              publicKey: this.publicProfiles.get(targetSessionId)!.public_key,
              enabled: this.publicProfiles.get(targetSessionId)!.enabled,
              revision: this.publicProfiles.get(targetSessionId)!.revision,
              createdAt: new Date(this.publicProfiles.get(targetSessionId)!.created_at).toISOString(),
              publishedAt: this.publicProfiles.get(targetSessionId)!.published_at === null
                ? null
                : new Date(this.publicProfiles.get(targetSessionId)!.published_at!).toISOString(),
              updatedAt: new Date(this.publicProfiles.get(targetSessionId)!.updated_at).toISOString(),
            }
          : null,
      }),
    };
  }

  async deleteAccountData(sessionId: string) {
    const context = await this.getAccountBySession(sessionId);
    if (!context) throw new DatabaseConflictError("ACCOUNT_NOT_FOUND");
    const linkedSessionIds = [...this.accountSessions.values()]
      .filter((link) => link.account_id === context.account.id)
      .map((link) => link.session_id);
    const targetSessionId = context.account.owner_session_id;
    const deletedResults = this.results.filter(
      (row) => row.session_id === targetSessionId,
    ).length;
    for (const mergeToken of [...this.accountMergeTokens.values()]) {
      if (mergeToken.accountId === context.account.id) {
        this.accountMergeTokens.delete(mergeToken.tokenHash);
      }
    }
    for (const [identityKey, identity] of this.accountOAuthIdentities) {
      if (identity.account_id === context.account.id) {
        this.accountOAuthIdentities.delete(identityKey);
      }
    }
    this.accountPasswordCredentials.delete(context.account.id);
    for (const linkedSessionId of linkedSessionIds) this.accountSessions.delete(linkedSessionId);
    this.accounts.delete(context.account.id);
    for (const linkedSessionId of linkedSessionIds) await this.deleteSessionData(linkedSessionId);
    if (!linkedSessionIds.includes(targetSessionId)) await this.deleteSessionData(targetSessionId);
    return { deletedResults, deletedDevices: linkedSessionIds.length };
  }

  async getActiveFriendInvite(sessionId: string, now: number) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const invite = [...this.friendInvites.values()].find(
      (candidate) =>
        candidate.owner_session_id === ownerSessionId &&
        candidate.status === "active" &&
        candidate.expires_at > now,
    );
    return invite ? { ...invite } : undefined;
  }

  async createFriendInvite(input: Parameters<VexleDatabase["createFriendInvite"]>[0]) {
    return this.withFriendInviteMutation(async () => {
      if (
        !UUID_PATTERN.test(input.id) ||
        !UUID_PATTERN.test(input.requestId) ||
        !FRIEND_INVITE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
        !Number.isSafeInteger(input.now) ||
        !Number.isSafeInteger(input.expiresAt) ||
        input.expiresAt <= input.now ||
        input.expiresAt > input.now + 30 * 24 * 60 * 60_000
      ) {
        throw new DatabaseValidationError("The Friend invite creation request is invalid.");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("FRIEND_ACCOUNT_REQUIRED");
      const ownerSessionId = context.account.owner_session_id;
      const action: FriendInviteRow["request_action"] = input.rotate ? "rotate" : "create";
      const receiptKey = this.friendInviteRequestKey(ownerSessionId, input.requestId);
      const receipt = this.friendInviteRequests.get(receiptKey);
      if (receipt) {
        if (receipt.action !== action) {
          throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
        }
        const receiptInvite = this.friendInvites.get(receipt.inviteId);
        if (!receiptInvite) {
          throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
        }
        return { invite: { ...receiptInvite }, deduplicated: true };
      }
      const requestMatch = [...this.friendInvites.values()].find(
        (candidate) =>
          candidate.owner_session_id === ownerSessionId &&
          candidate.request_id === input.requestId,
      );
      if (requestMatch) {
        if (requestMatch.request_action !== action) {
          throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
        }
        this.friendInviteRequests.set(receiptKey, {
          ownerSessionId,
          requestId: input.requestId,
          action,
          inviteId: requestMatch.id,
          createdAt: requestMatch.created_at,
        });
        return { invite: { ...requestMatch }, deduplicated: true };
      }
      if (
        this.friendInvites.has(input.id) ||
        [...this.friendInvites.values()].some(
          (candidate) => candidate.token_hash === input.tokenHash,
        )
      ) {
        throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
      }
      const active = [...this.friendInvites.values()].find(
        (candidate) =>
          candidate.owner_session_id === ownerSessionId &&
          candidate.status === "active" &&
          candidate.expires_at > input.now,
      );
      if (active && !input.rotate) {
        this.friendInviteRequests.set(receiptKey, {
          ownerSessionId,
          requestId: input.requestId,
          action,
          inviteId: active.id,
          createdAt: input.now,
        });
        return { invite: { ...active }, deduplicated: true };
      }
      for (const candidate of this.friendInvites.values()) {
        if (
          candidate.owner_session_id === ownerSessionId &&
          candidate.status === "active"
        ) {
          candidate.status = "revoked";
          candidate.revoked_at = input.now;
        }
      }
      const invite: FriendInviteRow = {
        id: input.id,
        owner_session_id: ownerSessionId,
        token_hash: input.tokenHash,
        request_id: input.requestId,
        request_action: action,
        status: "active",
        created_at: input.now,
        expires_at: input.expiresAt,
        revoked_at: null,
      };
      this.friendInvites.set(invite.id, invite);
      this.friendInviteRequests.set(receiptKey, {
        ownerSessionId,
        requestId: input.requestId,
        action,
        inviteId: invite.id,
        createdAt: input.now,
      });
      return { invite: { ...invite }, deduplicated: false };
    });
  }

  async findFriendInviteByTokenHash(tokenHash: string) {
    if (!FRIEND_INVITE_TOKEN_HASH_PATTERN.test(tokenHash)) {
      throw new DatabaseValidationError("The Friend invite token digest is invalid.");
    }
    const invite = [...this.friendInvites.values()].find(
      (candidate) => candidate.token_hash === tokenHash,
    );
    return invite ? { ...invite } : undefined;
  }

  async acceptFriendInvite(input: Parameters<VexleDatabase["acceptFriendInvite"]>[0]) {
    return this.withFriendInviteMutation(async () => {
      if (
        !FRIEND_INVITE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
        !UUID_PATTERN.test(input.connectionId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now)
      ) {
        throw new DatabaseValidationError("The Friend invite acceptance request is invalid.");
      }
      const invite = [...this.friendInvites.values()].find(
        (candidate) => candidate.token_hash === input.tokenHash,
      );
      if (!invite || invite.status !== "active" || invite.expires_at <= input.now) {
        throw new DatabaseConflictError("FRIEND_INVITE_UNAVAILABLE");
      }
      const inviteeSessionId = await this.resolveSessionId(input.sessionId);
      const inviterSessionId = await this.resolveSessionId(invite.owner_session_id);
      if (inviteeSessionId === inviterSessionId) {
        throw new DatabaseConflictError("FRIEND_INVITE_SELF");
      }
      if (this.socialPairBlocked(inviteeSessionId, inviterSessionId)) {
        throw new DatabaseConflictError("FRIEND_INVITE_BLOCKED");
      }
      const requestMatch = [...this.friendConnections.values()].find(
        (candidate) => candidate.accept_request_id === input.requestId,
      );
      if (requestMatch) {
        const samePair =
          new Set([requestMatch.inviter_session_id, requestMatch.invitee_session_id]).size === 2 &&
          [requestMatch.inviter_session_id, requestMatch.invitee_session_id].includes(inviterSessionId) &&
          [requestMatch.inviter_session_id, requestMatch.invitee_session_id].includes(inviteeSessionId);
        if (!samePair || requestMatch.invite_id !== invite.id) {
          throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
        }
        return { connection: { ...requestMatch }, invite: { ...invite }, deduplicated: true };
      }
      const existing = [...this.friendConnections.values()].find((candidate) => {
        const pair = [candidate.inviter_session_id, candidate.invitee_session_id];
        return pair.includes(inviterSessionId) && pair.includes(inviteeSessionId);
      });
      if (existing) {
        return { connection: { ...existing }, invite: { ...invite }, deduplicated: true };
      }
      if (this.friendConnections.has(input.connectionId)) {
        throw new DatabaseConflictError("FRIEND_INVITE_REQUEST_CONFLICT");
      }
      const connection: FriendConnectionRow = {
        id: input.connectionId,
        invite_id: invite.id,
        inviter_session_id: inviterSessionId,
        invitee_session_id: inviteeSessionId,
        accept_request_id: input.requestId,
        accepted_at: input.now,
      };
      this.friendConnections.set(connection.id, connection);
      return { connection: { ...connection }, invite: { ...invite }, deduplicated: false };
    });
  }

  async listFriendConnections(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const rows: FriendConnectionSummaryRow[] = [];
    for (const connection of this.friendConnections.values()) {
      const inviterSessionId = await this.resolveSessionId(connection.inviter_session_id);
      const inviteeSessionId = await this.resolveSessionId(connection.invitee_session_id);
      if (ownerSessionId !== inviterSessionId && ownerSessionId !== inviteeSessionId) continue;
      const otherSessionId = ownerSessionId === inviterSessionId ? inviteeSessionId : inviterSessionId;
      const completedAt: number[] = [];
      for (const challenge of this.drawChallenges.values()) {
        if (
          challenge.status !== "completed" ||
          challenge.cancel_reason !== null ||
          challenge.completed_at === null
        ) continue;
        const opponent = [...this.drawChallengeEntries.values()].find(
          (entry) => entry.challenge_id === challenge.id && entry.role === "opponent",
        );
        if (!opponent) continue;
        const challengeCreator = await this.resolveSessionId(challenge.creator_session_id);
        const challengeOpponent = await this.resolveSessionId(opponent.session_id);
        const pair = [challengeCreator, challengeOpponent];
        if (pair.includes(ownerSessionId) && pair.includes(otherSessionId)) {
          completedAt.push(challenge.completed_at);
        }
      }
      const other = this.sessions.get(otherSessionId);
      rows.push({
        connection: { ...connection },
        role: ownerSessionId === inviterSessionId ? "inviter" : "invitee",
        other_session_id: otherSessionId,
        public_display_name:
          other?.displayName && (other.rankingVisible || other.recallRankingVisible)
            ? other.displayName
            : null,
        shared_challenges: completedAt.length,
        shared_days: new Set(
          completedAt.map((timestamp) => new Date(timestamp).toISOString().slice(0, 10)),
        ).size,
        shared_date_keys: [...new Set(
          completedAt.map((timestamp) => new Date(timestamp).toISOString().slice(0, 10)),
        )].sort(),
        last_shared_at: completedAt.length > 0 ? Math.max(...completedAt) : null,
      });
    }
    return rows.sort(
      (left, right) =>
        right.connection.accepted_at - left.connection.accepted_at ||
        left.connection.id.localeCompare(right.connection.id),
    );
  }

  async listSocialSafetySubjects(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const subjects = new Map<string, SocialSafetySubjectRow>();
    const add = (
      subjectSessionId: string,
      displayName: string | null | undefined,
      source?: SocialSafetySource,
    ) => {
      if (subjectSessionId === ownerSessionId) return;
      const current = subjects.get(subjectSessionId);
      if (current) {
        if (source && !current.sources.includes(source)) current.sources.push(source);
        if (current.display_name_snapshot === "Vexle player" && displayName) {
          current.display_name_snapshot = displayName;
        }
        return;
      }
      subjects.set(subjectSessionId, {
        subject_session_id: subjectSessionId,
        display_name_snapshot: displayName || "Vexle player",
        sources: source ? [source] : [],
      });
    };

    for (const connection of await this.listFriendConnections(ownerSessionId)) {
      add(
        await this.resolveSessionId(connection.other_session_id),
        connection.public_display_name,
        "friend",
      );
    }

    const viewerMemberships = [...this.privateLeagueMembers.values()].filter(
      (member) => member.session_id === ownerSessionId && member.status === "active",
    );
    for (const viewer of viewerMemberships) {
      const league = this.privateLeagues.get(viewer.league_id);
      if (!league || league.status !== "active") continue;
      for (const member of this.privateLeagueMembers.values()) {
        if (
          member.league_id !== league.id ||
          member.session_id === null ||
          member.id === viewer.id ||
          (member.status !== "active" &&
            !(viewer.role === "owner" && member.status === "pending"))
        ) continue;
        add(
          await this.resolveSessionId(member.session_id),
          member.display_name_snapshot,
          "league",
        );
      }
    }

    for (const block of this.socialBlocks.values()) {
      const blocker = await this.resolveSessionId(block.blocker_session_id);
      if (blocker !== ownerSessionId || block.status !== "active") continue;
      add(
        await this.resolveSessionId(block.subject_session_id),
        block.display_name_snapshot,
      );
    }
    return [...subjects.values()].sort(
      (left, right) =>
        left.display_name_snapshot.localeCompare(right.display_name_snapshot) ||
        left.subject_session_id.localeCompare(right.subject_session_id),
    );
  }

  async listSocialBlocks(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const rows: SocialBlockRow[] = [];
    for (const block of this.socialBlocks.values()) {
      const blocker = await this.resolveSessionId(block.blocker_session_id);
      const subject = await this.resolveSessionId(block.subject_session_id);
      if (blocker !== ownerSessionId && subject !== ownerSessionId) continue;
      rows.push({
        ...block,
        blocker_session_id: blocker,
        subject_session_id: subject,
      });
    }
    return rows.sort(
      (left, right) => right.updated_at - left.updated_at || left.id.localeCompare(right.id),
    );
  }

  async listSocialReports(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    return [...this.socialReports.values()]
      .filter((report) => report.reporter_session_id === ownerSessionId)
      .map((report) => ({ ...report }))
      .sort((left, right) => right.created_at - left.created_at || left.id.localeCompare(right.id));
  }

  async mutateSocialBlock(input: Parameters<VexleDatabase["mutateSocialBlock"]>[0]) {
    return this.withFriendInviteMutation(async () => {
      if (
        !UUID_PATTERN.test(input.id) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now) ||
        !["block", "unblock"].includes(input.action) ||
        [...input.displayName].length < 1 ||
        [...input.displayName].length > 100
      ) {
        throw new DatabaseValidationError("The Social Safety block request is invalid.");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("SOCIAL_SAFETY_ACCOUNT_REQUIRED");
      const actorSessionId = context.account.owner_session_id;
      const subjectSessionId = await this.resolveSessionId(input.subjectSessionId);
      if (actorSessionId === subjectSessionId) {
        throw new DatabaseConflictError("SOCIAL_SAFETY_SUBJECT_INVALID");
      }
      const payloadKey = `${input.action}:${subjectSessionId}`;
      const receiptKey = this.socialSafetyReceiptKey(actorSessionId, input.requestId);
      const receipt = this.socialSafetyReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.kind !== "block" || receipt.payloadKey !== payloadKey) {
          throw new DatabaseConflictError("SOCIAL_SAFETY_REQUEST_CONFLICT");
        }
        const record = this.socialBlocks.get(receipt.recordId);
        if (!record) throw new DatabaseConflictError("SOCIAL_SAFETY_REQUEST_CONFLICT");
        return { record: { ...record }, deduplicated: true };
      }
      let block = [...this.socialBlocks.values()].find((candidate) =>
        candidate.blocker_session_id === actorSessionId &&
        candidate.subject_session_id === subjectSessionId,
      );

      let deduplicated = false;
      if (input.action === "block") {
        if (block?.status === "active") {
          deduplicated = true;
        } else {
          const activeCount = [...this.socialBlocks.values()].filter(
            (candidate) =>
              candidate.blocker_session_id === actorSessionId &&
              candidate.status === "active",
          ).length;
          if (activeCount >= 100) throw new DatabaseConflictError("SOCIAL_BLOCK_LIMIT");
          if (block) {
            block.status = "active";
            block.display_name_snapshot = input.displayName;
            block.created_at = input.now;
            block.updated_at = input.now;
            block.revoked_at = null;
          } else {
            block = {
              id: input.id,
              blocker_session_id: actorSessionId,
              subject_session_id: subjectSessionId,
              display_name_snapshot: input.displayName,
              status: "active",
              created_at: input.now,
              updated_at: input.now,
              revoked_at: null,
            };
            this.socialBlocks.set(block.id, block);
          }
        }
      } else if (block?.status === "active") {
        block.status = "revoked";
        block.updated_at = input.now;
        block.revoked_at = input.now;
      } else {
        deduplicated = true;
        if (!block) {
          block = {
            id: input.id,
            blocker_session_id: actorSessionId,
            subject_session_id: subjectSessionId,
            display_name_snapshot: input.displayName,
            status: "revoked",
            created_at: input.now,
            updated_at: input.now,
            revoked_at: input.now,
          };
          this.socialBlocks.set(block.id, block);
        }
      }
      this.socialSafetyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        kind: "block",
        payloadKey,
        recordId: block.id,
      });
      return { record: { ...block }, deduplicated };
    });
  }

  async createSocialReport(input: Parameters<VexleDatabase["createSocialReport"]>[0]) {
    return this.withFriendInviteMutation(async () => {
      if (
        !UUID_PATTERN.test(input.id) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now) ||
        !["friend", "league", "profile"].includes(input.source) ||
        !["abusive-name", "impersonation", "harassment", "spam", "other"].includes(input.reason) ||
        (input.note !== null && [...input.note].length > 500)
      ) {
        throw new DatabaseValidationError("The Social Safety report request is invalid.");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("SOCIAL_SAFETY_ACCOUNT_REQUIRED");
      const actorSessionId = context.account.owner_session_id;
      const subjectSessionId = await this.resolveSessionId(input.subjectSessionId);
      if (actorSessionId === subjectSessionId) {
        throw new DatabaseConflictError("SOCIAL_SAFETY_SUBJECT_INVALID");
      }
      const payloadKey = createHash("sha256").update(JSON.stringify({
        subjectSessionId,
        source: input.source,
        reason: input.reason,
        note: input.note,
      })).digest("hex");
      const receiptKey = this.socialSafetyReceiptKey(actorSessionId, input.requestId);
      const receipt = this.socialSafetyReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.kind !== "report" || receipt.payloadKey !== payloadKey) {
          throw new DatabaseConflictError("SOCIAL_SAFETY_REQUEST_CONFLICT");
        }
        const record = this.socialReports.get(receipt.recordId);
        if (!record) throw new DatabaseConflictError("SOCIAL_SAFETY_REQUEST_CONFLICT");
        return { record: { ...record }, deduplicated: true };
      }
      const duplicate = [...this.socialReports.values()].find(
        (report) =>
          report.reporter_session_id === actorSessionId &&
          report.subject_session_id === subjectSessionId &&
          report.source === input.source &&
          report.reason === input.reason &&
          report.created_at > input.now - 24 * 60 * 60_000,
      );
      if (duplicate) {
        this.socialSafetyReceipts.set(receiptKey, {
          actorSessionId,
          requestId: input.requestId,
          kind: "report",
          payloadKey,
          recordId: duplicate.id,
        });
        return { record: { ...duplicate }, deduplicated: true };
      }
      const dayStart = Date.parse(`${new Date(input.now).toISOString().slice(0, 10)}T00:00:00.000Z`);
      const dailyCount = [...this.socialReports.values()].filter(
        (report) =>
          report.reporter_session_id === actorSessionId &&
          report.created_at >= dayStart &&
          report.created_at < dayStart + 86_400_000,
      ).length;
      if (dailyCount >= 20) throw new DatabaseConflictError("SOCIAL_REPORT_LIMIT");
      const report: SocialReportRow = {
        id: input.id,
        reporter_session_id: actorSessionId,
        subject_session_id: subjectSessionId,
        source: input.source,
        display_name_snapshot: input.displayName,
        reason: input.reason,
        note: input.note,
        status: "received",
        created_at: input.now,
      };
      this.socialReports.set(report.id, report);
      this.socialSafetyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        kind: "report",
        payloadKey,
        recordId: report.id,
      });
      return { record: { ...report }, deduplicated: false };
    });
  }

  async listPrivateLeagues(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    return [...this.privateLeagueMembers.values()]
      .filter((member) => member.session_id === ownerSessionId)
      .flatMap<PrivateLeagueSummaryRecord>((viewer) => {
        const league = this.privateLeagues.get(viewer.league_id);
        if (!league) return [];
        return [{
          league: { ...league },
          viewer: { ...viewer },
          ...this.privateLeagueCounts(league.id),
        }];
      })
      .sort(
        (left, right) =>
          Number(right.league.status === "active") - Number(left.league.status === "active") ||
          right.league.updated_at - left.league.updated_at ||
          left.league.id.localeCompare(right.league.id),
      );
  }

  async createPrivateLeague(
    input: Parameters<VexleDatabase["createPrivateLeague"]>[0],
  ) {
    return this.withPrivateLeagueMutation(async () => {
      if (
        !UUID_PATTERN.test(input.id) ||
        !UUID_PATTERN.test(input.ownerMemberId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(input.inviteTokenHash) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0 ||
        !["open", "approval"].includes(input.joinPolicy) ||
        input.name.length < 3 ||
        input.name.length > 80
      ) {
        throw new DatabaseValidationError("The Private League creation request is invalid.");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("LEAGUE_ACCOUNT_REQUIRED");
      const ownerSessionId = context.account.owner_session_id;
      const profile = this.sessions.get(ownerSessionId);
      if (
        !profile?.displayName ||
        (!profile.rankingVisible && !profile.recallRankingVisible) ||
        profile.displayName !== input.displayName
      ) {
        throw new DatabaseConflictError("LEAGUE_PUBLIC_NAME_REQUIRED");
      }
      const receiptKey = this.privateLeagueReceiptKey(ownerSessionId, input.requestId);
      const receipt = this.privateLeagueReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== "create") {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        const league = this.privateLeagues.get(receipt.leagueId);
        const member = receipt.memberId
          ? this.privateLeagueMembers.get(receipt.memberId)
          : undefined;
        if (!league || !member) throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        return { league: { ...league }, member: { ...member }, deduplicated: true };
      }
      if (
        this.privateLeagues.has(input.id) ||
        this.privateLeagueMembers.has(input.ownerMemberId) ||
        [...this.privateLeagues.values()].some(
          (league) => league.invite_token_hash === input.inviteTokenHash,
        )
      ) {
        throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
      }
      const league: PrivateLeagueRow = {
        id: input.id,
        owner_session_id: ownerSessionId,
        name: input.name,
        join_policy: input.joinPolicy,
        max_members: 25,
        status: "active",
        invite_token_hash: input.inviteTokenHash,
        invite_request_id: input.requestId,
        created_at: input.now,
        updated_at: input.now,
        closed_at: null,
      };
      const member: PrivateLeagueMemberRow = {
        id: input.ownerMemberId,
        league_id: input.id,
        session_id: ownerSessionId,
        role: "owner",
        status: "active",
        display_name_snapshot: input.displayName,
        requested_at: input.now,
        joined_at: input.now,
        decided_at: input.now,
        exited_at: null,
      };
      this.privateLeagues.set(league.id, league);
      this.privateLeagueMembers.set(member.id, member);
      this.privateLeagueReceipts.set(receiptKey, {
        actorSessionId: ownerSessionId,
        requestId: input.requestId,
        action: "create",
        leagueId: league.id,
        memberId: member.id,
        createdAt: input.now,
      });
      return { league: { ...league }, member: { ...member }, deduplicated: false };
    });
  }

  async findPrivateLeagueByTokenHash(tokenHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(tokenHash)) {
      throw new DatabaseValidationError("The Private League token digest is invalid.");
    }
    const league = [...this.privateLeagues.values()].find(
      (candidate) => candidate.invite_token_hash === tokenHash,
    );
    if (!league) return undefined;
    const owner = [...this.privateLeagueMembers.values()].find(
      (member) => member.league_id === league.id && member.role === "owner",
    );
    if (!owner) return undefined;
    return {
      league: { ...league },
      owner: { ...owner },
      ...this.privateLeagueCounts(league.id),
    };
  }

  async joinPrivateLeague(input: Parameters<VexleDatabase["joinPrivateLeague"]>[0]) {
    return this.withPrivateLeagueMutation(async () => {
      if (
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
        !UUID_PATTERN.test(input.memberId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Private League join request is invalid.");
      }
      const league = [...this.privateLeagues.values()].find(
        (candidate) => candidate.invite_token_hash === input.tokenHash,
      );
      if (!league || league.status !== "active") {
        throw new DatabaseConflictError("LEAGUE_INVITE_UNAVAILABLE");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("LEAGUE_ACCOUNT_REQUIRED");
      const ownerSessionId = context.account.owner_session_id;
      const profile = this.sessions.get(ownerSessionId);
      if (
        !profile?.displayName ||
        (!profile.rankingVisible && !profile.recallRankingVisible) ||
        profile.displayName !== input.displayName
      ) {
        throw new DatabaseConflictError("LEAGUE_PUBLIC_NAME_REQUIRED");
      }
      const receiptKey = this.privateLeagueReceiptKey(ownerSessionId, input.requestId);
      const receipt = this.privateLeagueReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== "join" || receipt.leagueId !== league.id) {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        const member = receipt.memberId
          ? this.privateLeagueMembers.get(receipt.memberId)
          : undefined;
        if (!member) throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        return { league: { ...league }, member: { ...member }, deduplicated: true };
      }
      const existing = [...this.privateLeagueMembers.values()].find(
        (member) =>
          member.league_id === league.id && member.session_id === ownerSessionId,
      );
      if (existing && (existing.status === "active" || existing.status === "pending")) {
        this.privateLeagueReceipts.set(receiptKey, {
          actorSessionId: ownerSessionId,
          requestId: input.requestId,
          action: "join",
          leagueId: league.id,
          memberId: existing.id,
          createdAt: input.now,
        });
        return { league: { ...league }, member: { ...existing }, deduplicated: true };
      }
      const counts = this.privateLeagueCounts(league.id);
      const nextStatus: PrivateLeagueMemberRow["status"] =
        league.join_policy === "open" ? "active" : "pending";
      if (nextStatus === "active" && counts.active_count >= league.max_members) {
        throw new DatabaseConflictError("LEAGUE_FULL");
      }
      if (nextStatus === "pending" && counts.pending_count >= 25) {
        throw new DatabaseConflictError("LEAGUE_PENDING_FULL");
      }
      if (!existing && this.privateLeagueMembers.has(input.memberId)) {
        throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
      }
      const member: PrivateLeagueMemberRow = existing ?? {
        id: input.memberId,
        league_id: league.id,
        session_id: ownerSessionId,
        role: "member",
        status: nextStatus,
        display_name_snapshot: input.displayName,
        requested_at: input.now,
        joined_at: nextStatus === "active" ? input.now : null,
        decided_at: nextStatus === "active" ? input.now : null,
        exited_at: null,
      };
      member.session_id = ownerSessionId;
      member.role = "member";
      member.status = nextStatus;
      member.display_name_snapshot = input.displayName;
      member.requested_at = input.now;
      member.joined_at = nextStatus === "active" ? input.now : null;
      member.decided_at = nextStatus === "active" ? input.now : null;
      member.exited_at = null;
      this.privateLeagueMembers.set(member.id, member);
      league.updated_at = input.now;
      this.privateLeagueReceipts.set(receiptKey, {
        actorSessionId: ownerSessionId,
        requestId: input.requestId,
        action: "join",
        leagueId: league.id,
        memberId: member.id,
        createdAt: input.now,
      });
      return { league: { ...league }, member: { ...member }, deduplicated: false };
    });
  }

  async getPrivateLeagueDetail(
    sessionId: string,
    leagueId: string,
    startsOn: string,
    endsOn: string,
  ) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const league = this.privateLeagues.get(leagueId);
    if (!league) return undefined;
    const viewer = [...this.privateLeagueMembers.values()].find(
      (member) => member.league_id === leagueId && member.session_id === ownerSessionId,
    );
    if (!viewer || viewer.status === "rejected") return undefined;
    const members = [...this.privateLeagueMembers.values()]
      .filter((member) => member.league_id === leagueId)
      .sort(
        (left, right) =>
          Number(right.role === "owner") - Number(left.role === "owner") ||
          left.requested_at - right.requested_at ||
          left.id.localeCompare(right.id),
      );
    const dailyResults: PrivateLeagueDailyResultRow[] = [];
    for (const member of members) {
      if (member.status !== "active" || !member.session_id) continue;
      for (const row of this.results) {
        if (
          row.session_id !== member.session_id ||
          row.mode !== "daily" ||
          row.date_key === null ||
          row.date_key < startsOn ||
          row.date_key > endsOn
        ) continue;
        dailyResults.push({
          member_id: member.id,
          session_id: member.session_id,
          date_key: row.date_key,
          score: row.score,
          algorithm_version: row.algorithm_version,
          flag_model_version: row.flag_model_version ?? null,
          canonical_asset_hash: row.canonical_asset_hash ?? null,
          created_at: row.created_at,
        });
      }
    }
    return {
      league: { ...league },
      viewer: { ...viewer },
      ...this.privateLeagueCounts(leagueId),
      members: members.map((member) => ({ ...member })),
      daily_results: dailyResults,
      daily_snapshots: [...this.privateLeagueDailySnapshots.values()]
        .filter(
          (snapshot) =>
            snapshot.league_id === leagueId &&
            snapshot.date_key >= startsOn &&
            snapshot.date_key <= endsOn,
        )
        .map((snapshot) => ({ ...snapshot })),
    };
  }

  async mutatePrivateLeague(
    input: Parameters<VexleDatabase["mutatePrivateLeague"]>[0],
  ) {
    return this.withPrivateLeagueMutation(async () => {
      if (
        !UUID_PATTERN.test(input.leagueId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !["set-policy", "close", "leave"].includes(input.action) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Private League mutation is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.privateLeagueReceiptKey(actorSessionId, input.requestId);
      const receipt = this.privateLeagueReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== input.action || receipt.leagueId !== input.leagueId) {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        const receiptLeague = this.privateLeagues.get(receipt.leagueId);
        const receiptMember = receipt.memberId
          ? this.privateLeagueMembers.get(receipt.memberId)
          : undefined;
        if (!receiptLeague) throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        return {
          league: { ...receiptLeague },
          member: receiptMember ? { ...receiptMember } : null,
          deduplicated: true,
        };
      }
      const league = this.privateLeagues.get(input.leagueId);
      if (!league) throw new DatabaseConflictError("LEAGUE_NOT_FOUND");
      const actor = [...this.privateLeagueMembers.values()].find(
        (member) =>
          member.league_id === league.id && member.session_id === actorSessionId,
      );
      if (!actor) throw new DatabaseConflictError("LEAGUE_FORBIDDEN");

      if (input.action === "leave") {
        if (league.status !== "active" || actor.status !== "active") {
          throw new DatabaseConflictError("LEAGUE_MEMBER_NOT_ACTIVE");
        }
        if (actor.role === "owner") {
          throw new DatabaseConflictError("LEAGUE_OWNER_MUST_CLOSE");
        }
        this.capturePrivateLeagueMemberSnapshot(actor, input.now);
        actor.status = "left";
        actor.exited_at = input.now;
        actor.decided_at = input.now;
        league.updated_at = input.now;
      } else {
        if (
          actor.role !== "owner" ||
          actor.status !== "active" ||
          league.owner_session_id !== actorSessionId
        ) {
          throw new DatabaseConflictError("LEAGUE_OWNER_REQUIRED");
        }
        if (league.status !== "active") {
          throw new DatabaseConflictError("LEAGUE_CLOSED");
        }
        if (input.action === "set-policy") {
          if (!input.joinPolicy || !["open", "approval"].includes(input.joinPolicy)) {
            throw new DatabaseValidationError("The Private League policy is invalid.");
          }
          league.join_policy = input.joinPolicy;
          league.updated_at = input.now;
        } else {
          for (const member of this.privateLeagueMembers.values()) {
            if (member.league_id !== league.id || member.status !== "active") continue;
            this.capturePrivateLeagueMemberSnapshot(member, input.now);
            member.status = "left";
            member.exited_at = input.now;
            member.decided_at = input.now;
          }
          league.status = "closed";
          league.closed_at = input.now;
          league.updated_at = input.now;
        }
      }

      this.privateLeagueReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: input.action,
        leagueId: league.id,
        memberId: actor.id,
        createdAt: input.now,
      });
      return { league: { ...league }, member: { ...actor }, deduplicated: false };
    });
  }

  async mutatePrivateLeagueMember(
    input: Parameters<VexleDatabase["mutatePrivateLeagueMember"]>[0],
  ) {
    return this.withPrivateLeagueMutation(async () => {
      if (
        !UUID_PATTERN.test(input.leagueId) ||
        !UUID_PATTERN.test(input.memberId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !["approve", "reject", "remove"].includes(input.action) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Private League member mutation is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.privateLeagueReceiptKey(actorSessionId, input.requestId);
      const receipt = this.privateLeagueReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== input.action ||
          receipt.leagueId !== input.leagueId ||
          receipt.memberId !== input.memberId
        ) {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        const receiptLeague = this.privateLeagues.get(receipt.leagueId);
        const receiptMember = this.privateLeagueMembers.get(input.memberId);
        if (!receiptLeague || !receiptMember) {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        return {
          league: { ...receiptLeague },
          member: { ...receiptMember },
          deduplicated: true,
        };
      }
      const league = this.privateLeagues.get(input.leagueId);
      const member = this.privateLeagueMembers.get(input.memberId);
      if (!league || !member || member.league_id !== league.id) {
        throw new DatabaseConflictError("LEAGUE_MEMBER_NOT_FOUND");
      }
      const owner = [...this.privateLeagueMembers.values()].find(
        (candidate) =>
          candidate.league_id === league.id &&
          candidate.session_id === actorSessionId &&
          candidate.role === "owner" &&
          candidate.status === "active",
      );
      if (
        !owner ||
        league.owner_session_id !== actorSessionId ||
        league.status !== "active"
      ) {
        throw new DatabaseConflictError("LEAGUE_OWNER_REQUIRED");
      }
      if (member.role === "owner") throw new DatabaseConflictError("LEAGUE_OWNER_PROTECTED");
      if (input.action === "approve") {
        if (member.status !== "pending") {
          throw new DatabaseConflictError("LEAGUE_MEMBER_NOT_PENDING");
        }
        if (this.privateLeagueCounts(league.id).active_count >= league.max_members) {
          throw new DatabaseConflictError("LEAGUE_FULL");
        }
        member.status = "active";
        member.joined_at = input.now;
        member.decided_at = input.now;
        member.exited_at = null;
      } else if (input.action === "reject") {
        if (member.status !== "pending") {
          throw new DatabaseConflictError("LEAGUE_MEMBER_NOT_PENDING");
        }
        member.status = "rejected";
        member.decided_at = input.now;
        member.exited_at = input.now;
      } else {
        if (member.status !== "active") {
          throw new DatabaseConflictError("LEAGUE_MEMBER_NOT_ACTIVE");
        }
        this.capturePrivateLeagueMemberSnapshot(member, input.now);
        member.status = "removed";
        member.decided_at = input.now;
        member.exited_at = input.now;
      }
      league.updated_at = input.now;
      this.privateLeagueReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: input.action,
        leagueId: league.id,
        memberId: member.id,
        createdAt: input.now,
      });
      return { league: { ...league }, member: { ...member }, deduplicated: false };
    });
  }

  async rotatePrivateLeagueInvite(
    input: Parameters<VexleDatabase["rotatePrivateLeagueInvite"]>[0],
  ) {
    return this.withPrivateLeagueMutation(async () => {
      if (
        !UUID_PATTERN.test(input.leagueId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(input.inviteTokenHash) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Private League rotation is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.privateLeagueReceiptKey(actorSessionId, input.requestId);
      const receipt = this.privateLeagueReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== "rotate-code" || receipt.leagueId !== input.leagueId) {
          throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        }
        const receiptLeague = this.privateLeagues.get(receipt.leagueId);
        if (!receiptLeague) throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
        return { league: { ...receiptLeague }, member: null, deduplicated: true };
      }
      const league = this.privateLeagues.get(input.leagueId);
      if (
        !league ||
        league.status !== "active" ||
        league.owner_session_id !== actorSessionId
      ) {
        throw new DatabaseConflictError("LEAGUE_OWNER_REQUIRED");
      }
      if (
        [...this.privateLeagues.values()].some(
          (candidate) =>
            candidate.id !== league.id &&
            candidate.invite_token_hash === input.inviteTokenHash,
        )
      ) {
        throw new DatabaseConflictError("LEAGUE_REQUEST_CONFLICT");
      }
      league.invite_token_hash = input.inviteTokenHash;
      league.invite_request_id = input.requestId;
      league.updated_at = input.now;
      this.privateLeagueReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: "rotate-code",
        leagueId: league.id,
        memberId: null,
        createdAt: input.now,
      });
      return { league: { ...league }, member: null, deduplicated: false };
    });
  }

  async listPrivateActivitySources(sessionId: string, since: number, limit: number) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    if (!Number.isSafeInteger(since) || since < 0 || !Number.isInteger(limit) || limit < 1) {
      throw new DatabaseValidationError("The private activity window is invalid.");
    }
    const rows: PrivateActivitySourceRow[] = [];
    const push = (row: PrivateActivitySourceRow) => {
      if (row.occurred_at >= since) rows.push(row);
    };
    const blocked = (otherSessionId: string) =>
      [...this.socialBlocks.values()].some(
        (row) =>
          row.status === "active" &&
          ((row.blocker_session_id === ownerSessionId &&
            row.subject_session_id === otherSessionId) ||
            (row.blocker_session_id === otherSessionId &&
              row.subject_session_id === ownerSessionId)),
      );

    for (const connection of this.friendConnections.values()) {
      if (connection.inviter_session_id !== ownerSessionId) continue;
      const otherSessionId = await this.resolveSessionId(connection.invitee_session_id);
      if (blocked(otherSessionId)) continue;
      const profile = this.sessions.get(otherSessionId);
      const displayName =
        profile?.displayName && (profile.rankingVisible || profile.recallRankingVisible)
          ? profile.displayName
          : null;
      push({
        source_key: `friend:${connection.id}:accepted`,
        kind: "friend-accepted",
        actor_display_name: displayName,
        context_label: null,
        occurred_at: connection.accepted_at,
        challenge_id: null,
        challenge_request_id: null,
        challenge_token_hash: null,
      });
    }

    for (const challenge of this.drawChallenges.values()) {
      const entries = [...this.drawChallengeEntries.values()].filter(
        (entry) => entry.challenge_id === challenge.id,
      );
      const viewerEntry = entries.find(
        (entry) => entry.session_id === ownerSessionId,
      );
      if (
        challenge.challenge_kind === "rematch" &&
        challenge.intended_opponent_session_id === ownerSessionId
      ) {
        push({
          source_key: `challenge:${challenge.id}:rematch-ready`,
          kind: "rematch-ready",
          actor_display_name: null,
          context_label: challenge.flag_code,
          occurred_at: challenge.created_at,
          challenge_id: challenge.id,
          challenge_request_id: challenge.request_id,
          challenge_token_hash: challenge.token_hash,
        });
      }
      if (
        challenge.creator_session_id === ownerSessionId &&
        challenge.accepted_at !== null &&
        challenge.status !== "cancelled"
      ) {
        push({
          source_key: `challenge:${challenge.id}:accepted`,
          kind: "challenge-accepted",
          actor_display_name: null,
          context_label: challenge.flag_code,
          occurred_at: challenge.accepted_at,
          challenge_id: challenge.id,
          challenge_request_id: challenge.request_id,
          challenge_token_hash: challenge.token_hash,
        });
      }
      if (
        viewerEntry &&
        challenge.status === "completed" &&
        challenge.completed_at !== null
      ) {
        push({
          source_key: `challenge:${challenge.id}:completed`,
          kind: "challenge-completed",
          actor_display_name: null,
          context_label: challenge.flag_code,
          occurred_at: challenge.completed_at,
          challenge_id: challenge.id,
          challenge_request_id: challenge.request_id,
          challenge_token_hash: challenge.token_hash,
        });
      }
    }

    for (const league of this.privateLeagues.values()) {
      const members = [...this.privateLeagueMembers.values()].filter(
        (member) => member.league_id === league.id,
      );
      const viewer = members.find((member) => member.session_id === ownerSessionId);
      if (!viewer) continue;
      if (viewer.role === "owner") {
        for (const member of members) {
          if (member.role === "owner") continue;
          if (member.status === "pending") {
            push({
              source_key: `league:${league.id}:${member.id}:join-requested`,
              kind: "league-join-requested",
              actor_display_name: member.display_name_snapshot,
              context_label: league.name,
              occurred_at: member.requested_at,
              challenge_id: null,
              challenge_request_id: null,
              challenge_token_hash: null,
            });
          } else if (member.status === "active" && member.joined_at !== null) {
            push({
              source_key: `league:${league.id}:${member.id}:joined`,
              kind: "league-member-joined",
              actor_display_name: member.display_name_snapshot,
              context_label: league.name,
              occurred_at: member.joined_at,
              challenge_id: null,
              challenge_request_id: null,
              challenge_token_hash: null,
            });
          } else if (
            league.status === "active" &&
            member.status === "left" &&
            member.exited_at !== null
          ) {
            push({
              source_key: `league:${league.id}:${member.id}:left`,
              kind: "league-member-left",
              actor_display_name: member.display_name_snapshot,
              context_label: league.name,
              occurred_at: member.exited_at,
              challenge_id: null,
              challenge_request_id: null,
              challenge_token_hash: null,
            });
          }
        }
      } else {
        if (
          viewer.status === "active" &&
          viewer.decided_at !== null &&
          viewer.joined_at === viewer.decided_at
        ) {
          push({
            source_key: `league:${league.id}:${viewer.id}:approved`,
            kind: "league-request-approved",
            actor_display_name: null,
            context_label: league.name,
            occurred_at: viewer.decided_at,
            challenge_id: null,
            challenge_request_id: null,
            challenge_token_hash: null,
          });
        }
        if (viewer.status === "rejected" && viewer.decided_at !== null) {
          push({
            source_key: `league:${league.id}:${viewer.id}:rejected`,
            kind: "league-request-rejected",
            actor_display_name: null,
            context_label: league.name,
            occurred_at: viewer.decided_at,
            challenge_id: null,
            challenge_request_id: null,
            challenge_token_hash: null,
          });
        }
        if (viewer.status === "removed" && viewer.decided_at !== null) {
          push({
            source_key: `league:${league.id}:${viewer.id}:removed`,
            kind: "league-member-removed",
            actor_display_name: null,
            context_label: league.name,
            occurred_at: viewer.decided_at,
            challenge_id: null,
            challenge_request_id: null,
            challenge_token_hash: null,
          });
        }
        if (league.status === "closed" && league.closed_at !== null) {
          push({
            source_key: `league:${league.id}:closed`,
            kind: "league-closed",
            actor_display_name: null,
            context_label: league.name,
            occurred_at: league.closed_at,
            challenge_id: null,
            challenge_request_id: null,
            challenge_token_hash: null,
          });
        }
      }
    }

    return rows
      .sort(
        (left, right) =>
          right.occurred_at - left.occurred_at || left.source_key.localeCompare(right.source_key),
      )
      .slice(0, limit)
      .map((row) => ({ ...row }));
  }

  async listPrivateActivityReads(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    return [...this.privateActivityReads.values()]
      .filter((row) => row.owner_session_id === ownerSessionId)
      .map(({ event_fingerprint, read_at }) => ({ event_fingerprint, read_at }));
  }

  async markPrivateActivityRead(
    input: Parameters<VexleDatabase["markPrivateActivityRead"]>[0],
  ) {
    const ownerSessionId = await this.resolveSessionId(input.sessionId);
    if (
      !UUID_PATTERN.test(input.requestId) ||
      !/^sha256:[0-9a-f]{64}$/.test(input.requestDigest) ||
      !Number.isSafeInteger(input.now) ||
      input.now < 0 ||
      input.eventFingerprints.length > 100 ||
      input.eventFingerprints.some((value) => !/^sha256:[0-9a-f]{64}$/.test(value))
    ) {
      throw new DatabaseValidationError("The private activity read request is invalid.");
    }
    const receiptKey = `${ownerSessionId}:${input.requestId}`;
    const existing = this.privateActivityMutationReceipts.get(receiptKey);
    if (existing) {
      if (existing.requestDigest !== input.requestDigest) {
        throw new DatabaseConflictError("PRIVATE_ACTIVITY_REQUEST_CONFLICT");
      }
      return {
        read_at: existing.readAt,
        marked_read: existing.markedRead,
        deduplicated: true,
      };
    }
    let markedRead = 0;
    for (const eventFingerprint of [...new Set(input.eventFingerprints)]) {
      const key = `${ownerSessionId}:${eventFingerprint}`;
      if (!this.privateActivityReads.has(key)) {
        this.privateActivityReads.set(key, {
          owner_session_id: ownerSessionId,
          event_fingerprint: eventFingerprint,
          read_at: input.now,
        });
        markedRead += 1;
      }
    }
    this.privateActivityMutationReceipts.set(receiptKey, {
      ownerSessionId,
      requestId: input.requestId,
      requestDigest: input.requestDigest,
      readAt: input.now,
      markedRead,
    });
    return { read_at: input.now, marked_read: markedRead, deduplicated: false };
  }

  async createPartyLobby(
    input: Parameters<VexleDatabase["createPartyLobby"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      const { lobby, host } = input;
      if (
        !UUID_PATTERN.test(lobby.id) ||
        !UUID_PATTERN.test(host.id) ||
        !UUID_PATTERN.test(input.requestId) ||
        lobby.create_request_id !== input.requestId ||
        lobby.host_player_id !== host.id ||
        host.lobby_id !== lobby.id ||
        !host.session_id ||
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(lobby.invite_token_hash) ||
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(lobby.room_code_hash) ||
        !(
          (lobby.rules_version === "party-draw-v1" &&
            lobby.mode === "draw" &&
            lobby.recall_difficulty === null &&
            lobby.max_players === PARTY_MAX_PLAYERS &&
            lobby.max_rounds === PARTY_MAX_ROUNDS) ||
          (lobby.rules_version === "party-recall-v1" &&
            lobby.mode === "recall" &&
            ["easy", "medium", "hard"].includes(lobby.recall_difficulty ?? "") &&
            lobby.max_players === PARTY_MAX_PLAYERS &&
            lobby.max_rounds === PARTY_MAX_ROUNDS) ||
          (lobby.rules_version === "party-spy-v1" &&
            lobby.mode === "spy" &&
            lobby.recall_difficulty === null &&
            lobby.max_players === PARTY_SPY_PLAYER_COUNT &&
            lobby.max_rounds === PARTY_SPY_MAX_ROUNDS)
        ) ||
        lobby.status !== "lobby" ||
        lobby.current_round !== 0 ||
        host.role !== "host" ||
        host.status !== "active" ||
        host.health !== 100 ||
        host.points !== 0 ||
        host.spy_escapes !== 0 ||
        host.correct_spy_votes !== 0 ||
        host.join_order !== 0
      ) {
        throw new DatabaseValidationError("The Party lobby is invalid.");
      }
      try {
        partyPoolSnapshotFromLobby(lobby);
      } catch {
        throw new DatabaseValidationError("The Party flag pool is invalid.");
      }
      const ownerSessionId = await this.resolveSessionId(host.session_id);
      if (
        lobby.pool_type === "growth-pack" &&
        ![...this.accessGrants.values()].some(
          (grant) =>
            grant.session_id === ownerSessionId &&
            grant.entitlement_type === "growth_pack" &&
            grant.entitlement_key === lobby.pool_key &&
            grant.source_type !== "bounty" &&
            grant.ends_at === null &&
            grant.revoked_at === null,
        )
      ) {
        throw new DatabaseConflictError("PARTY_POOL_UNAVAILABLE");
      }
      const receiptKey = this.partyReceiptKey(ownerSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: "create",
        lobbyId: lobby.id,
        displayNameKey: host.display_name_key,
        mode: lobby.mode,
        recallDifficulty: lobby.recall_difficulty,
        poolDigest: lobby.pool_digest,
      });
      const receipt = this.partyReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== "create" ||
          receipt.lobbyId !== lobby.id ||
          receipt.requestDigest !== requestDigest
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const existingLobby = this.partyLobbies.get(receipt.lobbyId);
        const existingHost = receipt.playerId
          ? this.partyPlayers.get(receipt.playerId)
          : undefined;
        if (!existingLobby || !existingHost) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(existingLobby, existingHost), deduplicated: true };
      }
      if (
        this.partyLobbies.has(lobby.id) ||
        [...this.partyLobbies.values()].some(
          (candidate) =>
            candidate.invite_token_hash === lobby.invite_token_hash ||
            candidate.room_code_hash === lobby.room_code_hash,
        ) ||
        this.partyPlayers.has(host.id)
      ) {
        throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
      }
      const storedLobby = {
        ...lobby,
        pool_flag_codes: [...lobby.pool_flag_codes],
        server_sequence: 0,
      };
      const storedHost = { ...host, session_id: ownerSessionId };
      this.partyLobbies.set(storedLobby.id, storedLobby);
      this.partyPlayers.set(storedHost.id, storedHost);
      this.emitPartyEvent(
        storedLobby,
        "lobby.state",
        { status: "lobby", playerCount: 1 },
        storedLobby.created_at,
      );
      this.partyReceipts.set(receiptKey, {
        actorSessionId: ownerSessionId,
        requestId: input.requestId,
        action: "create",
        requestDigest,
        lobbyId: storedLobby.id,
        playerId: storedHost.id,
        roundId: null,
        createdAt: storedLobby.created_at,
      });
      return { ...this.partyState(storedLobby, storedHost), deduplicated: false };
    });
  }

  async findPartyLobbyByInviteHash(inviteTokenHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(inviteTokenHash)) {
      throw new DatabaseValidationError("The Party invite digest is invalid.");
    }
    const lobby = [...this.partyLobbies.values()].find(
      (candidate) => candidate.invite_token_hash === inviteTokenHash,
    );
    if (!lobby) return undefined;
    const host = this.partyPlayers.get(lobby.host_player_id);
    if (!host) return undefined;
    return {
      lobby: { ...lobby },
      host: { ...host },
      active_count: this.partyPlayersForLobby(lobby.id).filter(
        (player) => player.status === "active",
      ).length,
    };
  }

  async findPartyLobbyByCodeHash(roomCodeHash: string) {
    if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(roomCodeHash)) {
      throw new DatabaseValidationError("The Party room-code digest is invalid.");
    }
    const lobby = [...this.partyLobbies.values()].find(
      (candidate) => candidate.room_code_hash === roomCodeHash,
    );
    if (!lobby) return undefined;
    const host = this.partyPlayers.get(lobby.host_player_id);
    if (!host) return undefined;
    return {
      lobby: { ...lobby },
      host: { ...host },
      active_count: this.partyPlayersForLobby(lobby.id).filter(
        (player) => player.status === "active",
      ).length,
    };
  }

  async joinPartyLobby(
    input: Parameters<VexleDatabase["joinPartyLobby"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !["invite", "code"].includes(input.lookup.kind) ||
        !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(input.lookup.hash) ||
        !UUID_PATTERN.test(input.player.id) ||
        !UUID_PATTERN.test(input.requestId) ||
        !input.player.session_id ||
        !Number.isSafeInteger(input.now) ||
        !Number.isSafeInteger(input.rateWindowStartsAt) ||
        !Number.isSafeInteger(input.maxAttempts) ||
        input.maxAttempts < 1
      ) {
        throw new DatabaseValidationError("The Party join request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.player.session_id);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: "join",
        lookup: input.lookup,
        displayNameKey: input.player.display_name_key,
      });
      const priorReceipt = this.partyReceipts.get(receiptKey);
      if (priorReceipt) {
        if (priorReceipt.action !== "join" || priorReceipt.requestDigest !== requestDigest) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const receiptLobby = this.partyLobbies.get(priorReceipt.lobbyId);
        const receiptPlayer = priorReceipt.playerId
          ? this.partyPlayers.get(priorReceipt.playerId)
          : undefined;
        if (!receiptLobby || !receiptPlayer) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(receiptLobby, receiptPlayer), deduplicated: true };
      }
      if (input.lookup.kind === "code") {
        const recent = (this.partyJoinAttempts.get(actorSessionId) ?? []).filter(
          (attemptedAt) => attemptedAt >= input.rateWindowStartsAt,
        );
        if (recent.length >= input.maxAttempts) {
          throw new DatabaseConflictError("PARTY_UNAVAILABLE");
        }
        recent.push(input.now);
        this.partyJoinAttempts.set(actorSessionId, recent);
      }
      const lobby = [...this.partyLobbies.values()].find((candidate) =>
        input.lookup.kind === "invite"
          ? candidate.invite_token_hash === input.lookup.hash
          : candidate.room_code_hash === input.lookup.hash,
      );
      if (!lobby) throw new DatabaseConflictError("PARTY_UNAVAILABLE");
      this.materializePartyState(lobby, input.now);
      if (lobby.status !== "lobby" || lobby.expires_at <= input.now) {
        throw new DatabaseConflictError("PARTY_UNAVAILABLE");
      }
      const existingPlayer = this.partyPlayerForSession(lobby.id, actorSessionId);
      if (existingPlayer && existingPlayer.status === "active") {
        this.partyReceipts.set(receiptKey, {
          actorSessionId,
          requestId: input.requestId,
          action: "join",
          requestDigest,
          lobbyId: lobby.id,
          playerId: existingPlayer.id,
          roundId: null,
          createdAt: input.now,
        });
        return { ...this.partyState(lobby, existingPlayer), deduplicated: true };
      }
      const activePlayers = this.partyPlayersForLobby(lobby.id).filter(
        (player) => player.status === "active",
      );
      if (
        activePlayers.length >= lobby.max_players ||
        activePlayers.some(
          (player) => player.display_name_key === input.player.display_name_key,
        )
      ) {
        throw new DatabaseConflictError("PARTY_UNAVAILABLE");
      }
      if (this.partyPlayers.has(input.player.id)) {
        throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
      }
      const player: PartyPlayerRow = {
        ...input.player,
        lobby_id: lobby.id,
        session_id: actorSessionId,
        role: "player",
        status: "active",
        ready: false,
        health: 100,
        points: 0,
        spy_escapes: 0,
        correct_spy_votes: 0,
        join_order:
          Array.from({ length: PARTY_MAX_PLAYERS }, (_, index) => index).find(
            (index) =>
              !this.partyPlayersForLobby(lobby.id).some(
                (candidate) =>
                  candidate.join_order === index &&
                  (candidate.status === "active" || candidate.status === "eliminated"),
              ),
          ) ?? PARTY_MAX_PLAYERS,
        last_round_score: null,
        left_at: null,
        eliminated_at: null,
      };
      this.partyPlayers.set(player.id, player);
      this.emitPartyEvent(
        lobby,
        "lobby.player.joined",
        { playerId: player.id, playerCount: activePlayers.length + 1 },
        input.now,
      );
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: "join",
        requestDigest,
        lobbyId: lobby.id,
        playerId: player.id,
        roundId: null,
        createdAt: input.now,
      });
      return { ...this.partyState(lobby, player), deduplicated: false };
    });
  }

  async getPartyLobbyState(sessionId: string, lobbyId: string, now: number) {
    return this.withPartyMutation(async () => {
      if (!UUID_PATTERN.test(lobbyId) || !Number.isSafeInteger(now) || now < 0) {
        throw new DatabaseValidationError("The Party state request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(sessionId);
      const lobby = this.partyLobbies.get(lobbyId);
      if (!lobby) return undefined;
      this.materializePartyState(lobby, now);
      const viewer = this.partyPlayerForSession(lobby.id, actorSessionId);
      return viewer ? this.partyState(lobby, viewer) : undefined;
    });
  }

  async mutatePartyLobby(
    input: Parameters<VexleDatabase["mutatePartyLobby"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !["configure", "ready", "start", "advance", "heartbeat", "leave", "close"].includes(
          input.action,
        ) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Party mutation is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: input.action,
        lobbyId: input.lobbyId,
        ready: input.ready ?? null,
        mode: input.mode ?? null,
        recallDifficulty: input.recallDifficulty ?? null,
        poolDigest: input.pool?.digest ?? null,
      });
      const receipt = this.partyReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== input.action ||
          receipt.lobbyId !== input.lobbyId ||
          receipt.requestDigest !== requestDigest
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const receiptLobby = this.partyLobbies.get(receipt.lobbyId);
        const receiptPlayer = receipt.playerId
          ? this.partyPlayers.get(receipt.playerId)
          : undefined;
        if (!receiptLobby || !receiptPlayer) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(receiptLobby, receiptPlayer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      this.materializePartyState(lobby, input.now);
      const actor = this.partyPlayerForSession(lobby.id, actorSessionId);
      if (!actor) throw new DatabaseConflictError("PARTY_FORBIDDEN");
      if (lobby.status === "closed") throw new DatabaseConflictError("PARTY_CLOSED");

      if (input.action === "heartbeat") {
        const previous = partyConnectionState(actor.last_seen_at, input.now);
        actor.last_seen_at = input.now;
        if (previous === "reconnecting") {
          this.emitPartyEvent(
            lobby,
            "player.reconnected",
            { playerId: actor.id },
            input.now,
          );
        }
      } else if (input.action === "configure") {
        if (actor.id !== lobby.host_player_id || actor.role !== "host") {
          throw new DatabaseConflictError("PARTY_HOST_REQUIRED");
        }
        if (lobby.status !== "lobby") {
          throw new DatabaseConflictError("PARTY_NOT_WAITING");
        }
        const mode = input.mode;
        const difficulty = input.recallDifficulty ?? null;
        const pool = input.pool ?? partyPoolSnapshotFromLobby(lobby);
        try {
          validatePartyPoolSnapshot(pool);
        } catch {
          throw new DatabaseValidationError("The Party flag pool is invalid.");
        }
        if (
          pool.type === "growth-pack" &&
          ![...this.accessGrants.values()].some(
            (grant) =>
              grant.session_id === actorSessionId &&
              grant.entitlement_type === "growth_pack" &&
              grant.entitlement_key === pool.packKey &&
              grant.source_type !== "bounty" &&
              grant.ends_at === null &&
              grant.revoked_at === null,
          )
        ) {
          throw new DatabaseConflictError("PARTY_POOL_UNAVAILABLE");
        }
        if (
          (mode !== "draw" && mode !== "recall" && mode !== "spy") ||
          (mode !== "recall" && difficulty !== null) ||
          (mode === "recall" && !["easy", "medium", "hard"].includes(difficulty ?? ""))
        ) {
          throw new DatabaseValidationError("The Party configuration is invalid.");
        }
        if (
          mode === "spy" &&
          this.partyPlayersForLobby(lobby.id).filter((player) => player.status === "active").length >
            PARTY_SPY_PLAYER_COUNT
        ) {
          throw new DatabaseConflictError("PARTY_SPY_CAPACITY");
        }
        const changed =
          lobby.mode !== mode ||
          lobby.recall_difficulty !== difficulty ||
          lobby.pool_digest !== pool.digest;
        if (changed) {
          lobby.mode = mode;
          lobby.rules_version =
            mode === "recall"
              ? "party-recall-v1"
              : mode === "spy"
                ? "party-spy-v1"
                : "party-draw-v1";
          lobby.recall_difficulty = difficulty;
          lobby.max_players = mode === "spy" ? PARTY_SPY_PLAYER_COUNT : PARTY_MAX_PLAYERS;
          lobby.max_rounds = mode === "spy" ? PARTY_SPY_MAX_ROUNDS : PARTY_MAX_ROUNDS;
          applyPartyPoolSnapshot(lobby, pool);
          for (const player of this.partyPlayersForLobby(lobby.id)) {
            if (player.status === "active") player.ready = false;
          }
          this.emitPartyEvent(
            lobby,
            "lobby.configured",
            {
              mode,
              recallDifficulty: difficulty,
              poolId: pool.id,
              poolTitle: pool.title,
            },
            input.now,
          );
        }
        actor.last_seen_at = input.now;
      } else if (input.action === "ready") {
        if (lobby.status !== "lobby" || actor.status !== "active") {
          throw new DatabaseConflictError("PARTY_NOT_WAITING");
        }
        if (typeof input.ready !== "boolean") {
          throw new DatabaseValidationError("The Party ready state is required.");
        }
        actor.ready = input.ready;
        actor.last_seen_at = input.now;
        this.emitPartyEvent(
          lobby,
          "lobby.player.ready",
          { playerId: actor.id, ready: actor.ready },
          input.now,
        );
      } else if (input.action === "start") {
        const players = this.partyPlayersForLobby(lobby.id).filter(
          (player) => player.status === "active",
        );
        if (
          actor.id !== lobby.host_player_id ||
          actor.role !== "host" ||
          lobby.status !== "lobby"
        ) {
          throw new DatabaseConflictError("PARTY_HOST_REQUIRED");
        }
        if (
          lobby.mode === "spy"
            ? players.length !== PARTY_SPY_PLAYER_COUNT ||
              players.some(
                (player) => partyConnectionState(player.last_seen_at, input.now) !== "connected",
              )
            : players.length < 2 || players.length > lobby.max_players
        ) {
          throw new DatabaseConflictError("PARTY_PLAYER_COUNT_INVALID");
        }
        if (players.some((player) => !player.ready)) {
          throw new DatabaseConflictError("PARTY_PLAYERS_NOT_READY");
        }
        this.storePartyRound(lobby, input.round, input.spyRegions, 1);
        lobby.current_round = 1;
        lobby.status = "round-active";
        this.emitPartyEvent(lobby, "round.prepare", { roundIndex: 1 }, input.now);
        this.emitPartyEvent(
          lobby,
          lobby.mode === "spy" ? "spy.briefing" : "round.start",
          lobby.mode === "spy"
            ? { roundIndex: 1, deadline: input.round!.spy_briefing_ends_at }
            : { roundIndex: 1 },
          input.now,
        );
      } else if (input.action === "advance") {
        if (actor.id !== lobby.host_player_id || actor.role !== "host") {
          throw new DatabaseConflictError("PARTY_HOST_REQUIRED");
        }
        if (lobby.status !== "round-result") {
          throw new DatabaseConflictError("PARTY_ROUND_NOT_READY");
        }
        const alive = this.partyPlayersForLobby(lobby.id).filter(
          (player) => player.status === "active" && player.health > 0,
        );
        const shouldEnd = lobby.mode === "spy"
          ? partySpyMatchShouldEnd(lobby.current_round, alive.length)
          : partyMatchShouldEnd(lobby.current_round, alive.map((player) => player.health));
        if (shouldEnd) {
          lobby.status = "completed";
          lobby.completed_at = input.now;
          lobby.expires_at = input.now + PARTY_COMPLETED_TTL_MS;
          this.emitPartyEvent(
            lobby,
            "match.result",
            { rounds: lobby.current_round, players: this.partyPlayersForLobby(lobby.id).length },
            input.now,
          );
        } else {
          const nextRound = input.round;
          this.storePartyRound(
            lobby,
            nextRound,
            input.spyRegions,
            lobby.current_round + 1,
          );
          if (!nextRound) {
            throw new DatabaseValidationError("The next Party round is invalid.");
          }
          lobby.current_round = nextRound.round_index;
          lobby.status = "round-active";
          this.emitPartyEvent(
            lobby,
            "round.prepare",
            { roundIndex: nextRound.round_index },
            input.now,
          );
          this.emitPartyEvent(
            lobby,
            lobby.mode === "spy" ? "spy.briefing" : "round.start",
            lobby.mode === "spy"
              ? {
                  roundIndex: nextRound.round_index,
                  deadline: nextRound.spy_briefing_ends_at,
                }
              : { roundIndex: nextRound.round_index },
            input.now,
          );
        }
      } else if (input.action === "leave") {
        if (actor.role === "host" || actor.id === lobby.host_player_id) {
          throw new DatabaseConflictError("PARTY_HOST_MUST_CLOSE");
        }
        if (actor.status !== "active") {
          throw new DatabaseConflictError("PARTY_PLAYER_NOT_ACTIVE");
        }
        actor.ready = false;
        actor.health = 0;
        actor.status = "left";
        actor.left_at = input.now;
        const currentRound = this.partyRoundForLobby(lobby.id);
        if (currentRound?.status === "active") {
          this.partyDrafts.delete(this.partyDraftKey(currentRound.id, actor.id));
          for (const [submissionId, submission] of this.partySubmissions) {
            if (
              submission.round_id === currentRound.id &&
              submission.player_id === actor.id
            ) {
              this.partySubmissions.delete(submissionId);
            }
          }
          for (const [key, vote] of this.partySpyVotes) {
            if (
              vote.round_id === currentRound.id &&
              vote.voter_player_id === actor.id
            ) {
              this.partySpyVotes.delete(key);
            }
          }
          const spyRegion = this.partySpyRegions.get(
            this.partySpyRegionKey(currentRound.id, actor.id),
          );
          if (
            spyRegion &&
            spyRegion.submitted_at === null &&
            spyRegion.timed_out_at === null
          ) {
            spyRegion.request_id = null;
            spyRegion.drawing_png_base64 = null;
            spyRegion.drawing_timeline = null;
            spyRegion.timed_out_at = Math.max(
              spyRegion.starts_at,
              Math.min(input.now, spyRegion.locks_at),
            );
          }
        }
        this.emitPartyEvent(
          lobby,
          "lobby.player.left",
          { playerId: actor.id },
          input.now,
        );
        if (currentRound?.status === "active") this.materializePartyState(lobby, input.now);
      } else {
        if (actor.id !== lobby.host_player_id || actor.role !== "host") {
          throw new DatabaseConflictError("PARTY_HOST_REQUIRED");
        }
        lobby.status = "closed";
        lobby.closed_at = input.now;
        lobby.expires_at = input.now;
        for (const round of this.partyRounds.values()) {
          if (round.lobby_id !== lobby.id) continue;
          this.deletePartyDraftsForRound(round.id);
          if (round.status !== "active") continue;
          for (const [key, vote] of this.partySpyVotes) {
            if (vote.round_id === round.id) this.partySpyVotes.delete(key);
          }
          for (const region of this.partySpyRegions.values()) {
            if (
              region.round_id === round.id &&
              region.submitted_at === null &&
              region.timed_out_at === null
            ) {
              region.request_id = null;
              region.drawing_png_base64 = null;
              region.drawing_timeline = null;
              region.timed_out_at = Math.max(
                region.starts_at,
                Math.min(input.now, region.locks_at),
              );
            }
          }
        }
        this.emitPartyEvent(lobby, "lobby.closed", { reason: "host" }, input.now);
      }

      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: input.action,
        requestDigest,
        lobbyId: lobby.id,
        playerId: actor.id,
        roundId: input.round?.id ?? null,
        createdAt: input.now,
      });
      return { ...this.partyState(lobby, actor), deduplicated: false };
    });
  }

  async savePartyDraft(
    input: Parameters<VexleDatabase["savePartyDraft"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.roundId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !input.drawingPngBase64 ||
        !Number.isSafeInteger(input.now)
      ) {
        throw new DatabaseValidationError("The Party draft is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: "draft",
        lobbyId: input.lobbyId,
        roundId: input.roundId,
        drawingPngBase64: input.drawingPngBase64,
        drawingTimeline: input.drawingTimeline,
      });
      const receipt = this.partyReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== "draft" ||
          receipt.lobbyId !== input.lobbyId ||
          receipt.roundId !== input.roundId ||
          receipt.requestDigest !== requestDigest
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const receiptLobby = this.partyLobbies.get(receipt.lobbyId);
        const receiptPlayer = receipt.playerId
          ? this.partyPlayers.get(receipt.playerId)
          : undefined;
        if (!receiptLobby || !receiptPlayer) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(receiptLobby, receiptPlayer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      this.materializePartyState(lobby, input.now);
      const player = this.partyPlayerForSession(lobby.id, actorSessionId);
      const round = this.partyRounds.get(input.roundId);
      const spyRegion = player
        ? this.partySpyRegions.get(this.partySpyRegionKey(input.roundId, player.id))
        : undefined;
      if (
        !player ||
        player.status !== "active" ||
        player.health <= 0 ||
        !round ||
        round.lobby_id !== lobby.id ||
        round.status !== "active" ||
        lobby.status !== "round-active" ||
        (lobby.mode === "spy"
          ? !spyRegion ||
            input.now < spyRegion.starts_at ||
            input.now >= spyRegion.locks_at ||
            spyRegion.submitted_at !== null ||
            spyRegion.timed_out_at !== null
          : input.now < round.starts_at || input.now >= round.locks_at)
      ) {
        throw new DatabaseConflictError("PARTY_ROUND_LOCKED");
      }
      if (lobby.mode !== "spy" &&
        [...this.partySubmissions.values()].some(
          (submission) =>
            submission.round_id === round.id &&
            submission.player_id === player.id &&
            submission.submitted_at !== null,
        )
      ) {
        throw new DatabaseConflictError("PARTY_ALREADY_SUBMITTED");
      }
      const draft: PartyDraftRow = {
        round_id: round.id,
        player_id: player.id,
        drawing_png_base64: input.drawingPngBase64,
        drawing_timeline: structuredClone(input.drawingTimeline),
        updated_at: input.now,
      };
      this.partyDrafts.set(this.partyDraftKey(round.id, player.id), draft);
      player.last_seen_at = input.now;
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: "draft",
        requestDigest,
        lobbyId: lobby.id,
        playerId: player.id,
        roundId: round.id,
        createdAt: input.now,
      });
      return { ...this.partyState(lobby, player), deduplicated: false };
    });
  }

  async submitPartyRound(
    input: Parameters<VexleDatabase["submitPartyRound"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.roundId) ||
        !UUID_PATTERN.test(input.submissionId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !input.drawingPngBase64 ||
        !Number.isInteger(input.score) ||
        input.score < 0 ||
        input.score > 100 ||
        !Number.isSafeInteger(input.now)
      ) {
        throw new DatabaseValidationError("The Party submission is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: "submit",
        lobbyId: input.lobbyId,
        roundId: input.roundId,
        drawingPngBase64: input.drawingPngBase64,
        drawingTimeline: input.drawingTimeline,
        score: input.score,
      });
      const receipt = this.partyReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== "submit" ||
          receipt.lobbyId !== input.lobbyId ||
          receipt.roundId !== input.roundId ||
          receipt.requestDigest !== requestDigest
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const receiptLobby = this.partyLobbies.get(receipt.lobbyId);
        const receiptPlayer = receipt.playerId
          ? this.partyPlayers.get(receipt.playerId)
          : undefined;
        if (!receiptLobby || !receiptPlayer) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(receiptLobby, receiptPlayer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      this.materializePartyState(lobby, input.now);
      const player = this.partyPlayerForSession(lobby.id, actorSessionId);
      const round = this.partyRounds.get(input.roundId);
      const spyRegion = player
        ? this.partySpyRegions.get(this.partySpyRegionKey(input.roundId, player.id))
        : undefined;
      if (
        !player ||
        player.status !== "active" ||
        player.health <= 0 ||
        !round ||
        round.lobby_id !== lobby.id ||
        round.status !== "active" ||
        lobby.status !== "round-active" ||
        (lobby.mode === "spy"
          ? !spyRegion ||
            input.now < spyRegion.starts_at ||
            input.now >= spyRegion.locks_at ||
            spyRegion.submitted_at !== null ||
            spyRegion.timed_out_at !== null
          : input.now < round.starts_at || input.now >= round.locks_at)
      ) {
        throw new DatabaseConflictError("PARTY_ROUND_LOCKED");
      }
      if (lobby.mode === "spy") {
        spyRegion!.request_id = input.requestId;
        spyRegion!.drawing_png_base64 = input.drawingPngBase64;
        spyRegion!.drawing_timeline = structuredClone(input.drawingTimeline);
        spyRegion!.submitted_at = input.now;
        this.partyDrafts.delete(this.partyDraftKey(round.id, player.id));
        player.last_seen_at = input.now;
        this.partyReceipts.set(receiptKey, {
          actorSessionId,
          requestId: input.requestId,
          action: "submit",
          requestDigest,
          lobbyId: lobby.id,
          playerId: player.id,
          roundId: round.id,
          createdAt: input.now,
        });
        this.emitPartyEventOnce(
          lobby,
          "spy.region.locked",
          {
            roundIndex: round.round_index,
            turnIndex: spyRegion!.turn_index,
            regionIndex: spyRegion!.region_index,
            timedOut: false,
          },
          input.now,
        );
        this.materializePartyState(lobby, input.now);
        return { ...this.partyState(lobby, player), deduplicated: false };
      }
      const prior = [...this.partySubmissions.values()].find(
        (submission) =>
          submission.round_id === round.id && submission.player_id === player.id,
      );
      if (prior) throw new DatabaseConflictError("PARTY_ALREADY_SUBMITTED");
      if (this.partySubmissions.has(input.submissionId)) {
        throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
      }
      this.partySubmissions.set(input.submissionId, {
        id: input.submissionId,
        round_id: round.id,
        player_id: player.id,
        request_id: input.requestId,
        drawing_png_base64: input.drawingPngBase64,
        drawing_timeline: structuredClone(input.drawingTimeline),
        score: input.score,
        damage: 0,
        placement: 0,
        submitted_at: input.now,
      });
      this.partyDrafts.delete(this.partyDraftKey(round.id, player.id));
      player.last_seen_at = input.now;
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: "submit",
        requestDigest,
        lobbyId: lobby.id,
        playerId: player.id,
        roundId: round.id,
        createdAt: input.now,
      });
      this.materializePartyState(lobby, input.now);
      return { ...this.partyState(lobby, player), deduplicated: false };
    });
  }

  async submitPartySpyVote(
    input: Parameters<VexleDatabase["submitPartySpyVote"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.roundId) ||
        !UUID_PATTERN.test(input.targetPlayerId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0
      ) {
        throw new DatabaseValidationError("The Party Spy vote is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: "vote",
        lobbyId: input.lobbyId,
        roundId: input.roundId,
        targetPlayerId: input.targetPlayerId,
      });
      const receipt = this.partyReceipts.get(receiptKey);
      if (receipt) {
        if (
          receipt.action !== "vote" ||
          receipt.lobbyId !== input.lobbyId ||
          receipt.roundId !== input.roundId ||
          receipt.requestDigest !== requestDigest
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const receiptLobby = this.partyLobbies.get(receipt.lobbyId);
        const receiptPlayer = receipt.playerId
          ? this.partyPlayers.get(receipt.playerId)
          : undefined;
        if (!receiptLobby || !receiptPlayer) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        return { ...this.partyState(receiptLobby, receiptPlayer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      this.materializePartyState(lobby, input.now);
      const voter = this.partyPlayerForSession(lobby.id, actorSessionId);
      const target = this.partyPlayers.get(input.targetPlayerId);
      const round = this.partyRounds.get(input.roundId);
      if (
        lobby.mode !== "spy" ||
        lobby.status !== "round-active" ||
        !round ||
        round.lobby_id !== lobby.id ||
        round.status !== "active" ||
        !voter ||
        voter.status !== "active" ||
        !target ||
        target.lobby_id !== lobby.id ||
        target.status === "deleted" ||
        round.spy_voting_starts_at === null ||
        round.spy_voting_ends_at === null ||
        input.now < round.spy_voting_starts_at ||
        input.now >= round.spy_voting_ends_at
      ) {
        throw new DatabaseConflictError("PARTY_VOTING_CLOSED");
      }
      if (target.id === voter.id) {
        throw new DatabaseConflictError("PARTY_SELF_VOTE");
      }
      const voteKey = this.partySpyVoteKey(round.id, voter.id);
      if (this.partySpyVotes.has(voteKey)) {
        throw new DatabaseConflictError("PARTY_ALREADY_VOTED");
      }
      this.partySpyVotes.set(voteKey, {
        round_id: round.id,
        voter_player_id: voter.id,
        target_player_id: target.id,
        request_id: input.requestId,
        created_at: input.now,
      });
      voter.last_seen_at = input.now;
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: "vote",
        requestDigest,
        lobbyId: lobby.id,
        playerId: voter.id,
        roundId: round.id,
        createdAt: input.now,
      });
      const submittedCount = [...this.partySpyVotes.values()].filter(
        (vote) => vote.round_id === round.id,
      ).length;
      this.emitPartyEvent(
        lobby,
        "spy.vote.received",
        { roundIndex: round.round_index, submittedCount },
        input.now,
      );
      this.materializePartyState(lobby, input.now);
      return { ...this.partyState(lobby, voter), deduplicated: false };
    });
  }

  async listPartyEvents(
    sessionId: string,
    lobbyId: string,
    afterSequence: number,
    limit: number,
    now: number,
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(lobbyId) ||
        !Number.isSafeInteger(afterSequence) ||
        afterSequence < 0 ||
        !Number.isSafeInteger(limit) ||
        limit < 1 ||
        limit > 100 ||
        !Number.isSafeInteger(now)
      ) {
        throw new DatabaseValidationError("The Party event request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(sessionId);
      const lobby = this.partyLobbies.get(lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      this.materializePartyState(lobby, now);
      if (!this.partyPlayerForSession(lobby.id, actorSessionId)) {
        throw new DatabaseConflictError("PARTY_FORBIDDEN");
      }
      return this.partyEvents
        .filter(
          (event) => event.lobbyId === lobby.id && event.serverSequence > afterSequence,
        )
        .sort((left, right) => left.serverSequence - right.serverSequence)
        .slice(0, limit)
        .map((event) => ({ ...event, payload: { ...event.payload } }));
    });
  }

  async getPartyRecap(sessionId: string, lobbyId: string, now: number) {
    return this.withPartyMutation(async () => {
      if (!UUID_PATTERN.test(lobbyId) || !Number.isSafeInteger(now)) {
        throw new DatabaseValidationError("The Party recap request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(sessionId);
      const lobby = this.partyLobbies.get(lobbyId);
      if (!lobby) return undefined;
      this.materializePartyState(lobby, now);
      const viewer = this.partyPlayerForSession(lobby.id, actorSessionId);
      if (!viewer) return undefined;
      return this.partyRecapRecord(lobby, viewer);
    });
  }

  async findPartyPublicRecapByTokenHash(tokenHash: string, now: number) {
    return this.withPartyMutation(async () => {
      if (!PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(tokenHash) || !Number.isSafeInteger(now)) {
        throw new DatabaseValidationError("The Party recap token is invalid.");
      }
      const publication = [...this.partyRecapPublications.values()].find(
        (candidate) =>
          candidate.token_hash === tokenHash &&
          candidate.status === "published" &&
          candidate.revoked_at === null &&
          candidate.expires_at > now,
      );
      if (!publication) return undefined;
      const lobby = this.partyLobbies.get(publication.lobby_id);
      if (
        !lobby ||
        lobby.status !== "completed" ||
        lobby.completed_at === null ||
        lobby.expires_at <= now
      ) {
        return undefined;
      }
      const players = this.partyPlayersForLobby(lobby.id);
      if (
        players.some((player) => player.status === "deleted") ||
        players.some(
          (player) =>
            this.partyRecapConsents.get(this.partyRecapConsentKey(lobby.id, player.id))
              ?.status !== "consented",
        )
      ) {
        return undefined;
      }
      return this.partyRecapRecord(lobby, null);
    });
  }

  async mutatePartyRecapConsent(
    input: Parameters<VexleDatabase["mutatePartyRecapConsent"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !["consent", "withdraw"].includes(input.action) ||
        !Number.isSafeInteger(input.now)
      ) {
        throw new DatabaseValidationError("The Party recap consent request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: `recap-consent:${input.action}`,
        lobbyId: input.lobbyId,
      });
      const prior = this.partyReceipts.get(receiptKey);
      if (prior) {
        if (
          prior.action !== `recap-consent:${input.action}` ||
          prior.lobbyId !== input.lobbyId ||
          prior.requestDigest !== requestDigest ||
          !prior.playerId
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const lobby = this.partyLobbies.get(prior.lobbyId);
        const viewer = this.partyPlayers.get(prior.playerId);
        if (!lobby || !viewer) throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        return { ...this.partyRecapRecord(lobby, viewer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      const viewer = this.partyPlayerForSession(lobby.id, actorSessionId);
      if (!viewer) throw new DatabaseConflictError("PARTY_FORBIDDEN");
      if (
        lobby.status !== "completed" ||
        lobby.completed_at === null ||
        lobby.expires_at <= input.now ||
        viewer.status === "deleted"
      ) {
        throw new DatabaseConflictError("PARTY_RECAP_UNAVAILABLE");
      }
      const consentKey = this.partyRecapConsentKey(lobby.id, viewer.id);
      const previous = this.partyRecapConsents.get(consentKey);
      const consent: PartyRecapConsentRow = {
        lobby_id: lobby.id,
        player_id: viewer.id,
        status: input.action === "consent" ? "consented" : "withdrawn",
        consented_at:
          input.action === "consent" ? previous?.consented_at ?? input.now : previous?.consented_at ?? null,
        withdrawn_at: input.action === "withdraw" ? input.now : null,
        updated_at: input.now,
      };
      this.partyRecapConsents.set(consentKey, consent);
      if (input.action === "withdraw") {
        const publication = this.partyRecapPublications.get(lobby.id);
        if (publication?.status === "published") {
          publication.status = "revoked";
          publication.revoked_at = input.now;
        }
      }
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: `recap-consent:${input.action}`,
        requestDigest,
        lobbyId: lobby.id,
        playerId: viewer.id,
        roundId: null,
        createdAt: input.now,
      });
      return { ...this.partyRecapRecord(lobby, viewer), deduplicated: false };
    });
  }

  async mutatePartyRecapPublication(
    input: Parameters<VexleDatabase["mutatePartyRecapPublication"]>[0],
  ) {
    return this.withPartyMutation(async () => {
      if (
        !UUID_PATTERN.test(input.lobbyId) ||
        !UUID_PATTERN.test(input.requestId) ||
        !["publish", "rotate", "revoke"].includes(input.action) ||
        !Number.isSafeInteger(input.now) ||
        (input.action !== "revoke" &&
          (!input.tokenHash ||
            !PRIVATE_LEAGUE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
            !Number.isSafeInteger(input.expiresAt) ||
            input.expiresAt! <= input.now))
      ) {
        throw new DatabaseValidationError("The Party recap publication request is invalid.");
      }
      const actorSessionId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.partyReceiptKey(actorSessionId, input.requestId);
      const requestDigest = this.partyRequestDigest({
        action: `recap-publication:${input.action}`,
        lobbyId: input.lobbyId,
        tokenHash: input.tokenHash ?? null,
        expiresAt: input.expiresAt ?? null,
      });
      const prior = this.partyReceipts.get(receiptKey);
      if (prior) {
        if (
          prior.action !== `recap-publication:${input.action}` ||
          prior.lobbyId !== input.lobbyId ||
          prior.requestDigest !== requestDigest ||
          !prior.playerId
        ) {
          throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        }
        const lobby = this.partyLobbies.get(prior.lobbyId);
        const viewer = this.partyPlayers.get(prior.playerId);
        if (!lobby || !viewer) throw new DatabaseConflictError("PARTY_REQUEST_CONFLICT");
        return { ...this.partyRecapRecord(lobby, viewer), deduplicated: true };
      }
      const lobby = this.partyLobbies.get(input.lobbyId);
      if (!lobby) throw new DatabaseConflictError("PARTY_NOT_FOUND");
      const viewer = this.partyPlayerForSession(lobby.id, actorSessionId);
      if (!viewer || viewer.id !== lobby.host_player_id || viewer.role !== "host") {
        throw new DatabaseConflictError("PARTY_HOST_REQUIRED");
      }
      if (
        lobby.status !== "completed" ||
        lobby.completed_at === null ||
        lobby.expires_at <= input.now
      ) {
        throw new DatabaseConflictError("PARTY_RECAP_UNAVAILABLE");
      }
      const players = this.partyPlayersForLobby(lobby.id);
      if (players.some((player) => player.status === "deleted")) {
        throw new DatabaseConflictError("PARTY_RECAP_UNAVAILABLE");
      }
      const existing = this.partyRecapPublications.get(lobby.id);
      if (input.action === "revoke") {
        if (existing?.status === "published") {
          existing.status = "revoked";
          existing.revoked_at = input.now;
        }
      } else {
        const allConsented = players.every(
          (player) =>
            this.partyRecapConsents.get(this.partyRecapConsentKey(lobby.id, player.id))
              ?.status === "consented",
        );
        if (!allConsented) throw new DatabaseConflictError("PARTY_RECAP_CONSENT_REQUIRED");
        if (input.action === "publish" && existing?.status === "published") {
          this.partyReceipts.set(receiptKey, {
            actorSessionId,
            requestId: input.requestId,
            action: `recap-publication:${input.action}`,
            requestDigest,
            lobbyId: lobby.id,
            playerId: viewer.id,
            roundId: null,
            createdAt: input.now,
          });
          return { ...this.partyRecapRecord(lobby, viewer), deduplicated: true };
        }
        if (input.expiresAt! > lobby.expires_at) {
          throw new DatabaseConflictError("PARTY_RECAP_EXPIRY_INVALID");
        }
        this.partyRecapPublications.set(lobby.id, {
          lobby_id: lobby.id,
          token_hash: input.tokenHash!,
          status: "published",
          published_by_player_id: viewer.id,
          publish_request_id: input.requestId,
          published_at: input.now,
          expires_at: input.expiresAt!,
          revoked_at: null,
          revision: (existing?.revision ?? 0) + 1,
        });
      }
      this.partyReceipts.set(receiptKey, {
        actorSessionId,
        requestId: input.requestId,
        action: `recap-publication:${input.action}`,
        requestDigest,
        lobbyId: lobby.id,
        playerId: viewer.id,
        roundId: null,
        createdAt: input.now,
      });
      return { ...this.partyRecapRecord(lobby, viewer), deduplicated: false };
    });
  }

  async getTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ) {
    const targetSessionId = await this.resolveSessionId(sessionId);
    const row = this.trainingGoals.get(trainingGoalKey(targetSessionId, family, scope));
    return row ? { ...row } : undefined;
  }

  async setTrainingGoal(input: {
    sessionId: string;
    family: TrainingGoalFamily;
    scope: TrainingGoalScope;
    targetActiveDays: number;
    now: number;
  }) {
    if (
      !isTrainingGoalFamilyScope(input.family, input.scope) ||
      !isTrainingGoalTarget(input.targetActiveDays) ||
      !Number.isSafeInteger(input.now) ||
      input.now < 0 ||
      Number.isNaN(new Date(input.now).getTime())
    ) {
      throw new DatabaseValidationError("The weekly training goal is invalid.");
    }
    const targetSessionId = await this.resolveSessionId(input.sessionId);
    const key = trainingGoalKey(targetSessionId, input.family, input.scope);
    const existing = this.trainingGoals.get(key);
    if (existing && input.now < existing.updated_at) return { ...existing };
    const row: TrainingGoalRow = {
      session_id: targetSessionId,
      family: input.family,
      scope: input.scope,
      target_active_days: input.targetActiveDays,
      rules_version: TRAINING_GOAL_RULES_VERSION,
      created_at: existing?.created_at ?? input.now,
      updated_at: input.now,
    };
    this.trainingGoals.set(key, row);
    return { ...row };
  }

  async deleteTrainingGoal(
    sessionId: string,
    family: TrainingGoalFamily,
    scope: TrainingGoalScope,
  ) {
    const targetSessionId = await this.resolveSessionId(sessionId);
    return this.trainingGoals.delete(trainingGoalKey(targetSessionId, family, scope));
  }

  async listResultsForSession(sessionId: string) {
    return this.results
      .filter(
        (row) =>
          row.session_id === sessionId &&
          row.mode !== "challenge" &&
          row.mode !== "bounty",
      )
      .sort((left, right) => right.created_at - left.created_at)
      .map(({ date_key, score, grade_label, grade_config_version, mode, flag_code, created_at }) => ({
        date_key,
        score,
        grade_label,
        grade_config_version,
        mode,
        flag_code,
        created_at,
      }));
  }

  async getGameStatsSnapshot(sessionId: string) {
    const results = this.results.filter((row) => row.session_id === sessionId);
    return {
      daily: results
        .filter((row) => row.mode === "daily")
        .map((row) => ({ date_key: row.date_key, score: row.score })),
      practiceCount: results.filter((row) => row.mode === "practice").length,
    };
  }

  async listPublicProfileDrawRows(sessionId: string) {
    return this.results
      .filter(
        (row) =>
          row.session_id === sessionId &&
          (row.mode === "daily" ||
            row.mode === "practice" ||
            row.mode === "pack" ||
            row.mode === "archive"),
      )
      .sort((left, right) => right.created_at - left.created_at || right.id - left.id)
      .map((row) => ({
        date_key: row.date_key,
        mode: row.mode,
        pack_key: row.pack_key,
        flag_code: row.flag_code,
        score: row.score,
        algorithm_version: row.algorithm_version,
        flag_model_version: row.flag_model_version ?? null,
        canonical_asset_hash: row.canonical_asset_hash ?? null,
        pack_content_version: row.pack_content_version ?? null,
        created_at: row.created_at,
      }));
  }

  async listCompletedRecallRunsForSession(sessionId: string) {
    return [...this.recallRuns.values()]
      .filter(
        (run) =>
          run.session_id === sessionId &&
          run.status === "completed" &&
          run.completed_at !== null,
      )
      .sort((left, right) => (right.completed_at ?? 0) - (left.completed_at ?? 0))
      .map((run) => ({
        date_key: run.date_key,
        mode: run.mode,
        rules_version: run.rules_version,
        total_points: run.total_points,
        completed_at: run.completed_at as number,
      }));
  }

  async getRecallAnalysisRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<RecallAnalysisRowsRecord> {
    if (!Number.isSafeInteger(snapshotAt) || snapshotAt < 0) {
      throw new DatabaseValidationError("Recall analysis snapshot time is invalid.");
    }
    const runs = [...this.recallRuns.values()]
      .filter(
        (run) =>
          run.session_id === sessionId &&
          run.status === "completed" &&
          run.completed_at !== null &&
          run.completed_at <= snapshotAt,
      )
      .sort(
        (left, right) =>
          (right.completed_at as number) - (left.completed_at as number) ||
          right.id.localeCompare(left.id),
      )
      .map((run) => ({ ...run }));
    const runIds = new Set(runs.map((run) => run.id));
    const rounds = this.recallRounds
      .filter((round) => runIds.has(round.run_id))
      .sort(
        (left, right) =>
          left.run_id.localeCompare(right.run_id) || left.round_index - right.round_index,
      )
      .map(cloneRecallRound);
    return { runs, rounds };
  }

  async getGalleryPage(sessionId: string, input: GalleryPageInput): Promise<GalleryPageRecord> {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const revision = this.sessions.get(ownerSessionId)?.galleryRevision ?? 0;
    if (input.expectedRevision !== undefined && input.expectedRevision !== revision) {
      throw new DatabaseConflictError("STALE_GALLERY_CURSOR");
    }
    const sourceRows = this.results
      .filter(
        (row) =>
          row.session_id === ownerSessionId &&
          row.mode !== "challenge" &&
          row.mode !== "bounty" &&
          row.created_at <= input.snapshotAt,
      )
      .sort((left, right) => right.created_at - left.created_at || right.id - left.id);
    const latest = new Map<string, ResultRow>();
    for (const row of sourceRows) {
      const key = row.mode === "pack"
        ? `pack:${row.pack_key ?? "unknown"}:${row.flag_code}`
        : row.mode === "practice"
          ? `practice:${row.flag_code}`
          : `${row.mode}:${row.date_key ?? row.id}`;
      if (!latest.has(key)) latest.set(key, row);
    }
    const latestRows = [...latest.values()];
    const visibleRows = latestRows.filter((row) => row.gallery_hidden_at === null);
    const hiddenRows = latestRows.filter((row) => row.gallery_hidden_at !== null);
    const visibilityRows = input.visibility === "hidden" ? hiddenRows : visibleRows;
    const countryCodes = [...new Set(visibilityRows.map((row) => row.flag_code))].sort();
    const filtered = visibilityRows.filter((row) => {
      if (input.mode && row.mode !== input.mode) return false;
      if (input.country && row.flag_code !== input.country) return false;
      if (input.pack && row.pack_key !== input.pack) return false;
      if (input.minimumScore !== undefined && row.score < input.minimumScore) return false;
      if (input.maximumScore !== undefined && row.score > input.maximumScore) return false;
      const createdDate = new Date(row.created_at).toISOString().slice(0, 10);
      if (input.from && createdDate < input.from) return false;
      if (input.to && createdDate > input.to) return false;
      return true;
    }).sort((left, right) => right.created_at - left.created_at || right.id - left.id);
    const afterCursor = filtered.filter((row) => {
      if (input.cursorCreatedAt === undefined || input.cursorId === undefined) return true;
      return row.created_at < input.cursorCreatedAt ||
        (row.created_at === input.cursorCreatedAt && row.id < input.cursorId);
    });
    const pageRows = afterCursor.slice(0, input.limit);
    return {
      total: filtered.length,
      rows: pageRows.map(({ id, date_key, mode, pack_key, flag_code, score, grade_label, grade_config_version, gallery_hidden_at, created_at }) => ({
        id,
        date_key,
        mode,
        pack_key,
        flag_code,
        score,
        grade_label,
        grade_config_version,
        gallery_hidden_at,
        created_at,
      })),
      hasMore: afterCursor.length > input.limit,
      countryCodes,
      visibilityCounts: {
        visible: visibleRows.length,
        hidden: hiddenRows.length,
      },
      revision,
    };
  }

  async getPracticeAttemptPage(
    sessionId: string,
    input: PracticeAttemptPageInput,
  ): Promise<PracticeAttemptPageRecord> {
    if (
      !Number.isSafeInteger(input.snapshotAt) ||
      input.snapshotAt < 0 ||
      !Number.isSafeInteger(input.limit) ||
      input.limit < 1 ||
      input.limit > 24 ||
      (input.country !== undefined && !/^[a-z]{2}$/.test(input.country)) ||
      ((input.cursorCreatedAt === undefined) !== (input.cursorId === undefined)) ||
      (input.cursorCreatedAt !== undefined &&
        (!Number.isSafeInteger(input.cursorCreatedAt) || input.cursorCreatedAt < 0)) ||
      (input.cursorId !== undefined &&
        (!Number.isSafeInteger(input.cursorId) || input.cursorId < 1))
    ) {
      throw new DatabaseValidationError("INVALID_PRACTICE_ATTEMPT_CURSOR");
    }
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const sourceRows = this.results
      .filter(
        (row) =>
          row.session_id === ownerSessionId &&
          row.mode === "practice" &&
          row.created_at <= input.snapshotAt,
      )
      .sort((left, right) => right.created_at - left.created_at || right.id - left.id);
    const countryCodes = [...new Set(sourceRows.map((row) => row.flag_code))].sort();
    const filtered = input.country
      ? sourceRows.filter((row) => row.flag_code === input.country)
      : sourceRows;
    const afterCursor = filtered.filter((row) => {
      if (input.cursorCreatedAt === undefined || input.cursorId === undefined) return true;
      return row.created_at < input.cursorCreatedAt ||
        (row.created_at === input.cursorCreatedAt && row.id < input.cursorId);
    });
    return {
      total: filtered.length,
      rows: afterCursor.slice(0, input.limit).map((row) => ({
        id: row.id,
        flag_code: row.flag_code,
        score: row.score,
        grade_label: row.grade_label,
        grade_config_version: row.grade_config_version,
        algorithm_version: row.algorithm_version,
        flag_model_version: row.flag_model_version ?? null,
        canonical_asset_hash: row.canonical_asset_hash ?? null,
        score_breakdown: row.score_breakdown,
        drawing_timeline_available: row.drawing_timeline !== null,
        created_at: row.created_at,
      })),
      hasMore: afterCursor.length > input.limit,
      countryCodes,
    };
  }

  async findPracticeAttempt(sessionId: string, resultId: number) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    return this.results.find(
      (row) =>
        row.id === resultId &&
        row.session_id === ownerSessionId &&
        row.mode === "practice",
    );
  }

  async listGalleryResultsByIds(sessionId: string, resultIds: readonly number[]) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const wanted = new Set(resultIds);
    return this.results
      .filter(
        (row) =>
          row.session_id === ownerSessionId &&
          row.mode !== "challenge" &&
          row.mode !== "bounty" &&
          wanted.has(row.id),
      )
      .map((row) => ({ ...row }));
  }

  async setGalleryItemVisibility(input: {
    sessionId: string;
    resultId: number;
    hidden: boolean;
    now: number;
  }) {
    const ownerSessionId = await this.resolveSessionId(input.sessionId);
    const row = this.results.find(
      (candidate) =>
        candidate.id === input.resultId &&
        candidate.session_id === ownerSessionId &&
        (candidate.mode === "daily" ||
          candidate.mode === "practice" ||
          candidate.mode === "pack" ||
          candidate.mode === "archive"),
    );
    if (!row) throw new DatabaseConflictError("GALLERY_ITEM_NOT_FOUND");
    const nextHiddenAt = input.hidden ? row.gallery_hidden_at ?? input.now : null;
    if (row.gallery_hidden_at !== nextHiddenAt) {
      row.gallery_hidden_at = nextHiddenAt;
      const session = this.sessions.get(ownerSessionId);
      if (session) session.galleryRevision += 1;
    }
    return { resultId: row.id, hiddenAt: row.gallery_hidden_at };
  }

  async getEquippedSticker(sessionId: string) {
    const profile = this.sessions.get(sessionId);
    if (!profile?.equippedStickerPackKey || !profile.equippedStickerFlagCode) return undefined;
    return {
      pack_key: profile.equippedStickerPackKey,
      flag_code: profile.equippedStickerFlagCode,
    };
  }

  async equipSticker(sessionId: string, sticker: EquippedStickerRow | null) {
    const profile = this.sessions.get(sessionId);
    if (!profile) throw new DatabaseConflictError("SESSION_NOT_FOUND");
    if (sticker) {
      const progress = this.packProgress.get(
        `${sessionId}:${sticker.pack_key}:${sticker.flag_code}`,
      );
      if (!progress?.sticker_earned_at) {
        throw new DatabaseConflictError("STICKER_NOT_EARNED");
      }
    }
    profile.equippedStickerPackKey = sticker?.pack_key ?? null;
    profile.equippedStickerFlagCode = sticker?.flag_code ?? null;
    return sticker ? { ...sticker } : undefined;
  }

  async listDailyPool(
    dateKey: string,
    algorithmVersion: string,
    flagModelVersion?: string | null,
    canonicalAssetHash?: string | null,
  ) {
    assertFlagModelProvenancePair(flagModelVersion, canonicalAssetHash);
    return this.results
      .filter(
        (row) =>
          row.mode === "daily" &&
          row.date_key === dateKey &&
          row.algorithm_version === algorithmVersion &&
          (
            (flagModelVersion === undefined && canonicalAssetHash === undefined) ||
            (
              (row.flag_model_version ?? null) === flagModelVersion &&
              (row.canonical_asset_hash ?? null) === canonicalAssetHash
            )
          ),
      )
      .map(({ id, score }) => ({ id, score }));
  }

  async listDailyRankingRows(startsOn: string, endsOn: string) {
    return this.results.flatMap((row) => {
      if (
        row.mode !== "daily" ||
        row.date_key === null ||
        row.date_key < startsOn ||
        row.date_key > endsOn
      ) {
        return [];
      }
      const profile = this.sessions.get(row.session_id);
      return [{
        session_id: row.session_id,
        date_key: row.date_key,
        flag_code: row.flag_code,
        score: row.score,
        algorithm_version: row.algorithm_version,
        flag_model_version: row.flag_model_version ?? null,
        canonical_asset_hash: row.canonical_asset_hash ?? null,
        created_at: row.created_at,
        public_display_name: profile?.displayName ?? null,
        ranking_visible: profile?.rankingVisible ?? false,
        equipped_sticker_pack_key: profile?.equippedStickerPackKey ?? null,
        equipped_sticker_flag_code: profile?.equippedStickerFlagCode ?? null,
      }];
    });
  }

  async listDailyDatesForSessions(sessionIds: readonly string[]) {
    const sessionSet = new Set(sessionIds);
    return this.results.flatMap((row) =>
      row.mode === "daily" && row.date_key !== null && sessionSet.has(row.session_id)
        ? [{
            session_id: row.session_id,
            date_key: row.date_key,
            flag_code: row.flag_code,
            algorithm_version: row.algorithm_version,
            flag_model_version: row.flag_model_version ?? null,
            canonical_asset_hash: row.canonical_asset_hash ?? null,
          }]
        : [],
    );
  }

  async getRankingProfile(sessionId: string) {
    const profile = this.sessions.get(sessionId);
    return {
      display_name: profile?.displayName ?? null,
      ranking_visible: profile?.rankingVisible ?? false,
      recall_ranking_visible: profile?.recallRankingVisible ?? false,
    };
  }

  async updateRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "ranking_visible"> & {
      display_name_key: string | null;
    },
  ) {
    const existing = this.sessions.get(sessionId);
    if (!existing) throw new Error("Anonymous session does not exist.");
    if (
      profile.display_name_key !== null &&
      (profile.ranking_visible || existing.recallRankingVisible) &&
      [...this.sessions.entries()].some(
        ([otherSessionId, other]) =>
          otherSessionId !== sessionId &&
          (other.rankingVisible || other.recallRankingVisible) &&
          other.displayNameKey === profile.display_name_key,
      )
    ) {
      throw new DatabaseConflictError("That public name is already in use.");
    }
    existing.displayName = profile.display_name;
    existing.displayNameKey = profile.display_name_key;
    existing.rankingVisible = profile.ranking_visible;
    if (profile.display_name === null) {
      const publication = this.publicProfiles.get(sessionId);
      if (publication?.enabled) {
        publication.enabled = false;
        publication.revision += 1;
        publication.updated_at = Math.max(publication.updated_at, existing.lastSeenAt);
      }
    }
    return {
      display_name: existing.displayName,
      ranking_visible: existing.rankingVisible,
      recall_ranking_visible: existing.recallRankingVisible,
    };
  }

  async updateRecallRankingProfile(
    sessionId: string,
    profile: Pick<RankingProfileRow, "display_name" | "recall_ranking_visible"> & {
      display_name_key: string | null;
    },
  ) {
    const existing = this.sessions.get(sessionId);
    if (!existing) throw new Error("Anonymous session does not exist.");
    if (
      profile.display_name_key !== null &&
      (existing.rankingVisible || profile.recall_ranking_visible) &&
      [...this.sessions.entries()].some(
        ([otherSessionId, other]) =>
          otherSessionId !== sessionId &&
          (other.rankingVisible || other.recallRankingVisible) &&
          other.displayNameKey === profile.display_name_key,
      )
    ) {
      throw new DatabaseConflictError("That public name is already in use.");
    }
    existing.displayName = profile.display_name;
    existing.displayNameKey = profile.display_name_key;
    existing.recallRankingVisible = profile.recall_ranking_visible;
    if (profile.display_name === null) {
      const publication = this.publicProfiles.get(sessionId);
      if (publication?.enabled) {
        publication.enabled = false;
        publication.revision += 1;
        publication.updated_at = Math.max(publication.updated_at, existing.lastSeenAt);
      }
    }
    return {
      display_name: existing.displayName,
      ranking_visible: existing.rankingVisible,
      recall_ranking_visible: existing.recallRankingVisible,
    };
  }

  async getPublicProfileByOwner(sessionId: string) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    const profile = this.publicProfiles.get(ownerSessionId);
    const displayName = this.sessions.get(ownerSessionId)?.displayName;
    if (!profile || !displayName) return undefined;
    return { profile: { ...profile }, display_name: displayName };
  }

  async findPublishedPublicProfile(publicKey: string) {
    if (!/^[A-Za-z0-9_-]{22}$/.test(publicKey)) return undefined;
    const profile = [...this.publicProfiles.values()].find(
      (candidate) => candidate.public_key === publicKey && candidate.enabled,
    );
    if (!profile) return undefined;
    const displayName = this.sessions.get(profile.owner_session_id)?.displayName;
    if (!displayName) return undefined;
    return { profile: { ...profile }, display_name: displayName };
  }

  async listPublishedPublicProfiles(sessionIds: readonly string[]) {
    const wanted = new Set(sessionIds);
    return [...this.publicProfiles.values()]
      .filter((profile) => profile.enabled && wanted.has(profile.owner_session_id))
      .map((profile) => ({ ...profile }));
  }

  async mutatePublicProfile(input: Parameters<VexleDatabase["mutatePublicProfile"]>[0]) {
    return this.withPublicProfileMutation(async () => {
      if (
        !UUID_PATTERN.test(input.requestId) ||
        !["publish", "update_name", "unpublish", "rotate"].includes(input.action) ||
        !Number.isSafeInteger(input.now) ||
        input.now < 0 ||
        (input.publicKey !== null && !/^[A-Za-z0-9_-]{22}$/.test(input.publicKey))
      ) {
        throw new DatabaseValidationError("The Public Profile request is invalid.");
      }
      const context = await this.getAccountBySession(input.sessionId);
      if (!context) throw new DatabaseConflictError("PUBLIC_PROFILE_ACCOUNT_REQUIRED");
      const ownerSessionId = context.account.owner_session_id;
      const payloadKey = createHash("sha256").update(JSON.stringify({
        action: input.action,
        publicKey: input.publicKey,
        displayName: input.displayName,
        displayNameKey: input.displayNameKey,
      })).digest("hex");
      const receiptKey = `${ownerSessionId}:${input.requestId}`;
      const receipt = this.publicProfileReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.payloadKey !== payloadKey) {
          throw new DatabaseConflictError("PUBLIC_PROFILE_REQUEST_CONFLICT");
        }
        return {
          profile: { ...receipt.profile },
          display_name: receipt.displayName,
          deduplicated: true,
        };
      }

      let profile = this.publicProfiles.get(ownerSessionId);
      const session = this.sessions.get(ownerSessionId);
      if (!session) throw new DatabaseConflictError("PUBLIC_PROFILE_ACCOUNT_REQUIRED");
      const changesName = input.action === "publish" || input.action === "update_name";
      if (changesName) {
        if (
          !input.displayName ||
          !input.displayNameKey ||
          [...input.displayName].length < 3 ||
          [...input.displayName].length > 20
        ) {
          throw new DatabaseValidationError("The Public Profile name is invalid.");
        }
        const duplicate = [...this.sessions.entries()].some(
          ([candidateSessionId, candidate]) =>
            candidateSessionId !== ownerSessionId &&
            candidate.displayNameKey === input.displayNameKey,
        );
        if (duplicate) throw new DatabaseConflictError("PUBLIC_PROFILE_NAME_CONFLICT");
      }

      if (input.action === "publish") {
        if (!profile) {
          if (!input.publicKey) {
            throw new DatabaseValidationError("The Public Profile key is required.");
          }
          if ([...this.publicProfiles.values()].some((row) => row.public_key === input.publicKey)) {
            throw new DatabaseConflictError("PUBLIC_PROFILE_KEY_CONFLICT");
          }
          profile = {
            owner_session_id: ownerSessionId,
            public_key: input.publicKey,
            enabled: true,
            revision: 1,
            created_at: input.now,
            published_at: input.now,
            updated_at: input.now,
          };
        } else {
          profile = {
            ...profile,
            enabled: true,
            revision: profile.revision + 1,
            published_at: profile.enabled ? profile.published_at : input.now,
            updated_at: input.now,
          };
        }
        session.displayName = input.displayName;
        session.displayNameKey = input.displayNameKey;
      } else if (input.action === "update_name") {
        if (!profile?.enabled) throw new DatabaseConflictError("PUBLIC_PROFILE_UNAVAILABLE");
        session.displayName = input.displayName;
        session.displayNameKey = input.displayNameKey;
        profile = { ...profile, revision: profile.revision + 1, updated_at: input.now };
      } else if (input.action === "unpublish") {
        if (!profile) throw new DatabaseConflictError("PUBLIC_PROFILE_UNAVAILABLE");
        profile = {
          ...profile,
          enabled: false,
          revision: profile.revision + 1,
          updated_at: input.now,
        };
      } else {
        if (!profile?.enabled || !input.publicKey) {
          throw new DatabaseConflictError("PUBLIC_PROFILE_UNAVAILABLE");
        }
        if ([...this.publicProfiles.values()].some(
          (row) => row.owner_session_id !== ownerSessionId && row.public_key === input.publicKey,
        )) {
          throw new DatabaseConflictError("PUBLIC_PROFILE_KEY_CONFLICT");
        }
        profile = {
          ...profile,
          public_key: input.publicKey,
          revision: profile.revision + 1,
          updated_at: input.now,
        };
      }

      this.publicProfiles.set(ownerSessionId, profile);
      const displayName = session.displayName;
      if (!displayName) throw new DatabaseConflictError("PUBLIC_PROFILE_NAME_REQUIRED");
      this.publicProfileReceipts.set(receiptKey, {
        ownerSessionId,
        requestId: input.requestId,
        payloadKey,
        profile: { ...profile },
        displayName,
      });
      return { profile: { ...profile }, display_name: displayName, deduplicated: false };
    });
  }

  async findDailyResult(sessionId: string, dateKey: string) {
    return this.results.find(
      (row) => row.session_id === sessionId && row.mode === "daily" && row.date_key === dateKey,
    );
  }

  async findArchiveResult(sessionId: string, dateKey: string) {
    return this.results.find(
      (row) => row.session_id === sessionId && row.mode === "archive" && row.date_key === dateKey,
    );
  }

  async listArchiveResultSummaries(sessionId: string) {
    return this.results
      .filter((row) => row.session_id === sessionId && row.mode === "archive" && row.date_key !== null)
      .sort((left, right) => (right.date_key as string).localeCompare(left.date_key as string))
      .map((row) => ({ id: row.id, date_key: row.date_key!, created_at: row.created_at }));
  }

  async findResultById(resultId: number) {
    return this.results.find((row) => row.id === resultId);
  }

  async countRecentResults(sessionId: string, since: number) {
    return this.results.filter((row) => row.session_id === sessionId && row.created_at >= since).length;
  }

  async insertResult(result: ResultInsert) {
    assertFlagModelProvenancePair(
      result.flag_model_version,
      result.canonical_asset_hash,
    );
    assertPackContentVersion(result.pack_content_version);
    const gradeSnapshot = resolveResultGradeSnapshot(
      result.score,
      result.grade_label,
      result.grade_config_version,
    );
    if (
      (result.mode === "daily" || result.mode === "archive") &&
      this.results.some(
        (row) =>
          row.session_id === result.session_id &&
          row.mode === result.mode &&
          row.date_key === result.date_key,
      )
    ) {
      throw new Error("A result already exists for this session, mode, and date.");
    }
    const row: ResultRow = {
      ...result,
      drawing_timeline: result.drawing_timeline ?? null,
      pack_key: result.pack_key ?? null,
      pack_position: result.pack_position ?? null,
      flag_model_version: result.flag_model_version ?? null,
      grade_label: gradeSnapshot.label,
      grade_config_version: gradeSnapshot.version,
      canonical_asset_hash: result.canonical_asset_hash ?? null,
      pack_content_version: result.pack_content_version ?? null,
      gallery_hidden_at: null,
      bounty_result_key: result.bounty_result_key ?? null,
      bounty_board_id: result.bounty_board_id ?? null,
      bounty_target_key: result.bounty_target_key ?? null,
      bounty_rules_version: result.bounty_rules_version ?? null,
      bounty_board_content_hash: result.bounty_board_content_hash ?? null,
      bounty_flag_catalog_version: result.bounty_flag_catalog_version ?? null,
      bounty_scoring_version: result.bounty_scoring_version ?? null,
      bounty_grade_rules_version: result.bounty_grade_rules_version ?? null,
      id: this.nextResultId++,
    };
    this.results.push(row);
    const session = this.sessions.get(result.session_id);
    if (session && result.mode !== "challenge" && result.mode !== "bounty") {
      session.galleryRevision += 1;
    }
    return row;
  }

  async materializeBountyBoard(input: BountyBoardRecord) {
    return this.withBountyMutation(async () => {
      assertBountyBoardRecord(input);
      const existing = this.bountyBoards.get(input.board.date_key);
      if (existing) {
        if (
          JSON.stringify(bountyBoardFrozenProjection(existing)) !==
          JSON.stringify(bountyBoardFrozenProjection(input))
        ) {
          throw new BountyDatabaseError("BOUNTY_BOARD_UNAVAILABLE");
        }
        return cloneBountyBoardRecord(existing);
      }
      if (
        [...this.bountyBoards.values()].some(
          (record) =>
            record.board.id === input.board.id ||
            record.board.content_hash === input.board.content_hash,
        )
      ) {
        throw new BountyDatabaseError("BOUNTY_BOARD_UNAVAILABLE");
      }
      const stored = cloneBountyBoardRecord(input);
      this.bountyBoards.set(stored.board.date_key, stored);
      return cloneBountyBoardRecord(stored);
    });
  }

  async findBountyBoard(dateKey: string) {
    if (!DATE_KEY_PATTERN.test(dateKey)) {
      throw new DatabaseValidationError("The Daily Bounty date key is invalid.");
    }
    const record = this.bountyBoards.get(dateKey);
    return record ? cloneBountyBoardRecord(record) : undefined;
  }

  async insertBountyResult(input: Parameters<VexleDatabase["insertBountyResult"]>[0]) {
    return this.withBountyMutation(async () => {
      assertBountyMutationIdentity(input.sessionId, input.resultKey);
      if (!DATE_KEY_PATTERN.test(input.dateKey) || !input.targetKey) {
        throw new DatabaseValidationError("The Daily Bounty result identity is invalid.");
      }
      const ownerId = await this.resolveSessionId(input.sessionId);
      const existing = this.results.find((row) => row.bounty_result_key === input.resultKey);
      if (existing) {
        if (
          existing.session_id === ownerId &&
          existing.date_key === input.dateKey &&
          existing.bounty_target_key === input.targetKey
        ) {
          return { ...existing };
        }
        throw new BountyDatabaseError("IDEMPOTENCY_CONFLICT");
      }
      const boardRecord = this.bountyBoards.get(input.dateKey);
      if (!boardRecord) throw new BountyDatabaseError("BOUNTY_BOARD_UNAVAILABLE");
      assertBountyBoardRecord(boardRecord);
      if (input.now < boardRecord.board.starts_at || input.now >= boardRecord.board.ends_at) {
        throw new BountyDatabaseError("BOUNTY_BOARD_EXPIRED");
      }
      const daily = this.results.find(
        (row) =>
          row.session_id === ownerId &&
          row.mode === "daily" &&
          row.date_key === input.dateKey,
      );
      if (!daily) throw new BountyDatabaseError("DAILY_DRAW_REQUIRED");
      const target = boardRecord.targets.find((candidate) => candidate.target_key === input.targetKey);
      if (!target) throw new BountyDatabaseError("BOUNTY_NOT_FOUND");
      if ([...this.bountyClaims.values()].some(
        (claim) =>
          claim.owner_id === ownerId &&
          claim.board_id === boardRecord.board.id &&
          claim.target_key === target.target_key,
      )) {
        throw new BountyDatabaseError("BOUNTY_TARGET_ALREADY_CLAIMED");
      }
      if (
        input.result.mode !== "bounty" ||
        input.result.date_key !== input.dateKey ||
        input.result.pack_key !== null ||
        input.result.pack_position !== null ||
        input.result.flag_code !== target.flag_code ||
        input.result.flag_model_version !== target.model_version ||
        input.result.canonical_asset_hash !== target.model_hash ||
        input.result.algorithm_version !== target.scoring_version
      ) {
        throw new BountyDatabaseError("BOUNTY_RESULT_INELIGIBLE");
      }
      return this.insertResult({
        ...input.result,
        session_id: ownerId,
        bounty_result_key: input.resultKey,
        bounty_board_id: boardRecord.board.id,
        bounty_target_key: target.target_key,
        bounty_rules_version: boardRecord.board.rules_version,
        bounty_board_content_hash: boardRecord.board.content_hash,
        bounty_flag_catalog_version: target.flag_catalog_version,
        bounty_scoring_version: target.scoring_version,
        bounty_grade_rules_version: target.grade_rules_version,
      });
    });
  }

  async findBountyResultByKey(sessionId: string, resultKey: string) {
    assertBountyMutationIdentity(sessionId, resultKey);
    const ownerId = await this.resolveSessionId(sessionId);
    const row = this.results.find(
      (result) =>
        result.session_id === ownerId &&
        result.mode === "bounty" &&
        result.bounty_result_key === resultKey,
    );
    return row ? { ...row } : undefined;
  }

  async listBountyResults(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    return this.results
      .filter(
        (result) =>
          result.session_id === ownerId &&
          result.mode === "bounty" &&
          result.bounty_board_id === boardId,
      )
      .sort((left, right) => right.created_at - left.created_at || right.id - left.id)
      .map((result) => ({ ...result }));
  }

  async listBountyClaims(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    return [...this.bountyClaims.values()]
      .filter((claim) => claim.owner_id === ownerId && claim.board_id === boardId)
      .sort((left, right) => left.claimed_at - right.claimed_at || left.id.localeCompare(right.id))
      .map((claim) => ({ ...claim }));
  }

  async findBountyReward(sessionId: string, boardId: string) {
    assertBountyMutationIdentity(sessionId, boardId);
    const ownerId = await this.resolveSessionId(sessionId);
    const reward = [...this.bountyRewards.values()].find(
      (row) => row.owner_id === ownerId && row.board_id === boardId,
    );
    return reward ? { ...reward } : undefined;
  }

  async claimBountyTarget(input: Parameters<VexleDatabase["claimBountyTarget"]>[0]) {
    return this.withBountyMutation(async () => {
      assertBountyMutationIdentity(
        input.sessionId,
        input.resultKey,
        input.requestId,
        input.claimId,
        input.starterGrantId,
      );
      if (
        !DATE_KEY_PATTERN.test(input.dateKey) ||
        !input.targetKey ||
        !input.requestDigest ||
        input.requestDigest.length > 256 ||
        !Number.isInteger(input.rollBasisPoints) ||
        input.rollBasisPoints < 0 ||
        input.rollBasisPoints > 9_999
      ) {
        throw new DatabaseValidationError("The Daily Bounty claim is invalid.");
      }
      const ownerId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.bountyReceiptKey(ownerId, input.requestId);
      const receipt = this.bountyIdempotencyReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== "claim_target" || receipt.requestDigest !== input.requestDigest) {
          throw new BountyDatabaseError("IDEMPOTENCY_CONFLICT");
        }
        const saved = this.cloneBountyClaimRecord(
          receipt.response as BountyTargetClaimRecord,
        );
        saved.deduplicated = true;
        return saved;
      }
      const boardRecord = this.bountyBoards.get(input.dateKey);
      if (!boardRecord) throw new BountyDatabaseError("BOUNTY_BOARD_UNAVAILABLE");
      if (input.now < boardRecord.board.starts_at || input.now >= boardRecord.board.ends_at) {
        throw new BountyDatabaseError("BOUNTY_BOARD_EXPIRED");
      }
      if (!this.results.some(
        (result) =>
          result.session_id === ownerId &&
          result.mode === "daily" &&
          result.date_key === input.dateKey,
      )) {
        throw new BountyDatabaseError("DAILY_DRAW_REQUIRED");
      }
      const target = boardRecord.targets.find((candidate) => candidate.target_key === input.targetKey);
      if (!target) throw new BountyDatabaseError("BOUNTY_NOT_FOUND");
      const result = this.results.find(
        (candidate) =>
          candidate.session_id === ownerId &&
          candidate.bounty_result_key === input.resultKey,
      );
      if (
        !result ||
        result.mode !== "bounty" ||
        result.bounty_board_id !== boardRecord.board.id ||
        result.bounty_target_key !== target.target_key ||
        result.bounty_rules_version !== boardRecord.board.rules_version ||
        result.bounty_board_content_hash !== boardRecord.board.content_hash ||
        result.bounty_flag_catalog_version !== target.flag_catalog_version ||
        result.flag_model_version !== target.model_version ||
        result.canonical_asset_hash !== target.model_hash ||
        result.bounty_scoring_version !== target.scoring_version ||
        result.bounty_grade_rules_version !== target.grade_rules_version
      ) {
        throw new BountyDatabaseError("BOUNTY_RESULT_INELIGIBLE");
      }
      if (result.score < boardRecord.board.threshold) {
        throw new BountyDatabaseError("BOUNTY_SCORE_TOO_LOW");
      }
      const targetClaim = [...this.bountyClaims.values()].find(
        (claim) =>
          claim.owner_id === ownerId &&
          claim.board_id === boardRecord.board.id &&
          claim.target_key === target.target_key,
      );
      if (targetClaim) {
        if (targetClaim.result_id !== result.id) {
          throw new BountyDatabaseError("BOUNTY_TARGET_ALREADY_CLAIMED");
        }
        const existingAward = await this.findGrowthAward(ownerId, targetClaim.growth_source_key);
        if (!existingAward) throw new Error("The Daily Bounty Growth event is missing.");
        const response: BountyTargetClaimRecord = {
          claim: { ...targetClaim },
          award: existingAward,
          deduplicated: true,
        };
        this.bountyIdempotencyReceipts.set(receiptKey, {
          ownerId,
          requestId: input.requestId,
          action: "claim_target",
          requestDigest: input.requestDigest,
          response: this.cloneBountyClaimRecord(response),
        });
        return response;
      }
      if ([...this.bountyClaims.values()].some((claim) => claim.result_id === result.id)) {
        throw new BountyDatabaseError("BOUNTY_RESULT_ALREADY_CLAIMED");
      }
      const claimedCount = [...this.bountyClaims.values()].filter(
        (claim) => claim.owner_id === ownerId && claim.board_id === boardRecord.board.id,
      ).length;
      const stepsAwarded = claimedCount === 2 ? 3 : 1;
      const sourceKey = `bounty:${boardRecord.board.rules_version}:${ownerId}:${boardRecord.board.id}:${target.target_key}`;
      const award = await this.awardGrowthSteps({
        sessionId: ownerId,
        sourceKey,
        sourceType: "bounty",
        mode: "bounty",
        dateKey: input.dateKey,
        requestedSteps: stepsAwarded,
        reason: "counted",
        rollBasisPoints: input.rollBasisPoints,
        candidateKeys: [...input.candidateKeys],
        claimId: input.claimId,
        starterGrantId: input.starterGrantId,
        starterPackKey: input.starterPackKey,
        now: input.now,
      });
      if (!award.counted || award.awarded_steps !== stepsAwarded) {
        throw new Error("The Daily Bounty Growth decision was not committed.");
      }
      const event = this.growthEvents.get(sourceKey);
      if (!event) throw new Error("The Daily Bounty Growth event is missing.");
      const claim: BountyClaimRow = {
        id: input.claimId,
        owner_id: ownerId,
        board_id: boardRecord.board.id,
        target_key: target.target_key,
        result_id: result.id,
        result_key: input.resultKey,
        request_id: input.requestId,
        request_digest: input.requestDigest,
        steps_awarded: stepsAwarded,
        growth_source_key: sourceKey,
        growth_event_id: event.eventId,
        claimed_at: input.now,
      };
      this.bountyClaims.set(claim.id, claim);
      const response: BountyTargetClaimRecord = {
        claim: { ...claim },
        award,
        deduplicated: false,
      };
      this.bountyIdempotencyReceipts.set(receiptKey, {
        ownerId,
        requestId: input.requestId,
        action: "claim_target",
        requestDigest: input.requestDigest,
        response: this.cloneBountyClaimRecord(response),
      });
      return this.cloneBountyClaimRecord(response);
    });
  }

  async claimBountyReward(input: Parameters<VexleDatabase["claimBountyReward"]>[0]) {
    return this.withBountyMutation(async () => {
      assertBountyMutationIdentity(
        input.sessionId,
        input.requestId,
        input.rewardId,
        ...(input.grantId ? [input.grantId] : []),
      );
      if (!DATE_KEY_PATTERN.test(input.dateKey) || !input.requestDigest) {
        throw new DatabaseValidationError("The Daily Bounty reward claim is invalid.");
      }
      const ownerId = await this.resolveSessionId(input.sessionId);
      const receiptKey = this.bountyReceiptKey(ownerId, input.requestId);
      const receipt = this.bountyIdempotencyReceipts.get(receiptKey);
      if (receipt) {
        if (receipt.action !== "claim_reward" || receipt.requestDigest !== input.requestDigest) {
          throw new BountyDatabaseError("IDEMPOTENCY_CONFLICT");
        }
        const saved = this.cloneBountyRewardRecord(
          receipt.response as BountyRewardClaimRecord,
        );
        saved.deduplicated = true;
        return saved;
      }
      const boardRecord = this.bountyBoards.get(input.dateKey);
      if (!boardRecord) throw new BountyDatabaseError("BOUNTY_BOARD_UNAVAILABLE");
      if (input.now < boardRecord.board.starts_at || input.now >= boardRecord.board.ends_at) {
        throw new BountyDatabaseError("BOUNTY_BOARD_EXPIRED");
      }
      if (!this.results.some(
        (result) =>
          result.session_id === ownerId &&
          result.mode === "daily" &&
          result.date_key === input.dateKey,
      )) {
        throw new BountyDatabaseError("DAILY_DRAW_REQUIRED");
      }
      const claims = [...this.bountyClaims.values()].filter(
        (claim) => claim.owner_id === ownerId && claim.board_id === boardRecord.board.id,
      );
      if (new Set(claims.map((claim) => claim.target_key)).size !== 3) {
        throw new BountyDatabaseError("BOUNTY_REWARD_NOT_READY");
      }
      const existing = [...this.bountyRewards.values()].find(
        (reward) => reward.owner_id === ownerId && reward.board_id === boardRecord.board.id,
      );
      const selectedPackKey = input.selection.kind === "pack" ? input.selection.packKey : null;
      if (existing) {
        if (
          (existing.status === "pack_granted" && existing.pack_key !== selectedPackKey) ||
          (existing.status === "all_owned" && input.selection.kind !== "all_owned")
        ) {
          throw new BountyDatabaseError("BOUNTY_REWARD_ALREADY_CLAIMED");
        }
        const existingGrant = [...this.accessGrants.values()].find(
          (grant) => grant.source_type === "bounty" && grant.source_key === `bounty-reward:${existing.id}`,
        );
        const response: BountyRewardClaimRecord = {
          reward: { ...existing },
          grant: existingGrant ? { ...existingGrant } : null,
          deduplicated: true,
        };
        this.bountyIdempotencyReceipts.set(receiptKey, {
          ownerId,
          requestId: input.requestId,
          action: "claim_reward",
          requestDigest: input.requestDigest,
          response: this.cloneBountyRewardRecord(response),
        });
        return response;
      }
      const distinctPackKeys = new Set(input.eligiblePacks.map((pack) => pack.packKey));
      if (distinctPackKeys.size !== input.eligiblePacks.length) {
        throw new DatabaseValidationError("Daily Bounty reward choices must be unique.");
      }
      const eligible = input.eligiblePacks.filter(
        (pack) => !this.findPermanentAccessGrant(ownerId, pack.packKey),
      );
      let selected: BountyPackEligibility | undefined;
      if (input.selection.kind === "pack") {
        if (!input.grantId) throw new DatabaseValidationError("A Pack reward requires a grant id.");
        const selectedPackKey = input.selection.packKey;
        selected = eligible.find((pack) => pack.packKey === selectedPackKey);
        if (!selected) throw new BountyDatabaseError("BOUNTY_PACK_NOT_ELIGIBLE");
      } else if (eligible.length > 0) {
        throw new BountyDatabaseError("BOUNTY_ALL_OWNED_MISMATCH");
      }
      const reward: BountyRewardRow = {
        id: input.rewardId,
        owner_id: ownerId,
        board_id: boardRecord.board.id,
        request_id: input.requestId,
        request_digest: input.requestDigest,
        status: selected ? "pack_granted" : "all_owned",
        pack_key: selected?.packKey ?? null,
        pack_content_version: selected?.contentVersion ?? null,
        starts_at: selected ? input.now : null,
        ends_at: selected ? boardRecord.board.ends_at : null,
        completed_at: input.now,
      };
      let grant: AccessGrantRow | null = null;
      if (selected) {
        grant = {
          id: input.grantId!,
          session_id: ownerId,
          entitlement_type: "growth_pack",
          entitlement_key: selected.packKey,
          source_type: "bounty",
          source_key: `bounty-reward:${reward.id}`,
          granted_at: input.now,
          ends_at: boardRecord.board.ends_at,
          revoked_at: null,
        };
        this.accessGrants.set(grant.id, grant);
      }
      this.bountyRewards.set(reward.id, reward);
      const response: BountyRewardClaimRecord = {
        reward: { ...reward },
        grant: grant ? { ...grant } : null,
        deduplicated: false,
      };
      this.bountyIdempotencyReceipts.set(receiptKey, {
        ownerId,
        requestId: input.requestId,
        action: "claim_reward",
        requestDigest: input.requestDigest,
        response: this.cloneBountyRewardRecord(response),
      });
      return response;
    });
  }

  async createDrawChallenge(input: Parameters<VexleDatabase["createDrawChallenge"]>[0]) {
    return this.withDrawChallengeMutation(() => this.createDrawChallengeUnlocked(input));
  }

  private async createDrawChallengeUnlocked(input: Parameters<VexleDatabase["createDrawChallenge"]>[0]) {
    const creatorSessionId = await this.resolveSessionId(input.creatorSessionId);
    const rateWindowStartsAt = input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS;
    const maxCreates = input.maxCreates ?? DRAW_CHALLENGE_MAX_CREATES;
    const existing = [...this.drawChallenges.values()].find(
      (challenge) =>
        challenge.creator_session_id === creatorSessionId &&
        challenge.request_id === input.requestId,
    );
    if (existing) {
      if (existing.source_result_id !== input.sourceResultId) {
        throw new DatabaseConflictError("CHALLENGE_REQUEST_CONFLICT");
      }
      return { record: this.drawChallengeRecord(existing), deduplicated: true };
    }
    if (
      this.drawChallenges.has(input.id) ||
      this.drawChallengeEntries.has(input.creatorEntryId) ||
      this.findStoredDrawChallengeByTokenHash(input.tokenHash)
    ) {
      throw new DatabaseConflictError("CHALLENGE_REQUEST_CONFLICT");
    }
    const source = this.results.find((result) => result.id === input.sourceResultId);
    if (
      !source ||
      (await this.resolveSessionId(source.session_id)) !== creatorSessionId ||
      (source.mode !== "daily" && source.mode !== "practice")
    ) {
      throw new DatabaseConflictError("CHALLENGE_SOURCE_NOT_FOUND");
    }
    if (!source.flag_model_version || !source.canonical_asset_hash) {
      throw new DatabaseConflictError("CHALLENGE_SOURCE_UNVERSIONED");
    }
    if (
      input.rulesVersion !== "draw-challenge-v1" ||
      !/^grade-table-v[1-9][0-9]*$/.test(input.gradeConfigVersion) ||
      !DRAW_CHALLENGE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
      !input.requestId ||
      !Number.isSafeInteger(input.now) ||
      !Number.isSafeInteger(input.expiresAt) ||
      !Number.isSafeInteger(rateWindowStartsAt) ||
      !Number.isSafeInteger(maxCreates) ||
      maxCreates <= 0 ||
      rateWindowStartsAt > input.now ||
      input.expiresAt <= input.now ||
      input.expiresAt > input.now + DRAW_CHALLENGE_TTL_MS
    ) {
      throw new DatabaseValidationError("The Challenge creation request is invalid.");
    }
    if (
      (source.mode === "daily" && source.date_key === null) ||
      (source.mode === "practice" && source.date_key !== null) ||
      source.pack_key !== null ||
      source.pack_position !== null
    ) {
      throw new DatabaseConflictError("CHALLENGE_SOURCE_INVALID");
    }
    const recentCreates = [...this.drawChallenges.values()].filter(
      (candidate) =>
        candidate.creator_session_id === creatorSessionId &&
        candidate.created_at >= rateWindowStartsAt,
    ).length;
    if (recentCreates >= maxCreates) {
      throw new DatabaseConflictError("CHALLENGE_RATE_LIMITED");
    }
    const challenge: DrawChallengeRow = {
      id: input.id,
      token_hash: input.tokenHash,
      challenge_kind: "source",
      parent_challenge_id: null,
      intended_opponent_session_id: null,
      creator_session_id: creatorSessionId,
      request_id: input.requestId,
      source_result_id: source.id,
      source_mode: source.mode,
      source_date_key: source.date_key,
      flag_code: source.flag_code,
      flag_model_version: source.flag_model_version,
      canonical_asset_hash: source.canonical_asset_hash,
      algorithm_version: source.algorithm_version,
      grade_config_version: input.gradeConfigVersion,
      rules_version: input.rulesVersion,
      status: "open",
      cancel_reason: null,
      cancel_request_id: null,
      created_at: input.now,
      expires_at: input.expiresAt,
      accepted_at: null,
      completed_at: null,
      cancelled_at: null,
    };
    const creatorEntry: DrawChallengeEntryRow = {
      id: input.creatorEntryId,
      challenge_id: challenge.id,
      session_id: creatorSessionId,
      role: "creator",
      result_id: source.id,
      result_mode: source.mode,
      submission_request_id: null,
      accepted_at: input.now,
      completed_at: source.created_at,
    };
    this.drawChallenges.set(challenge.id, challenge);
    this.drawChallengeEntries.set(creatorEntry.id, creatorEntry);
    return { record: this.drawChallengeRecord(challenge), deduplicated: false };
  }

  async createDrawChallengeRematch(input: Parameters<VexleDatabase["createDrawChallengeRematch"]>[0]) {
    return this.withDrawChallengeMutation(() => this.createDrawChallengeRematchUnlocked(input));
  }

  private async createDrawChallengeRematchUnlocked(
    input: Parameters<VexleDatabase["createDrawChallengeRematch"]>[0],
  ) {
    const creatorSessionId = await this.resolveSessionId(input.creatorSessionId);
    const parent = this.findStoredDrawChallengeByTokenHash(input.parentTokenHash);
    if (!parent) throw new DatabaseConflictError("CHALLENGE_PARENT_NOT_FOUND");
    const parentRecord = this.drawChallengeRecord(parent);
    if (
      parent.status !== "completed" ||
      parent.cancel_reason !== null ||
      !parentRecord.creatorResult ||
      !parentRecord.opponentEntry ||
      !parentRecord.opponentResult
    ) {
      throw new DatabaseConflictError("CHALLENGE_PARENT_INCOMPLETE");
    }
    const parentCreatorId = await this.resolveSessionId(parentRecord.creatorEntry.session_id);
    const parentOpponentId = await this.resolveSessionId(parentRecord.opponentEntry.session_id);
    if (parentCreatorId === parentOpponentId) {
      throw new DatabaseConflictError("CHALLENGE_SELF_ACCEPT");
    }
    const intendedOpponentSessionId = creatorSessionId === parentCreatorId
      ? parentOpponentId
      : creatorSessionId === parentOpponentId
        ? parentCreatorId
        : null;
    if (!intendedOpponentSessionId) {
      throw new DatabaseConflictError("CHALLENGE_PARENT_FORBIDDEN");
    }

    const requestMatch = [...this.drawChallenges.values()].find(
      (challenge) =>
        challenge.creator_session_id === creatorSessionId &&
        challenge.request_id === input.requestId,
    );
    if (requestMatch) {
      if (requestMatch.parent_challenge_id !== parent.id) {
        throw new DatabaseConflictError("CHALLENGE_REQUEST_CONFLICT");
      }
      return { record: this.drawChallengeRecord(requestMatch), deduplicated: true };
    }

    const existingChild = [...this.drawChallenges.values()].find(
      (challenge) =>
        challenge.challenge_kind === "rematch" &&
        challenge.parent_challenge_id === parent.id &&
        challenge.status !== "cancelled",
    );
    if (existingChild) {
      if (
        existingChild.status !== "completed" &&
        existingChild.expires_at <= input.now
      ) {
        // Defer the replacement transition until every new-row check has passed.
      } else {
        return { record: this.drawChallengeRecord(existingChild), deduplicated: true };
      }
    }

    const rateWindowStartsAt = input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS;
    const maxCreates = input.maxCreates ?? DRAW_CHALLENGE_MAX_CREATES;
    if (
      input.rulesVersion !== "draw-challenge-rematch-v1" ||
      !DRAW_CHALLENGE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
      !input.requestId ||
      !Number.isSafeInteger(input.now) ||
      !Number.isSafeInteger(input.expiresAt) ||
      !Number.isSafeInteger(rateWindowStartsAt) ||
      !Number.isSafeInteger(maxCreates) ||
      maxCreates <= 0 ||
      rateWindowStartsAt > input.now ||
      input.expiresAt <= input.now ||
      input.expiresAt > input.now + DRAW_CHALLENGE_TTL_MS
    ) {
      throw new DatabaseValidationError("The Rematch creation request is invalid.");
    }
    if (
      this.drawChallenges.has(input.id) ||
      this.drawChallengeEntries.has(input.creatorEntryId) ||
      this.findStoredDrawChallengeByTokenHash(input.tokenHash)
    ) {
      throw new DatabaseConflictError("CHALLENGE_REQUEST_CONFLICT");
    }
    const recentCreates = [...this.drawChallenges.values()].filter(
      (candidate) =>
        candidate.creator_session_id === creatorSessionId &&
        candidate.created_at >= rateWindowStartsAt,
    ).length;
    if (recentCreates >= maxCreates) {
      throw new DatabaseConflictError("CHALLENGE_RATE_LIMITED");
    }

    let root = parent;
    const ancestorIds = new Set<string>();
    while (root.parent_challenge_id !== null) {
      if (ancestorIds.has(root.id) || ancestorIds.size >= DRAW_CHALLENGE_CHAIN_MAX_RECORDS) {
        throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
      }
      ancestorIds.add(root.id);
      const next = this.drawChallenges.get(root.parent_challenge_id);
      if (!next) throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
      root = next;
    }
    if (root.challenge_kind !== "source") {
      throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
    }
    const pendingChainIds = [root.id];
    const chainIds = new Set<string>();
    while (pendingChainIds.length > 0 && chainIds.size < DRAW_CHALLENGE_CHAIN_MAX_RECORDS) {
      const challengeId = pendingChainIds.shift()!;
      if (chainIds.has(challengeId)) {
        throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
      }
      chainIds.add(challengeId);
      for (const candidate of this.drawChallenges.values()) {
        if (candidate.parent_challenge_id === challengeId) pendingChainIds.push(candidate.id);
      }
    }
    if (chainIds.size >= DRAW_CHALLENGE_CHAIN_MAX_RECORDS) {
      throw new DatabaseConflictError("CHALLENGE_CHAIN_LIMIT");
    }
    if (existingChild) {
      existingChild.status = "cancelled";
      existingChild.cancel_reason = "expired_replaced";
      existingChild.cancelled_at = input.now;
    }
    const challenge: DrawChallengeRow = {
      id: input.id,
      token_hash: input.tokenHash,
      challenge_kind: "rematch",
      parent_challenge_id: parent.id,
      intended_opponent_session_id: intendedOpponentSessionId,
      creator_session_id: creatorSessionId,
      request_id: input.requestId,
      source_result_id: parent.source_result_id,
      source_mode: parent.source_mode,
      source_date_key: parent.source_date_key,
      flag_code: parent.flag_code,
      flag_model_version: parent.flag_model_version,
      canonical_asset_hash: parent.canonical_asset_hash,
      algorithm_version: parent.algorithm_version,
      grade_config_version: parent.grade_config_version,
      rules_version: input.rulesVersion,
      status: "open",
      cancel_reason: null,
      cancel_request_id: null,
      created_at: input.now,
      expires_at: input.expiresAt,
      accepted_at: null,
      completed_at: null,
      cancelled_at: null,
    };
    const creatorEntry: DrawChallengeEntryRow = {
      id: input.creatorEntryId,
      challenge_id: challenge.id,
      session_id: creatorSessionId,
      role: "creator",
      result_id: null,
      result_mode: null,
      submission_request_id: null,
      accepted_at: input.now,
      completed_at: null,
    };
    this.drawChallenges.set(challenge.id, challenge);
    this.drawChallengeEntries.set(creatorEntry.id, creatorEntry);
    return { record: this.drawChallengeRecord(challenge), deduplicated: false };
  }

  async findDrawChallengeByTokenHash(tokenHash: string) {
    const challenge = this.findStoredDrawChallengeByTokenHash(tokenHash);
    return challenge ? this.drawChallengeRecord(challenge) : undefined;
  }

  async listDrawChallengeChain(input: Parameters<VexleDatabase["listDrawChallengeChain"]>[0]) {
    return this.withDrawChallengeMutation(async () => {
      const maxRecords = input.maxRecords ?? DRAW_CHALLENGE_CHAIN_MAX_RECORDS;
      if (
        !DRAW_CHALLENGE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
        !Number.isSafeInteger(maxRecords) ||
        maxRecords < 1 ||
        maxRecords > DRAW_CHALLENGE_CHAIN_MAX_RECORDS
      ) {
        throw new DatabaseValidationError("The Challenge chain request is invalid.");
      }
      const ownerSessionId = await this.resolveSessionId(input.sessionId);
      const current = this.findStoredDrawChallengeByTokenHash(input.tokenHash);
      if (!current || !this.isDrawChallengeParticipant(current, ownerSessionId)) {
        throw new DatabaseConflictError("CHALLENGE_NOT_FOUND");
      }

      const ancestors = new Set<string>();
      let root = current;
      while (true) {
        if (ancestors.has(root.id) || ancestors.size >= maxRecords) {
          throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
        }
        ancestors.add(root.id);
        if (root.parent_challenge_id === null) break;
        const parent = this.drawChallenges.get(root.parent_challenge_id);
        if (!parent) throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
        root = parent;
      }
      if (root.challenge_kind !== "source") {
        throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
      }

      const pending = [root];
      const visited = new Set<string>();
      const chain: DrawChallengeRow[] = [];
      while (pending.length > 0) {
        const challenge = pending.shift()!;
        if (visited.has(challenge.id)) {
          throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
        }
        visited.add(challenge.id);
        chain.push(challenge);
        if (chain.length > maxRecords) {
          throw new DatabaseConflictError("CHALLENGE_CHAIN_INVALID");
        }
        const children = [...this.drawChallenges.values()]
          .filter((candidate) => candidate.parent_challenge_id === challenge.id)
          .sort(
            (left, right) =>
              left.created_at - right.created_at || left.id.localeCompare(right.id),
          );
        pending.push(...children);
      }
      return chain
        .sort(
          (left, right) =>
            left.created_at - right.created_at || left.id.localeCompare(right.id),
        )
        .map((challenge) => this.drawChallengeHistoryRecord(challenge));
    });
  }

  async cancelDrawChallenge(input: Parameters<VexleDatabase["cancelDrawChallenge"]>[0]) {
    return this.withDrawChallengeMutation(async () => {
      if (
        !DRAW_CHALLENGE_TOKEN_HASH_PATTERN.test(input.tokenHash) ||
        !UUID_PATTERN.test(input.requestId) ||
        !Number.isSafeInteger(input.now)
      ) {
        throw new DatabaseValidationError("The Challenge cancellation request is invalid.");
      }
      const ownerSessionId = await this.resolveSessionId(input.sessionId);
      const challenge = this.findStoredDrawChallengeByTokenHash(input.tokenHash);
      if (!challenge || !this.isDrawChallengeParticipant(challenge, ownerSessionId)) {
        throw new DatabaseConflictError("CHALLENGE_NOT_FOUND");
      }
      const requestOwner = [...this.drawChallenges.values()].find(
        (candidate) => candidate.cancel_request_id === input.requestId,
      );
      if (requestOwner && requestOwner.id !== challenge.id) {
        throw new DatabaseConflictError("CHALLENGE_CANCEL_REQUEST_ID_CONFLICT");
      }
      if (challenge.cancel_reason === "participant_cancelled") {
        return { record: this.drawChallengeRecord(challenge), deduplicated: true };
      }
      if (
        (challenge.status !== "open" && challenge.status !== "accepted") ||
        challenge.expires_at <= input.now
      ) {
        throw new DatabaseConflictError("CHALLENGE_NOT_CANCELLABLE");
      }
      challenge.status = "cancelled";
      challenge.cancel_reason = "participant_cancelled";
      challenge.cancel_request_id = input.requestId;
      challenge.cancelled_at = input.now;
      return { record: this.drawChallengeRecord(challenge), deduplicated: false };
    });
  }

  async findDrawChallengeByCreatorRequest(sessionId: string, requestId: string) {
    const creatorSessionId = await this.resolveSessionId(sessionId);
    const challenge = [...this.drawChallenges.values()].find(
      (candidate) =>
        candidate.creator_session_id === creatorSessionId &&
        candidate.request_id === requestId,
    );
    return challenge ? this.drawChallengeRecord(challenge) : undefined;
  }

  async countRecentDrawChallenges(sessionId: string, since: number) {
    const ownerSessionId = await this.resolveSessionId(sessionId);
    return [...this.drawChallenges.values()].filter(
      (challenge) =>
        challenge.creator_session_id === ownerSessionId && challenge.created_at >= since,
    ).length;
  }

  async acceptDrawChallenge(input: Parameters<VexleDatabase["acceptDrawChallenge"]>[0]) {
    return this.withDrawChallengeMutation(() => this.acceptDrawChallengeUnlocked(input));
  }

  private async acceptDrawChallengeUnlocked(input: Parameters<VexleDatabase["acceptDrawChallenge"]>[0]) {
    const challenge = this.findStoredDrawChallengeByTokenHash(input.tokenHash);
    if (!challenge) throw new DatabaseConflictError("CHALLENGE_NOT_FOUND");
    if (challenge.status === "cancelled") {
      throw new DatabaseConflictError("CHALLENGE_UNAVAILABLE");
    }
    const opponentSessionId = await this.resolveSessionId(input.sessionId);
    if (opponentSessionId === challenge.creator_session_id) {
      throw new DatabaseConflictError("CHALLENGE_SELF_ACCEPT");
    }
    if (
      challenge.challenge_kind === "rematch" &&
      challenge.intended_opponent_session_id !== opponentSessionId
    ) {
      throw new DatabaseConflictError("CHALLENGE_INTENDED_OPPONENT_ONLY");
    }
    const existingEntry = [...this.drawChallengeEntries.values()].find(
      (entry) => entry.challenge_id === challenge.id && entry.role === "opponent",
    );
    if (existingEntry) {
      if (existingEntry.session_id !== opponentSessionId) {
        throw new DatabaseConflictError("CHALLENGE_CLAIMED");
      }
      return { record: this.drawChallengeRecord(challenge), deduplicated: true };
    }
    if (challenge.expires_at <= input.now) {
      throw new DatabaseConflictError("CHALLENGE_EXPIRED");
    }
    if (this.drawChallengeEntries.has(input.opponentEntryId)) {
      throw new DatabaseConflictError("CHALLENGE_ACCEPT_CONFLICT");
    }
    const entry: DrawChallengeEntryRow = {
      id: input.opponentEntryId,
      challenge_id: challenge.id,
      session_id: opponentSessionId,
      role: "opponent",
      result_id: null,
      result_mode: null,
      submission_request_id: null,
      accepted_at: input.now,
      completed_at: null,
    };
    this.drawChallengeEntries.set(entry.id, entry);
    challenge.status = "accepted";
    challenge.accepted_at = input.now;
    return { record: this.drawChallengeRecord(challenge), deduplicated: false };
  }

  async completeDrawChallengeWithExistingResult(input: Parameters<VexleDatabase["completeDrawChallengeWithExistingResult"]>[0]) {
    return this.withDrawChallengeMutation(() => this.completeDrawChallengeWithExistingResultUnlocked(input));
  }

  private async completeDrawChallengeWithExistingResultUnlocked(input: Parameters<VexleDatabase["completeDrawChallengeWithExistingResult"]>[0]) {
    const challenge = this.findStoredDrawChallengeByTokenHash(input.tokenHash);
    if (!challenge) throw new DatabaseConflictError("CHALLENGE_NOT_FOUND");
    if (challenge.status === "cancelled") {
      throw new DatabaseConflictError("CHALLENGE_UNAVAILABLE");
    }
    if (challenge.challenge_kind !== "source") {
      throw new DatabaseConflictError("CHALLENGE_DAILY_RESULT_MISMATCH");
    }
    const ownerSessionId = await this.resolveSessionId(input.sessionId);
    const entry = [...this.drawChallengeEntries.values()].find(
      (candidate) =>
        candidate.challenge_id === challenge.id &&
        candidate.role === "opponent" &&
        candidate.session_id === ownerSessionId,
    );
    if (!entry) throw new DatabaseConflictError("CHALLENGE_NOT_ACCEPTED");
    if (entry.result_id !== null) {
      const result = this.results.find((candidate) => candidate.id === entry.result_id);
      if (!result) throw new Error("The completed Challenge result is missing.");
      return { record: this.drawChallengeRecord(challenge), result: { ...result }, deduplicated: true };
    }
    if (challenge.expires_at <= input.now) {
      throw new DatabaseConflictError("CHALLENGE_EXPIRED");
    }
    if (!input.submissionRequestId) {
      throw new DatabaseValidationError("The Challenge submission request is invalid.");
    }
    const result = this.results.find(
      (candidate) =>
        candidate.session_id === ownerSessionId &&
        candidate.mode === "daily" &&
        candidate.date_key === challenge.source_date_key,
    );
    if (!result) throw new DatabaseConflictError("CHALLENGE_DAILY_RESULT_NOT_FOUND");
    if (
      challenge.source_mode !== "daily" ||
      result.flag_code !== challenge.flag_code ||
      result.flag_model_version !== challenge.flag_model_version ||
      result.canonical_asset_hash !== challenge.canonical_asset_hash ||
      result.algorithm_version !== challenge.algorithm_version
    ) {
      throw new DatabaseConflictError("CHALLENGE_DAILY_RESULT_MISMATCH");
    }
    entry.result_id = result.id;
    entry.result_mode = "daily";
    entry.submission_request_id = input.submissionRequestId;
    entry.completed_at = input.now;
    challenge.status = "completed";
    challenge.completed_at = input.now;
    return { record: this.drawChallengeRecord(challenge), result: { ...result }, deduplicated: false };
  }

  async completeDrawChallengeWithNewResult(input: Parameters<VexleDatabase["completeDrawChallengeWithNewResult"]>[0]) {
    return this.withDrawChallengeMutation(() => this.completeDrawChallengeWithNewResultUnlocked(input));
  }

  private async completeDrawChallengeWithNewResultUnlocked(input: Parameters<VexleDatabase["completeDrawChallengeWithNewResult"]>[0]) {
    const challenge = this.findStoredDrawChallengeByTokenHash(input.tokenHash);
    if (!challenge) throw new DatabaseConflictError("CHALLENGE_NOT_FOUND");
    if (challenge.status === "cancelled") {
      throw new DatabaseConflictError("CHALLENGE_UNAVAILABLE");
    }
    const ownerSessionId = await this.resolveSessionId(input.sessionId);
    const entry = [...this.drawChallengeEntries.values()].find(
      (candidate) =>
        candidate.challenge_id === challenge.id &&
        (challenge.challenge_kind === "rematch" || candidate.role === "opponent") &&
        candidate.session_id === ownerSessionId,
    );
    if (!entry) throw new DatabaseConflictError("CHALLENGE_NOT_ACCEPTED");
    if (entry.result_id !== null) {
      const result = this.results.find((candidate) => candidate.id === entry.result_id);
      if (!result) throw new Error("The completed Challenge result is missing.");
      return { record: this.drawChallengeRecord(challenge), result: { ...result }, deduplicated: true };
    }
    if (challenge.expires_at <= input.now) {
      throw new DatabaseConflictError("CHALLENGE_EXPIRED");
    }
    if (!input.submissionRequestId) {
      throw new DatabaseValidationError("The Challenge submission request is invalid.");
    }
    const rateWindowStartsAt = input.rateWindowStartsAt ?? input.now - DRAW_CHALLENGE_RATE_WINDOW_MS;
    const maxResults = input.maxResults ?? DRAW_CHALLENGE_MAX_RESULTS;
    if (
      !Number.isSafeInteger(rateWindowStartsAt) ||
      !Number.isSafeInteger(maxResults) ||
      maxResults <= 0 ||
      rateWindowStartsAt > input.now
    ) {
      throw new DatabaseValidationError("The Challenge result rate window is invalid.");
    }
    const recentResults = this.results.filter(
      (candidate) =>
        candidate.session_id === ownerSessionId &&
        candidate.created_at >= rateWindowStartsAt,
    ).length;
    if (recentResults >= maxResults) {
      throw new DatabaseConflictError("CHALLENGE_RATE_LIMITED");
    }
    if (
      challenge.challenge_kind === "source" &&
      challenge.source_mode === "daily" &&
      challenge.source_date_key === new Date(input.now).toISOString().slice(0, 10)
    ) {
      throw new DatabaseConflictError("CHALLENGE_DAILY_REQUIRED");
    }
    if (
      input.result.mode !== "challenge" ||
      input.result.session_id !== ownerSessionId ||
      input.result.puzzle_id !== `challenge:${challenge.id}:${challenge.flag_code}` ||
      input.result.date_key !== null ||
      (input.result.pack_key ?? null) !== null ||
      (input.result.pack_position ?? null) !== null ||
      input.result.flag_code !== challenge.flag_code ||
      input.result.flag_model_version !== challenge.flag_model_version ||
      input.result.canonical_asset_hash !== challenge.canonical_asset_hash ||
      input.result.algorithm_version !== challenge.algorithm_version ||
      !input.result.drawing_png_base64 ||
      input.result.drawing_timeline?.version !== "drawing-timeline-v1"
    ) {
      throw new DatabaseConflictError("CHALLENGE_RESULT_MISMATCH");
    }
    const result = await this.insertResult({ ...input.result, created_at: input.now });
    entry.result_id = result.id;
    entry.result_mode = "challenge";
    entry.submission_request_id = input.submissionRequestId;
    entry.completed_at = input.now;
    const bothEntriesComplete = challenge.challenge_kind === "source" ||
      [...this.drawChallengeEntries.values()]
        .filter((candidate) => candidate.challenge_id === challenge.id)
        .filter((candidate) => candidate.result_id !== null)
        .length === 2;
    if (bothEntriesComplete) {
      challenge.status = "completed";
      challenge.completed_at = input.now;
    }
    return { record: this.drawChallengeRecord(challenge), result: { ...result }, deduplicated: false };
  }

  async findRecallRun(sessionId: string, runId: string) {
    const run = this.recallRuns.get(runId);
    return run?.session_id === sessionId ? { ...run } : undefined;
  }

  async findRecallRunById(runId: string) {
    const run = this.recallRuns.get(runId);
    return run ? { ...run } : undefined;
  }

  async findDailyRecallRun(sessionId: string, dateKey: string) {
    const run = [...this.recallRuns.values()].find(
      (item) =>
        item.session_id === sessionId && item.mode === "daily" && item.date_key === dateKey,
    );
    return run ? { ...run } : undefined;
  }

  async findArchiveRecallRun(sessionId: string, dateKey: string) {
    const run = [...this.recallRuns.values()].find(
      (item) =>
        item.session_id === sessionId && item.mode === "archive" && item.date_key === dateKey,
    );
    return run ? { ...run } : undefined;
  }

  async listArchiveRecallRunSummaries(sessionId: string) {
    return [...this.recallRuns.values()]
      .filter(
        (run) =>
          run.session_id === sessionId && run.mode === "archive" && run.date_key !== null,
      )
      .sort((left, right) => (right.date_key ?? "").localeCompare(left.date_key ?? ""))
      .map((run) => ({
        date_key: run.date_key as string,
        status: run.status,
        updated_at: run.updated_at,
      }));
  }

  async listRecallRankingRows(startsOn: string, endsOn: string) {
    return [...this.recallRuns.values()].flatMap((run) => {
      if (
        run.mode !== "daily" ||
        run.status !== "completed" ||
        run.completed_at === null ||
        run.date_key === null ||
        run.date_key < startsOn ||
        run.date_key > endsOn
      ) {
        return [];
      }
      const profile = this.sessions.get(run.session_id);
      return [{
        ...run,
        public_display_name: profile?.displayName ?? null,
        recall_ranking_visible: profile?.recallRankingVisible ?? false,
        equipped_sticker_pack_key: profile?.equippedStickerPackKey ?? null,
        equipped_sticker_flag_code: profile?.equippedStickerFlagCode ?? null,
      }];
    });
  }

  async listDailyRecallRunsForSessions(sessionIds: readonly string[]) {
    const sessionIdSet = new Set(sessionIds);
    return [...this.recallRuns.values()]
      .filter(
        (run) =>
          sessionIdSet.has(run.session_id) &&
          run.mode === "daily" &&
          run.status === "completed" &&
          run.completed_at !== null,
      )
      .map((run) => ({ ...run }));
  }

  async listRecallRoundsForRuns(runIds: readonly string[]) {
    const runIdSet = new Set(runIds);
    return this.recallRounds
      .filter((round) => runIdSet.has(round.run_id))
      .sort(
        (left, right) =>
          left.run_id.localeCompare(right.run_id) || left.round_index - right.round_index,
      )
      .map((round) => ({ ...round, template_choices: [...round.template_choices] }));
  }

  async insertRecallRun(run: RecallRunInsert, rounds: RecallRoundInsert[]) {
    assertPackContentVersion(run.pack_content_version);
    for (const round of rounds) {
      assertFlagModelProvenancePair(
        round.flag_model_version,
        round.canonical_asset_hash,
      );
    }
    if (
      this.recallRuns.has(run.id) ||
      ((run.mode === "daily" || run.mode === "archive") &&
      [...this.recallRuns.values()].some(
        (item) =>
          item.session_id === run.session_id &&
          item.mode === run.mode &&
          item.date_key === run.date_key,
      ))
    ) {
      throw new DatabaseConflictError("That Recall run already exists.");
    }
    const storedRun: RecallRunRow = {
      ...run,
      pack_content_version: run.pack_content_version ?? null,
    };
    this.recallRuns.set(run.id, storedRun);
    this.recallRounds.push(...rounds.map((round) => ({
      ...round,
      flag_model_version: round.flag_model_version ?? null,
      canonical_asset_hash: round.canonical_asset_hash ?? null,
    })));
    return { ...storedRun };
  }

  async updateRecallRun(sessionId: string, runId: string, patch: RecallRunPatch) {
    const run = this.recallRuns.get(runId);
    if (!run || run.session_id !== sessionId) throw new Error("Recall run does not exist.");
    Object.assign(run, patch);
    return { ...run };
  }

  async listRecallRounds(runId: string) {
    return this.recallRounds
      .filter((round) => round.run_id === runId)
      .sort((left, right) => left.round_index - right.round_index)
      .map((round) => ({ ...round, template_choices: [...round.template_choices] }));
  }

  async startRecallRound(
    runId: string,
    roundIndex: number,
    times: Pick<RecallRoundRow, "flash_started_at" | "flash_starts_at" | "flash_ends_at">,
  ) {
    const round = this.recallRounds.find(
      (item) => item.run_id === runId && item.round_index === roundIndex,
    );
    if (!round) throw new Error("Recall round does not exist.");
    if (round.flash_started_at === null) Object.assign(round, times);
    return { ...round, template_choices: [...round.template_choices] };
  }

  async selectRecallTemplate(runId: string, roundIndex: number, templateId: BuildTemplateId) {
    const round = this.recallRounds.find(
      (item) => item.run_id === runId && item.round_index === roundIndex,
    );
    if (!round) throw new Error("Recall round does not exist.");
    if (round.submitted_at === null) round.selected_template_id = templateId;
    return { ...round, template_choices: [...round.template_choices] };
  }

  async submitRecallRound(
    runId: string,
    roundIndex: number,
    patch: Pick<
      RecallRoundRow,
      | "colors_by_region"
      | "accuracy"
      | "memory_strength"
      | "base_points"
      | "final_points"
      | "response_ms"
      | "shape_correct"
      | "submitted_at"
    >,
  ) {
    const round = this.recallRounds.find(
      (item) => item.run_id === runId && item.round_index === roundIndex,
    );
    if (!round) throw new Error("Recall round does not exist.");
    if (round.submitted_at === null) Object.assign(round, patch);
    return { ...round, template_choices: [...round.template_choices] };
  }

  async listCompletedDailyRecallDates(sessionId: string) {
    return [...this.recallRuns.values()].flatMap((run) =>
      run.session_id === sessionId &&
      run.mode === "daily" &&
      run.status === "completed" &&
      run.date_key
        ? [run.date_key]
        : [],
    );
  }

  async getGrowthProgress(sessionId: string) {
    const progress = this.growthProgress.get(sessionId);
    return progress ? { ...progress } : undefined;
  }

  async awardGrowthSteps(input: {
    sessionId: string;
    sourceKey: string;
    sourceType: GrowthSourceType;
    mode: "daily" | "practice" | "bounty";
    dateKey: string;
    requestedSteps: number;
    reason: string;
    rollBasisPoints: number;
    candidateKeys: string[];
    claimId: string;
    starterGrantId: string;
    starterPackKey: string;
    now: number;
  }) {
    const existingEvent = this.growthEvents.get(input.sourceKey);
    if (existingEvent) {
      return {
        ...existingEvent,
        deduplicated: true,
        progress: { ...(this.growthProgress.get(input.sessionId) ?? existingEvent.progress) },
        claim: existingEvent.claim ? { ...existingEvent.claim } : null,
      };
    }
    const current = this.growthProgress.get(input.sessionId) ?? {
      session_id: input.sessionId,
      eligible_play_count: 0,
      total_growth_steps: 0,
      growth_steps_since_unlock: 0,
      counted_date_key: input.dateKey,
      practice_steps_today: 0,
      archive_play_remainder: 0,
      archive_keys: 0,
      starter_pack_granted: false,
      rule_version: "growth-v2",
      updated_at: input.now,
    };
    if (current.counted_date_key !== input.dateKey) {
      current.counted_date_key = input.dateKey;
      current.practice_steps_today = 0;
    }
    const maximumSteps = input.mode === "bounty" ? 3 : 2;
    let awardedSteps = Math.min(
      maximumSteps,
      Math.max(0, Math.floor(input.requestedSteps)),
    );
    let reason = input.reason;
    if (awardedSteps > 0 && input.mode === "practice") {
      awardedSteps = Math.min(awardedSteps, Math.max(0, 6 - current.practice_steps_today));
      if (awardedSteps === 0) reason = "practice_daily_cap";
    }
    const counted = awardedSteps > 0;
    let chanceBasisPoints: number | null = null;
    let rollBasisPoints: number | null = null;
    let unlockTriggered = false;
    let triggerReason: GrowthAwardRow["trigger_reason"] = null;
    let starterPackKey: string | null = null;
    let archiveKeysEarned = 0;
    let claim: GrowthClaimRow | null = null;
    if (counted) {
      current.eligible_play_count += 1;
      current.total_growth_steps += awardedSteps;
      current.growth_steps_since_unlock += awardedSteps;
      if (input.mode === "practice") current.practice_steps_today += awardedSteps;
      reason = "counted";

      current.archive_play_remainder += 1;
      if (current.archive_play_remainder >= 5) {
        archiveKeysEarned = Math.floor(current.archive_play_remainder / 5);
        current.archive_play_remainder %= 5;
        current.archive_keys += archiveKeysEarned;
      }

      if (!current.starter_pack_granted && current.total_growth_steps >= 6) {
        const grant: AccessGrantRow = {
          id: input.starterGrantId,
          session_id: input.sessionId,
          entitlement_type: "growth_pack",
          entitlement_key: input.starterPackKey,
          source_type: "progress_milestone",
          source_key: `${input.sourceKey}:starter`,
          granted_at: input.now,
          ends_at: null,
          revoked_at: null,
        };
        this.accessGrants.set(`${input.sessionId}:${input.starterPackKey}`, grant);
        current.starter_pack_granted = true;
        starterPackKey = input.starterPackKey;
      }

      chanceBasisPoints = current.growth_steps_since_unlock >= 12
        ? 10_000
        : 800 + 400 * Math.max(0, current.growth_steps_since_unlock - 1);
      if (current.growth_steps_since_unlock >= 12) {
        unlockTriggered = true;
        triggerReason = "guarantee";
      } else {
        rollBasisPoints = input.rollBasisPoints;
        unlockTriggered = input.rollBasisPoints < chanceBasisPoints;
        if (unlockTriggered) triggerReason = "chance";
      }

      if (unlockTriggered) {
        const owned = new Set(
          [...this.accessGrants.values()]
            .filter(
              (grant) =>
                grant.session_id === input.sessionId &&
                grant.revoked_at === null &&
                grant.ends_at === null,
            )
            .map((grant) => grant.entitlement_key),
        );
        const reserved = new Set(
          [...this.growthClaims.values()]
            .filter((candidate) => candidate.session_id === input.sessionId && candidate.status === "pending")
            .flatMap((candidate) => candidate.candidate_keys),
        );
        const candidates = input.candidateKeys
          .filter((key) => !owned.has(key) && !reserved.has(key))
          .slice(0, 3);
        if (candidates.length > 0) {
          claim = {
            id: input.claimId,
            session_id: input.sessionId,
            source_key: input.sourceKey,
            source_type: input.sourceType,
            candidate_keys: candidates,
            status: "pending",
            selected_pack_key: null,
            created_at: input.now,
            claimed_at: null,
          };
          this.growthClaims.set(claim.id, claim);
        } else {
          current.archive_keys += 1;
          archiveKeysEarned += 1;
          triggerReason = "all_packs_archive";
        }
        current.growth_steps_since_unlock = 0;
      }
    }
    current.updated_at = input.now;
    current.rule_version = "growth-v2";
    this.growthProgress.set(input.sessionId, current);
    const award: GrowthAwardRow = {
      counted,
      awarded_steps: awardedSteps,
      reason,
      chance_basis_points: chanceBasisPoints,
      roll_basis_points: rollBasisPoints,
      unlock_triggered: unlockTriggered,
      trigger_reason: triggerReason,
      starter_pack_key: starterPackKey,
      archive_keys_earned: archiveKeysEarned,
      claim,
      deduplicated: false,
      progress: { ...current },
    };
    this.growthEvents.set(input.sourceKey, {
      ...award,
      sourceType: input.sourceType,
      mode: input.mode,
      dateKey: input.dateKey,
      createdAt: input.now,
      eventId: this.nextGrowthEventId++,
    });
    return award;
  }

  async findGrowthAward(sessionId: string, sourceKey: string) {
    const award = this.growthEvents.get(sourceKey);
    if (!award || award.progress.session_id !== sessionId) return undefined;
    return {
      ...award,
      deduplicated: true,
      progress: { ...(this.growthProgress.get(sessionId) ?? award.progress) },
      claim: award.claim ? { ...award.claim, candidate_keys: [...award.claim.candidate_keys] } : null,
    };
  }

  async listGrowthClaims(sessionId: string) {
    return [...this.growthClaims.values()]
      .filter((claim) => claim.session_id === sessionId)
      .sort((left, right) => right.created_at - left.created_at)
      .map((claim) => ({ ...claim, candidate_keys: [...claim.candidate_keys] }));
  }

  async listAccessGrants(sessionId: string) {
    return [...this.accessGrants.values()]
      .filter((grant) => grant.session_id === sessionId && grant.revoked_at === null)
      .sort((left, right) => right.granted_at - left.granted_at)
      .map((grant) => ({ ...grant }));
  }

  async claimGrowthReward(input: {
    sessionId: string;
    claimId: string;
    packKey: string;
    grantId: string;
    now: number;
  }) {
    const claim = this.growthClaims.get(input.claimId);
    if (!claim || claim.session_id !== input.sessionId) {
      throw new Error("Growth reward claim does not exist.");
    }
    if (claim.status === "claimed" && claim.selected_pack_key) {
      const existingGrant = this.accessGrants.get(`${input.sessionId}:${claim.selected_pack_key}`);
      if (!existingGrant) throw new Error("Claimed Growth Pack grant does not exist.");
      return { claim: { ...claim }, grant: { ...existingGrant }, deduplicated: true };
    }
    if (!claim.candidate_keys.includes(input.packKey)) {
      throw new Error("Pack is not one of the saved reward candidates.");
    }
    if (this.accessGrants.has(`${input.sessionId}:${input.packKey}`)) {
      throw new DatabaseConflictError("That Growth Pack is already unlocked.");
    }
    const grant: AccessGrantRow = {
      id: input.grantId,
      session_id: input.sessionId,
      entitlement_type: "growth_pack",
      entitlement_key: input.packKey,
      source_type: "play_unlock",
      source_key: claim.source_key,
      granted_at: input.now,
      ends_at: null,
      revoked_at: null,
    };
    claim.status = "claimed";
    claim.selected_pack_key = input.packKey;
    claim.claimed_at = input.now;
    this.accessGrants.set(`${input.sessionId}:${input.packKey}`, grant);
    return { claim: { ...claim }, grant: { ...grant }, deduplicated: false };
  }

  async findBuildRun(sessionId: string, runId: string) {
    const run = this.buildRuns.get(runId);
    return run?.session_id === sessionId ? { ...run } : undefined;
  }

  async findDailyBuildRun(sessionId: string, dateKey: string) {
    const run = [...this.buildRuns.values()].find(
      (candidate) =>
        candidate.session_id === sessionId &&
        candidate.mode === "daily" &&
        candidate.date_key === dateKey,
    );
    return run ? { ...run } : undefined;
  }

  async findArchiveBuildRun(sessionId: string, dateKey: string) {
    const run = [...this.buildRuns.values()].find(
      (candidate) =>
        candidate.session_id === sessionId &&
        candidate.mode === "archive" &&
        candidate.date_key === dateKey,
    );
    return run ? { ...run } : undefined;
  }

  async listArchiveBuildRunSummaries(sessionId: string) {
    return [...this.buildRuns.values()]
      .filter(
        (run) =>
          run.session_id === sessionId && run.mode === "archive" && run.date_key !== null,
      )
      .sort((left, right) => (right.date_key ?? "").localeCompare(left.date_key ?? ""))
      .map((run) => ({
        date_key: run.date_key as string,
        status: run.status,
        updated_at: run.updated_at,
      }));
  }

  async insertBuildRun(run: BuildRunInsert) {
    assertFlagModelProvenancePair(run.flag_model_version, run.canonical_asset_hash);
    assertPackContentVersion(run.pack_content_version);
    if (
      this.buildRuns.has(run.id) ||
      ((run.mode === "daily" || run.mode === "archive") &&
      [...this.buildRuns.values()].some(
        (candidate) =>
          candidate.session_id === run.session_id &&
          candidate.mode === run.mode &&
          candidate.date_key === run.date_key,
      ))
    ) {
      throw new DatabaseConflictError("A date-scoped Build run already exists.");
    }
    const storedRun: BuildRunRow = {
      ...run,
      flag_model_version: run.flag_model_version ?? null,
      canonical_asset_hash: run.canonical_asset_hash ?? null,
      pack_content_version: run.pack_content_version ?? null,
    };
    this.buildRuns.set(run.id, storedRun);
    return { ...storedRun };
  }

  async updateBuildRun(
    sessionId: string,
    runId: string,
    patch: Partial<Pick<BuildRunRow, "status" | "attempts_used" | "growth_steps_awarded" | "growth_reason" | "growth_processed_at" | "updated_at" | "completed_at">>,
  ) {
    const run = this.buildRuns.get(runId);
    if (!run || run.session_id !== sessionId) throw new Error("Build run does not exist.");
    Object.assign(run, patch);
    return { ...run };
  }

  async listBuildAttempts(runId: string) {
    return this.buildAttempts
      .filter((attempt) => attempt.run_id === runId)
      .sort((left, right) => left.attempt_index - right.attempt_index)
      .map((attempt) => ({
        ...attempt,
        colors_by_region: { ...attempt.colors_by_region },
        feedback: attempt.feedback.map((item) => ({ ...item })),
      }));
  }

  async insertBuildAttempt(attempt: BuildAttemptInsert) {
    const existing = this.buildAttempts.find(
      (candidate) =>
        candidate.id === attempt.id ||
        (candidate.run_id === attempt.run_id && candidate.attempt_index === attempt.attempt_index),
    );
    if (existing) throw new DatabaseConflictError("That Build attempt already exists.");
    this.buildAttempts.push({
      ...attempt,
      colors_by_region: { ...attempt.colors_by_region },
      feedback: attempt.feedback.map((item) => ({ ...item })),
    });
    return { ...attempt };
  }

  async commitBuildAttempt(input: {
    sessionId: string;
    attempt: BuildAttemptInsert;
    nextStatus: BuildRunStatus;
    now: number;
  }) {
    const run = this.buildRuns.get(input.attempt.run_id);
    if (!run || run.session_id !== input.sessionId) throw new Error("Build run does not exist.");
    const existing = this.buildAttempts.find((candidate) => candidate.id === input.attempt.id);
    if (existing) return { run: { ...run }, deduplicated: true };
    if (run.status !== "active") throw new Error("Build run is already complete.");
    if (input.attempt.attempt_index !== run.attempts_used + 1) {
      throw new DatabaseConflictError("Build attempt is out of order.");
    }
    await this.insertBuildAttempt(input.attempt);
    run.attempts_used = input.attempt.attempt_index;
    run.status = input.nextStatus;
    run.completed_at = input.nextStatus === "active" ? null : input.now;
    run.updated_at = input.now;
    return { run: { ...run }, deduplicated: false };
  }

  async getBuildStatsRows(
    sessionId: string,
    snapshotAt: number,
  ): Promise<BuildStatsRowsRecord> {
    if (!Number.isSafeInteger(snapshotAt) || snapshotAt < 0) {
      throw new DatabaseValidationError("Build Stats snapshot time is invalid.");
    }

    const runs = [...this.buildRuns.values()]
      .filter(
        (run) =>
          run.session_id === sessionId &&
          (run.status === "won" || run.status === "failed") &&
          run.completed_at !== null &&
          run.completed_at <= snapshotAt,
      )
      .sort(
        (left, right) =>
          (right.completed_at as number) - (left.completed_at as number) ||
          right.id.localeCompare(left.id),
      )
      .map(buildStatsRunFromBuildRun);
    const runIds = new Set(runs.map((run) => run.id));
    const attempts = this.buildAttempts
      .filter((attempt) => runIds.has(attempt.run_id))
      .sort(
        (left, right) =>
          left.run_id.localeCompare(right.run_id) ||
          left.attempt_index - right.attempt_index,
      )
      .map(cloneBuildAttempt);
    return {
      runs: runs.map((run) => ({ ...run })),
      attempts,
    };
  }

  async listPackProgress(sessionId: string, packKey?: string) {
    return [...this.packProgress.values()]
      .filter(
        (row) =>
          row.session_id === sessionId && (!packKey || row.pack_key === packKey),
      )
      .sort((left, right) => right.updated_at - left.updated_at)
      .map((row) => ({ ...row }));
  }

  async hasPackTrophy(sessionId: string, packKey: string, contentVersion?: string) {
    if (contentVersion) return this.packTrophies.has(`${sessionId}:${packKey}:${contentVersion}`);
    return [...this.packTrophies.keys()].some((key) => key.startsWith(`${sessionId}:${packKey}:`));
  }

  async recordPackScore(input: {
    sessionId: string;
    packKey: string;
    flagCode: string;
    score: number;
    activity: PackActivity;
    sourceKey: string;
    stickerThreshold: number;
    packFlagCount: number;
    contentVersion: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }) {
    assertFlagModelProvenancePair(input.flagModelVersion, input.canonicalAssetHash);
    assertPackContentVersion(input.contentVersion);
    const progressKey = `${input.sessionId}:${input.packKey}:${input.flagCode}`;
    const savedEvent = this.packScoreEvents.get(input.sourceKey);
    if (savedEvent) {
      const progress = this.packProgress.get(progressKey);
      if (!progress || savedEvent.sessionId !== input.sessionId) {
        throw new Error("Pack score event does not belong to this session.");
      }
      return {
        progress: { ...progress },
        stickerEarned: savedEvent.stickerEarned,
        trophyEarned:
          savedEvent.contentVersion === input.contentVersion && savedEvent.trophyEarned,
        deduplicated: true,
      };
    }
    const previous = this.packProgress.get(progressKey);
    const stickerEarned =
      previous?.sticker_earned_at == null && input.score >= input.stickerThreshold;
    const progress: PackProgressRow = {
      session_id: input.sessionId,
      pack_key: input.packKey,
      flag_code: input.flagCode,
      best_score: Math.max(previous?.best_score ?? 0, input.score),
      sticker_earned_at:
        previous?.sticker_earned_at ?? (stickerEarned ? input.now : null),
      latest_activity: input.activity,
      latest_source_key: input.sourceKey,
      updated_at: input.now,
    };
    this.packProgress.set(progressKey, progress);
    const stickerCount = [...this.packProgress.values()].filter(
      (row) =>
        row.session_id === input.sessionId &&
        row.pack_key === input.packKey &&
        row.sticker_earned_at !== null,
    ).length;
    const trophyKey = `${input.sessionId}:${input.packKey}:${input.contentVersion}`;
    const trophyEarned =
      stickerCount >= input.packFlagCount && !this.packTrophies.has(trophyKey);
    if (trophyEarned) this.packTrophies.set(trophyKey, input.now);
    this.packScoreEvents.set(input.sourceKey, {
      sessionId: input.sessionId,
      stickerEarned,
      trophyEarned,
      contentVersion: input.contentVersion,
      flagModelVersion: input.flagModelVersion ?? null,
      canonicalAssetHash: input.canonicalAssetHash ?? null,
    });
    return {
      progress: { ...progress },
      stickerEarned,
      trophyEarned,
      deduplicated: false,
    };
  }

  async listArchiveUnlocks(sessionId: string) {
    return [...this.archiveUnlocks.values()]
      .filter((row) => row.session_id === sessionId)
      .sort((left, right) => right.date_key.localeCompare(left.date_key))
      .map((row) => ({ ...row }));
  }

  async findArchiveUnlock(sessionId: string, dateKey: string) {
    const row = this.archiveUnlocks.get(`${sessionId}:${dateKey}`);
    return row ? { ...row } : undefined;
  }

  async unlockArchiveDaily(input: {
    sessionId: string;
    dateKey: string;
    flagCode: string;
    requestId: string;
    flagModelVersion?: string | null;
    canonicalAssetHash?: string | null;
    now: number;
  }) {
    assertFlagModelProvenancePair(input.flagModelVersion, input.canonicalAssetHash);
    const requestMatch = [...this.archiveUnlocks.values()].find(
      (row) => row.session_id === input.sessionId && row.request_id === input.requestId,
    );
    if (requestMatch && requestMatch.date_key !== input.dateKey) {
      throw new DatabaseConflictError("ARCHIVE_REQUEST_CONFLICT");
    }
    if (requestMatch) {
      return {
        unlock: { ...requestMatch },
        archiveKeys: this.growthProgress.get(input.sessionId)?.archive_keys ?? 0,
        deduplicated: true,
      };
    }
    const key = `${input.sessionId}:${input.dateKey}`;
    const dateMatch = this.archiveUnlocks.get(key);
    if (dateMatch) {
      return {
        unlock: { ...dateMatch },
        archiveKeys: this.growthProgress.get(input.sessionId)?.archive_keys ?? 0,
        deduplicated: true,
      };
    }
    const progress = this.growthProgress.get(input.sessionId);
    if (!progress || progress.archive_keys < 1) {
      throw new DatabaseConflictError("ARCHIVE_KEYS_EMPTY");
    }
    progress.archive_keys -= 1;
    progress.updated_at = input.now;
    const row: ArchiveUnlockRow = {
      id: input.requestId,
      session_id: input.sessionId,
      date_key: input.dateKey,
      flag_code: input.flagCode,
      flag_model_version: input.flagModelVersion ?? null,
      canonical_asset_hash: input.canonicalAssetHash ?? null,
      request_id: input.requestId,
      result_id: null,
      unlocked_at: input.now,
      completed_at: null,
    };
    this.archiveUnlocks.set(key, row);
    return { unlock: { ...row }, archiveKeys: progress.archive_keys, deduplicated: false };
  }

  async completeArchiveUnlock(input: {
    sessionId: string;
    dateKey: string;
    resultId: number;
    now: number;
  }) {
    const key = `${input.sessionId}:${input.dateKey}`;
    const unlock = this.archiveUnlocks.get(key);
    if (!unlock) throw new DatabaseConflictError("ARCHIVE_NOT_UNLOCKED");
    if (unlock.result_id !== null && unlock.result_id !== input.resultId) {
      throw new DatabaseConflictError("ARCHIVE_RESULT_CONFLICT");
    }
    const result = this.results.find(
      (row) =>
        row.id === input.resultId &&
        row.session_id === input.sessionId &&
        row.mode === "archive" &&
        row.date_key === input.dateKey,
    );
    if (!result) throw new DatabaseConflictError("ARCHIVE_RESULT_INVALID");
    unlock.result_id = input.resultId;
    unlock.completed_at ??= input.now;
    return { ...unlock };
  }

  async deleteSessionData(sessionId: string) {
    const partyDeletedAt = Date.now();
    for (const player of this.partyPlayers.values()) {
      if (player.session_id !== sessionId) continue;
      const lobby = this.partyLobbies.get(player.lobby_id);
      this.partyRecapConsents.delete(this.partyRecapConsentKey(player.lobby_id, player.id));
      const recapPublication = this.partyRecapPublications.get(player.lobby_id);
      if (recapPublication?.status === "published") {
        recapPublication.status = "revoked";
        recapPublication.revoked_at = partyDeletedAt;
      }
      if (lobby && player.role === "host" && lobby.status !== "closed") {
        lobby.status = "closed";
        lobby.closed_at = partyDeletedAt;
        lobby.expires_at = partyDeletedAt;
        this.emitPartyEvent(
          lobby,
          "lobby.closed",
          { reason: "host-deleted" },
          partyDeletedAt,
        );
      } else if (lobby && lobby.status !== "closed") {
        this.emitPartyEvent(
          lobby,
          "lobby.player.left",
          { playerId: player.id, reason: "deleted" },
          partyDeletedAt,
        );
      }
      player.session_id = null;
      player.status = "deleted";
      player.ready = false;
      player.health = 0;
      player.left_at = partyDeletedAt;
      for (const [key, draft] of this.partyDrafts) {
        if (draft.player_id === player.id) this.partyDrafts.delete(key);
      }
      for (const submission of this.partySubmissions.values()) {
        if (submission.player_id !== player.id) continue;
        submission.drawing_png_base64 = null;
        submission.drawing_timeline = null;
      }
      for (const [key, vote] of this.partySpyVotes) {
        if (vote.voter_player_id !== player.id) continue;
        const round = this.partyRounds.get(vote.round_id);
        if (round?.status === "active") this.partySpyVotes.delete(key);
      }
      for (const region of this.partySpyRegions.values()) {
        if (region.player_id !== player.id) continue;
        region.request_id = null;
        region.drawing_png_base64 = null;
        region.drawing_timeline = null;
        if (region.submitted_at === null && region.timed_out_at === null) {
          region.timed_out_at = Math.max(
            region.starts_at,
            Math.min(partyDeletedAt, region.locks_at),
          );
        }
      }
    }
    for (const [key, receipt] of this.partyReceipts) {
      if (receipt.actorSessionId === sessionId) this.partyReceipts.delete(key);
    }
    this.partyJoinAttempts.delete(sessionId);
    for (const league of this.privateLeagues.values()) {
      if (league.owner_session_id !== sessionId || league.status !== "active") continue;
      for (const member of this.privateLeagueMembers.values()) {
        if (member.league_id !== league.id) continue;
        if (member.status === "active") {
          this.capturePrivateLeagueMemberSnapshot(member, Date.now());
          member.status = "left";
          member.exited_at = Date.now();
          member.decided_at = member.exited_at;
        } else if (member.status === "pending") {
          member.status = "rejected";
          member.exited_at = Date.now();
          member.decided_at = member.exited_at;
        }
      }
      league.status = "closed";
      league.closed_at = Date.now();
      league.updated_at = league.closed_at;
      league.owner_session_id = null;
    }
    for (const member of this.privateLeagueMembers.values()) {
      if (member.session_id !== sessionId) continue;
      const league = this.privateLeagues.get(member.league_id);
      if (league?.status === "active" && member.status === "active") {
        this.capturePrivateLeagueMemberSnapshot(member, Date.now());
        member.status = "left";
        member.exited_at = Date.now();
        member.decided_at = member.exited_at;
        league.updated_at = member.exited_at;
      } else if (member.status === "pending") {
        member.status = "rejected";
        member.exited_at = Date.now();
        member.decided_at = member.exited_at;
      }
      member.session_id = null;
    }
    for (const [key, receipt] of this.privateLeagueReceipts) {
      if (receipt.actorSessionId === sessionId) this.privateLeagueReceipts.delete(key);
    }
    const involvedChallengeIds = new Set(
      [...this.drawChallenges.values()].flatMap((challenge) => {
        if (challenge.creator_session_id === sessionId) return [challenge.id];
        if (challenge.intended_opponent_session_id === sessionId) return [challenge.id];
        return [...this.drawChallengeEntries.values()].some(
          (entry) => entry.challenge_id === challenge.id && entry.session_id === sessionId,
        )
          ? [challenge.id]
          : [];
      }),
    );
    for (const challengeId of involvedChallengeIds) this.deleteDrawChallenge(challengeId);
    const matches = this.results.filter((row) => row.session_id === sessionId).length;
    for (let index = this.results.length - 1; index >= 0; index -= 1) {
      if (this.results[index]?.session_id === sessionId) this.results.splice(index, 1);
    }
    for (const [runId, run] of this.recallRuns) {
      if (run.session_id !== sessionId) continue;
      this.recallRuns.delete(runId);
      for (let index = this.recallRounds.length - 1; index >= 0; index -= 1) {
        if (this.recallRounds[index]?.run_id === runId) this.recallRounds.splice(index, 1);
      }
    }
    this.growthProgress.delete(sessionId);
    for (const [sourceKey, event] of this.growthEvents) {
      if (event.progress.session_id === sessionId) this.growthEvents.delete(sourceKey);
    }
    for (const [claimId, claim] of this.growthClaims) {
      if (claim.session_id === sessionId) this.growthClaims.delete(claimId);
    }
    for (const [claimId, claim] of this.bountyClaims) {
      if (claim.owner_id === sessionId) this.bountyClaims.delete(claimId);
    }
    for (const [rewardId, reward] of this.bountyRewards) {
      if (reward.owner_id === sessionId) this.bountyRewards.delete(rewardId);
    }
    for (const [receiptKey, receipt] of this.bountyIdempotencyReceipts) {
      if (receipt.ownerId === sessionId) this.bountyIdempotencyReceipts.delete(receiptKey);
    }
    for (const [key, grant] of this.accessGrants) {
      if (grant.session_id === sessionId) this.accessGrants.delete(key);
    }
    for (const [runId, run] of this.buildRuns) {
      if (run.session_id !== sessionId) continue;
      this.buildRuns.delete(runId);
      for (let index = this.buildAttempts.length - 1; index >= 0; index -= 1) {
        if (this.buildAttempts[index]?.run_id === runId) this.buildAttempts.splice(index, 1);
      }
    }
    for (const [key, progress] of this.packProgress) {
      if (progress.session_id === sessionId) this.packProgress.delete(key);
    }
    for (const [sourceKey, event] of this.packScoreEvents) {
      if (event.sessionId === sessionId) this.packScoreEvents.delete(sourceKey);
    }
    for (const key of this.packTrophies.keys()) {
      if (key.startsWith(`${sessionId}:`)) this.packTrophies.delete(key);
    }
    for (const [key, unlock] of this.archiveUnlocks) {
      if (unlock.session_id === sessionId) this.archiveUnlocks.delete(key);
    }
    for (const [key, goal] of this.trainingGoals) {
      if (goal.session_id === sessionId) this.trainingGoals.delete(key);
    }
    for (const [inviteId, invite] of this.friendInvites) {
      if (invite.owner_session_id === sessionId) this.friendInvites.delete(inviteId);
    }
    for (const [key, receipt] of this.friendInviteRequests) {
      if (receipt.ownerSessionId === sessionId || !this.friendInvites.has(receipt.inviteId)) {
        this.friendInviteRequests.delete(key);
      }
    }
    for (const [connectionId, connection] of this.friendConnections) {
      if (
        connection.inviter_session_id === sessionId ||
        connection.invitee_session_id === sessionId
      ) {
        this.friendConnections.delete(connectionId);
      }
    }
    for (const [blockId, block] of this.socialBlocks) {
      if (
        block.blocker_session_id === sessionId ||
        block.subject_session_id === sessionId
      ) {
        this.socialBlocks.delete(blockId);
      }
    }
    for (const [reportId, report] of this.socialReports) {
      if (
        report.reporter_session_id === sessionId ||
        report.subject_session_id === sessionId
      ) {
        this.socialReports.delete(reportId);
      }
    }
    for (const [receiptKey, receipt] of this.socialSafetyReceipts) {
      if (
        receipt.actorSessionId === sessionId ||
        !this.socialBlocks.has(receipt.recordId) && !this.socialReports.has(receipt.recordId)
      ) {
        this.socialSafetyReceipts.delete(receiptKey);
      }
    }
    this.publicProfiles.delete(sessionId);
    for (const [receiptKey, receipt] of this.publicProfileReceipts) {
      if (receipt.ownerSessionId === sessionId) this.publicProfileReceipts.delete(receiptKey);
    }
    for (const [key, read] of this.privateActivityReads) {
      if (read.owner_session_id === sessionId) this.privateActivityReads.delete(key);
    }
    for (const [key, receipt] of this.privateActivityMutationReceipts) {
      if (receipt.ownerSessionId === sessionId) {
        this.privateActivityMutationReceipts.delete(key);
      }
    }
    this.sessions.delete(sessionId);
    return matches;
  }

  async healthCheck() {}
}

export function getDatabase(): VexleDatabase {
  const mode = process.env.VEXLE_USE_MEMORY_DB === "1" ? "memory" : "supabase";
  if (globalThis.vexleDatabase && globalThis.vexleDatabaseMode === mode) return globalThis.vexleDatabase;

  if (mode === "memory") {
    globalThis.vexleDatabase = new MemoryDatabase();
  } else {
    const { url, key } = requiredSupabaseConfig();
    const client = createClient(url, key, {
      auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    });
    globalThis.vexleDatabase = new SupabaseDatabase(client);
  }
  globalThis.vexleDatabaseMode = mode;
  return globalThis.vexleDatabase;
}

export async function ensureSession(sessionId: string, knownNew = false) {
  await getDatabase().ensureSession(sessionId, Date.now(), knownNew);
}

export function resetDatabaseForTests() {
  globalThis.vexleDatabase = undefined;
  globalThis.vexleDatabaseMode = undefined;
}
