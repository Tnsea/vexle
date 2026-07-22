import type { GradeLabel } from "@/lib/grades";
import type { DrawChallengeKind } from "@/lib/draw-challenge";
import type { DrawingTimeline } from "@/lib/drawing-timeline";
import type { CanonicalAssetHash, FlagModelVersion } from "@/lib/flag-model";
import type { ScoreBreakdown } from "@/lib/score-breakdown";
import type { FlagModelDetail } from "@/types/game";

export type GameMode = "daily" | "practice" | "pack" | "archive" | "challenge" | "bounty";

export interface ApiStats {
  today: number | null;
  best: number;
  streak: number;
  playedDaily: number;
  practiceCount: number;
}

export interface StoredResult {
  id: number;
  puzzleId: string;
  mode: GameMode;
  flagCode: string;
  country: string;
  score: number;
  grade: GradeLabel;
  gradeConfigVersion: string;
  algorithmVersion: string;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
  packContentVersion: PackContentVersion | null;
  scoreBreakdown: ScoreBreakdown | null;
  drawingTimeline: DrawingTimeline | null;
  createdAt: string;
  drawingDataUrl?: string;
  dateKey: string | null;
  packKey: string | null;
  packPosition: number | null;
}

export interface DailyResultInsights {
  percentile: number | null;
  comparisonCount: number;
  isPersonalBest: boolean;
  personalBest: number;
  nextDailyAt: string;
  calculatedAt: string;
}

export type DailyRecallHandoffStatus = "locked" | "available" | "active" | "completed";

export interface DailyRecallHandoff {
  dateKey: string;
  status: DailyRecallHandoffStatus;
  nextDailyAt: string;
}

export interface PuzzleResponse {
  serverNow?: string;
  puzzle: {
    id: string;
    mode: GameMode;
    flagCode: string;
    country: string;
    modelDetail: FlagModelDetail;
    dateKey?: string;
    startsAt?: string;
    endsAt?: string;
    algorithmVersion: string;
    flagModelVersion: FlagModelVersion;
    canonicalAssetHash: CanonicalAssetHash;
    packKey?: string;
    packPosition?: number;
    packContentVersion?: PackContentVersion;
    bountyTargetKey?: string;
    bountyRulesVersion?: BountyRulesVersion;
  };
  completed: boolean;
  result: StoredResult | null;
  stats: ApiStats;
  dailyInsights: DailyResultInsights | null;
  dailyRecallHandoff: DailyRecallHandoff | null;
  growthAward: GrowthPlayAward | null;
  packProgress: PackProgressSummary | null;
}

export interface PracticeHint {
  structure: string;
  colorCount: number;
  hasEmblem: boolean;
  rulesVersion: string;
}

export interface PracticeHintResponse {
  puzzleId: string;
  hint: PracticeHint;
}

export interface PracticeAttemptTimelineItem {
  id: number;
  flagCode: string;
  country: string;
  score: number;
  grade: GradeLabel;
  gradeConfigVersion: string;
  algorithmVersion: string;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
  scoreBreakdown: ScoreBreakdown | null;
  drawingTimelineAvailable: boolean;
  referenceExact: boolean;
  createdAt: string;
  thumbnailUrl: string;
}

export interface PracticeAttemptTimelineResponse {
  serverNow: string;
  privacy: "private";
  activeCountry: string | null;
  items: PracticeAttemptTimelineItem[];
  pagination: {
    pageSize: number;
    returned: number;
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
    snapshotAt: string;
  };
  filters: {
    countries: Array<{ code: string; name: string }>;
  };
}

export interface ResultResponse {
  result: StoredResult;
  stats: ApiStats;
  dailyInsights: DailyResultInsights | null;
  dailyRecallHandoff: DailyRecallHandoff | null;
  deduplicated: boolean;
  growthAward: GrowthPlayAward | null;
  packProgress: PackProgressSummary | null;
  bounty: BountyResultState | null;
}

export type GrowthSourceType =
  | "daily_draw"
  | "practice_draw"
  | "daily_recall"
  | "practice_recall"
  | "daily_build"
  | "practice_build"
  | "pack"
  | "challenge"
  | "party"
  | "bounty";

export interface GrowthPackSummary {
  key: string;
  slug: string;
  title: string;
  description: string;
  flagCount: number;
  accent: "red" | "blue" | "green" | "gold" | "ink" | "sky";
}

export interface GrowthRewardClaim {
  id: string;
  status: "pending" | "claimed";
  candidates: GrowthPackSummary[];
  selectedPack: GrowthPackSummary | null;
  sourceType: GrowthSourceType;
  createdAt: string;
  claimedAt: string | null;
}

export interface GrowthAccessGrant {
  id: string;
  pack: GrowthPackSummary;
  source: "play_unlock" | "progress_milestone" | "bounty";
  grantedAt: string;
  endsAt: string | null;
}

export type BountyRulesVersion = "daily-bounty-v1";
export type BountyDailyPrerequisite = "required" | "complete";
export type BountyRewardStatus =
  | "locked"
  | "pending"
  | "all_owned"
  | "pack_granted"
  | "completed_all_owned";

export interface BountyResultState {
  dateKey: string;
  targetKey: string;
  resultId: string;
  threshold: 65;
  claimable: boolean;
  claimed: boolean;
  endsAt: string;
}

export interface BountyTargetView {
  targetKey: string;
  position: 0 | 1 | 2;
  flagCode: string;
  country: string;
  threshold: 65;
  claimed: boolean;
  claimedAt: string | null;
  stepsAwarded: 1 | 3 | null;
  bestScore: number | null;
  claimableResultId: string | null;
  puzzle: PuzzleResponse["puzzle"];
}

export type BountyRewardView =
  | { status: "locked" }
  | { status: "pending"; choices: GrowthPackSummary[] }
  | { status: "all_owned" }
  | {
      status: "pack_granted";
      pack: GrowthPackSummary;
      startsAt: string;
      endsAt: string;
    }
  | { status: "completed_all_owned"; completedAt: string };

export interface BountyBoardView {
  dateKey: string;
  rulesVersion: BountyRulesVersion;
  startsAt: string;
  endsAt: string;
  threshold: 65;
  dailyPrerequisite: BountyDailyPrerequisite;
  progress: { claimed: number; total: 3 };
  targets: BountyTargetView[];
  reward: BountyRewardView;
}

export interface BountyTodayResponse {
  serverNow: string;
  board: BountyBoardView;
}

export type BountyClaimRequest =
  | {
      action: "claim_target";
      requestId: string;
      targetKey: string;
      resultId: string;
    }
  | {
      action: "claim_reward";
      requestId: string;
      selection: { kind: "pack"; packKey: string } | { kind: "all_owned" };
    };

export interface BountyClaimResponse extends BountyTodayResponse {
  mutation: {
    action: BountyClaimRequest["action"];
    deduplicated: boolean;
    awardedSteps: number | null;
    growthAward: GrowthPlayAward | null;
  };
}

export interface GrowthProgress {
  eligiblePlayCount: number;
  totalGrowthSteps: number;
  growthStepsSinceUnlock: number;
  practiceStepsToday: number;
  practiceDailyCap: number;
  nextAccessChancePercent: number;
  stepsToGuarantee: number;
  archivePlayRemainder: number;
  archiveKeys: number;
  starterPackGranted: boolean;
  pendingClaimCount: number;
  ruleVersion: "growth-v2";
}

export type GrowthAwardReason =
  | "counted"
  | "interaction_missing"
  | "response_too_fast"
  | "response_timed_out"
  | "practice_daily_cap"
  | "risk_rejected";

export interface GrowthPlayAward {
  counted: boolean;
  steps: number;
  reason: GrowthAwardReason;
  deduplicated: boolean;
  chancePercent: number | null;
  rollPercent: number | null;
  unlockTriggered: boolean;
  triggerReason: "chance" | "guarantee" | "all_packs_archive" | null;
  starterGrant: GrowthPackSummary | null;
  archiveKeysEarned: number;
  claim: GrowthRewardClaim | null;
  progress: GrowthProgress;
}

export interface GrowthStateResponse {
  serverNow: string;
  progress: GrowthProgress;
  pendingClaims: GrowthRewardClaim[];
  accessGrants: GrowthAccessGrant[];
}

export interface GrowthClaimResponse extends GrowthStateResponse {
  claimed: GrowthRewardClaim;
  grant: GrowthAccessGrant;
  deduplicated: boolean;
}

export type RecallPlayMode = "daily" | "practice" | "pack" | "archive";
export type RecallRunStatus = "active" | "completed";
export type RecallRoundStatus = "ready" | "flashing" | "answering" | "completed";

export type RecallGrowthProgress = GrowthProgress;
export type RecallGrowthAward = GrowthPlayAward;

export interface RecallRoundResult {
  round: number;
  country: string;
  flagCode: string;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
  selectedTemplateId: string;
  colorsByRegion: Record<string, string>;
  accuracy: number;
  memoryStrength: number;
  basePoints: number;
  multiplier: number;
  points: number;
  responseMs: number;
  shapeCorrect: boolean;
}

export interface RecallRoundView {
  round: number;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
  difficulty: "Easy" | "Medium" | "Hard";
  flashMs: number;
  multiplier: 1 | 1.5 | 2;
  templateChoices: string[];
  status: RecallRoundStatus;
  flashStartsAt: string | null;
  flashEndsAt: string | null;
  flashTarget: {
    flagCode: string;
    flagModelVersion: FlagModelVersion | null;
    canonicalAssetHash: CanonicalAssetHash | null;
    templateId: string;
    colorsByRegion: Record<string, string>;
  } | null;
  selectedTemplateId: string | null;
  result: RecallRoundResult | null;
}

export interface RecallRunView {
  id: string;
  mode: RecallPlayMode;
  packKey: string | null;
  packContentVersion: PackContentVersion | null;
  dateKey: string | null;
  rulesVersion: string;
  status: RecallRunStatus;
  currentRound: number;
  totalPoints: number;
  rank: string | null;
  streak: number;
  createdAt: string;
  completedAt: string | null;
  rounds: RecallRoundView[];
  growthAward: RecallGrowthAward | null;
  packProgress: PackProgressSummary | null;
}

export interface RecallStateResponse {
  serverNow: string;
  nextDailyAt: string;
  dailyUnlocked: boolean;
  dailyLockReason: "complete_daily_draw" | null;
  run: RecallRunView | null;
  growth: RecallGrowthProgress;
}

export interface RecallRunResponse extends RecallStateResponse {
  run: RecallRunView;
  deduplicated: boolean;
}

export type BuildPlayMode = "daily" | "practice" | "pack" | "archive";
export type BuildRunStatus = "active" | "won" | "failed";

export interface BuildAttemptFeedback {
  regionId: string;
  label: string;
  color: string;
  status: "correct" | "misplaced" | "absent";
}

export interface BuildAttemptView {
  attempt: number;
  templateId: string;
  colorsByRegion: Record<string, string>;
  score: number;
  shapeCorrect: boolean;
  feedback: BuildAttemptFeedback[];
  submittedAt: string;
}

export interface BuildRunView {
  id: string;
  mode: BuildPlayMode;
  packKey: string | null;
  packContentVersion: PackContentVersion | null;
  puzzleId: string;
  dateKey: string | null;
  country: string;
  rulesVersion: string;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
  status: BuildRunStatus;
  attemptsUsed: number;
  attemptsRemaining: number;
  maxAttempts: 6;
  attempts: BuildAttemptView[];
  answer: {
    templateId: string;
    colorsByRegion: Record<string, string>;
  } | null;
  growthAward: GrowthPlayAward | null;
  packProgress: PackProgressSummary | null;
  createdAt: string;
  completedAt: string | null;
}

export interface BuildRunResponse {
  serverNow: string;
  run: BuildRunView;
  deduplicated: boolean;
}

export interface ArchiveBuildStateResponse {
  serverNow: string;
  dateKey: string;
  puzzle: {
    id: string;
    flagCode: string;
    country: string;
    flagModelVersion: FlagModelVersion;
    canonicalAssetHash: CanonicalAssetHash;
  };
  run: BuildRunView | null;
}

export type PackAccessType = "open" | "growth";
export type PackAccessStatus = "open" | "unlocked" | "event" | "bounty" | "locked";
export type PackActivity = "draw" | "recall" | "build";
export type PackContentVersion = `pack-content-v${number}`;

export type EventPhase = "upcoming" | "live" | "ended";
export type LiveEventRulesVersion = "live-event-v1";

export interface EventPackSummary {
  key: string;
  slug: string;
  title: string;
  shortDescription: string;
  accent: "red" | "blue" | "green" | "gold" | "ink" | "sky";
  flagCount: number;
  countries: string[];
  contentVersion: PackContentVersion;
}

export interface LiveEventSummary {
  key: string;
  slug: string;
  rulesVersion: LiveEventRulesVersion;
  title: string;
  teaser: string;
  description: string;
  phase: EventPhase;
  startsAt: string;
  endsAt: string;
  postEventAccess: "growth";
  packContentVersion: PackContentVersion;
  pack: EventPackSummary;
}

export interface LiveEventListResponse {
  serverNow: string;
  events: LiveEventSummary[];
}

export interface ActiveLiveEventResponse {
  serverNow: string;
  event: LiveEventSummary | null;
  upcoming: LiveEventSummary | null;
}

export interface PackEventContext {
  key: string;
  slug: string;
  title: string;
  teaser: string;
  phase: EventPhase;
  startsAt: string;
  endsAt: string;
}

export interface PackProgressFlag {
  position: number;
  flagCode: string;
  country: string;
  bestScore: number | null;
  stickerEarned: boolean;
  latestActivity: PackActivity | null;
  updatedAt: string | null;
}

export interface PackProgressSummary {
  packKey: string;
  flagCount: number;
  playedCount: number;
  stickerCount: number;
  completionPercent: number;
  trophyEarned: boolean;
  legacyTrophyEarned: boolean;
  nextPosition: number;
  latestStickerEarned: boolean;
  latestTrophyEarned: boolean;
}

export interface PackSummary {
  key: string;
  slug: string;
  title: string;
  shortDescription: string;
  story: string;
  accent: "red" | "blue" | "green" | "gold" | "ink" | "sky";
  accessType: PackAccessType;
  accessStatus: PackAccessStatus;
  flagCount: number;
  structureCount: number;
  structureFamilies: Array<"bands" | "crosses" | "focus" | "split">;
  countries: string[];
  contentVersion: PackContentVersion;
  accessEndsAt: string | null;
  event: PackEventContext | null;
  progress: PackProgressSummary;
}

export interface PackDetail extends PackSummary {
  flags: PackProgressFlag[];
  accessSource: "open" | "play_unlock" | "progress_milestone" | "event" | "bounty" | null;
}

export interface PackListResponse {
  serverNow: string;
  packs: PackSummary[];
  sections: Array<{
    key: "event" | "open" | "upcoming" | "growth";
    title: string;
    packs: PackSummary[];
  }>;
}

export interface PackDetailResponse {
  serverNow: string;
  pack: PackDetail;
}

export type ArchiveDayStatus = "locked" | "unlocked" | "completed";
export type ArchiveRecallStatus = "locked" | "available" | "active" | "completed";
export type ArchiveBuildStatus = "locked" | "available" | "active" | "completed";
export type ArchiveDiscoveryRulesVersion = "archive-discovery-v1";
export type ArchiveStatusFilter = "all" | "open" | "completed" | "locked";

export interface ArchiveHistoryDay {
  dateKey: string;
  status: ArchiveDayStatus;
  recallStatus: ArchiveRecallStatus;
  buildStatus: ArchiveBuildStatus;
  country: string | null;
  flagCode: string | null;
  unlockedAt: string | null;
  completedAt: string | null;
  result: StoredResult | null;
}

export interface ArchiveFeaturedDay extends ArchiveHistoryDay {
  featureKey: string;
  title: string;
  note: string;
}

export interface ArchiveMonthOption {
  key: string;
  label: string;
}

export interface ArchiveListResponse {
  rulesVersion: ArchiveDiscoveryRulesVersion;
  serverNow: string;
  archiveKeys: number;
  archivePlayRemainder: number;
  playsPerKey: 5;
  featured: ArchiveFeaturedDay[];
  months: ArchiveMonthOption[];
  filters: {
    query: string;
    month: string | null;
    status: ArchiveStatusFilter;
    total: number;
    earliestDate: string;
    latestDate: string;
  };
  history: ArchiveHistoryDay[];
  pagination: {
    pageSize: number;
    nextCursor: string | null;
  };
}

export interface ArchiveUnlockResponse {
  unlock: ArchiveHistoryDay;
  archiveKeys: number;
  deduplicated: boolean;
}

export interface StatsResponse {
  stats: ApiStats;
  dashboard: StatsDashboard;
}

export interface RecallStatsResponse {
  stats: ApiStats;
  dashboard: RecallStatsDashboard;
}

export interface BuildStatsResponse {
  stats: ApiStats;
  dashboard: BuildStatsDashboard;
}

export type StatsModeFilter = "all" | "daily" | "practice" | "recall" | "build" | "packs" | "archive";
export type DrawStatsModeFilter = Exclude<StatsModeFilter, "recall" | "build">;
export type StatsPeriodKey = "today" | "7-days" | "30-days" | "all-time";

export type TrainingGoalFamily = "draw" | "recall" | "build";
export type TrainingGoalScope = "all" | "daily" | "practice" | "packs" | "archive";
export type TrainingGoalRulesVersion = "weekly-active-days-v1";

export interface TrainingGoalConfig {
  family: TrainingGoalFamily;
  scope: TrainingGoalScope;
  targetActiveDays: number;
  rulesVersion: TrainingGoalRulesVersion;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklyTrainingGoal {
  family: TrainingGoalFamily;
  scope: TrainingGoalScope;
  targetActiveDays: number | null;
  completedActiveDays: number;
  achieved: boolean;
  weekStartsOn: string;
  weekEndsOn: string;
  rulesVersion: TrainingGoalRulesVersion;
}

export interface TrainingGoalResponse {
  serverNow: string;
  goal: TrainingGoalConfig | null;
}

export interface StatsOverview {
  drawn: number;
  best: number;
  currentStreak: number;
  longestStreak: number;
  stickers: number;
  grade: GradeLabel | null;
}

export interface StatsPeriodSummary {
  key: StatsPeriodKey;
  label: string;
  average: number | null;
  played: number;
  change: number | null;
}

export interface StatsDayPoint {
  dateKey: string;
  score: number | null;
  average: number | null;
  plays: number;
}

export interface StatsWeekDay extends StatsDayPoint {
  isToday: boolean;
  isFuture: boolean;
}

export interface StatsModeSummary {
  key: StatsModeFilter;
  label: string;
  count: number;
  available: boolean;
}

export type LongTermTrendRulesVersion = "long-term-trends-v1";
export type LongTermTrendFamily = "draw" | "recall" | "build";
export type LongTermTrendScope = "all" | "daily" | "practice" | "packs" | "archive";
export type LongTermTrendMetricKey =
  | "average-score"
  | "best-score"
  | "average-points"
  | "best-points"
  | "solve-rate"
  | "average-attempts";

export interface LongTermTrendMetric {
  key: LongTermTrendMetricKey;
  label: string;
  unit: "percent" | "points" | "attempts";
  minimum: number;
  maximum: number;
  precision: 0 | 1;
  better: "higher" | "lower";
}

export interface LongTermTrendMonth {
  monthKey: string;
  startsOn: string;
  endsOn: string;
  completed: number;
  activeDays: number;
  primary: number | null;
  secondary: number | null;
}

export interface LongTermTrendComparison {
  key: "rolling-90" | "year-over-year";
  current: {
    startsOn: string;
    endsOn: string;
    completed: number;
    primary: number | null;
  };
  previous: {
    startsOn: string;
    endsOn: string;
    completed: number;
    primary: number | null;
  };
  change: number | null;
}

export interface LongTermStatsTrend {
  rulesVersion: LongTermTrendRulesVersion;
  family: LongTermTrendFamily;
  scope: LongTermTrendScope;
  generatedAt: string;
  primaryMetric: LongTermTrendMetric;
  secondaryMetric: LongTermTrendMetric;
  coverage: {
    firstActiveOn: string | null;
    lastActiveOn: string | null;
    totalCompleted: number;
    activeMonths: number;
  };
  months: LongTermTrendMonth[];
  rolling90: LongTermTrendComparison;
  yearOverYear: LongTermTrendComparison;
}

export interface StatsDashboard {
  kind: "draw";
  generatedAt: string;
  activeMode: DrawStatsModeFilter;
  scoreScale: {
    min: 0;
    max: 100;
    unit: "percent";
  };
  overview: StatsOverview;
  periods: StatsPeriodSummary[];
  recent30Days: StatsDayPoint[];
  currentWeek: {
    completedDays: number;
    elapsedDays: number;
    days: StatsWeekDay[];
  };
  weeklyGoal: WeeklyTrainingGoal;
  longTerm: LongTermStatsTrend;
  modes: StatsModeSummary[];
}

export type RecallStatsModeFilter = "all" | "daily" | "practice" | "packs" | "archive";
export type RecallRankLabel =
  | "Photographic Memory"
  | "Flag Whisperer"
  | "Sharp Recall"
  | "Fading Memory"
  | "Blink and Missed It";

export interface RecallStatsOverview {
  completedRuns: number;
  bestPoints: number | null;
  averagePoints: number | null;
  bestRank: RecallRankLabel | null;
  currentDailyStreak: number;
  longestDailyStreak: number;
}

export interface RecallStatsPeriodSummary {
  key: StatsPeriodKey;
  label: string;
  averagePoints: number | null;
  completedRuns: number;
  changePoints: number | null;
}

export interface RecallStatsDayPoint {
  dateKey: string;
  bestPoints: number | null;
  averagePoints: number | null;
  completedRuns: number;
}

export interface RecallStatsWeekDay extends RecallStatsDayPoint {
  isToday: boolean;
  isFuture: boolean;
}

export interface RecallRankDistributionEntry {
  rank: RecallRankLabel;
  minimumPoints: number;
  maximumPoints: number;
  count: number;
  percent: number;
}

export interface RecallStatsModeSummary {
  key: RecallStatsModeFilter;
  label: string;
  count: number;
}

export interface RecallStatsDashboard {
  kind: "recall";
  generatedAt: string;
  activeMode: "recall";
  activeRecallMode: RecallStatsModeFilter;
  scoreScale: {
    min: 0;
    max: 450;
    unit: "points";
    rulesVersion: "recall-v1";
  };
  overview: RecallStatsOverview;
  periods: RecallStatsPeriodSummary[];
  recent30Days: RecallStatsDayPoint[];
  currentWeek: {
    completedDays: number;
    elapsedDays: number;
    days: RecallStatsWeekDay[];
  };
  weeklyGoal: WeeklyTrainingGoal;
  longTerm: LongTermStatsTrend;
  rankDistribution: RecallRankDistributionEntry[];
  recallModes: RecallStatsModeSummary[];
  modes: StatsModeSummary[];
}

export type BuildStatsModeFilter = "all" | "daily" | "practice" | "packs" | "archive";

export interface BuildStatsOverview {
  completedRuns: number;
  wins: number;
  winRate: number | null;
  averageAttempts: number | null;
  averageBestScore: number | null;
  firstTryWins: number;
  excludedRuns: number;
  legacyRuns: number;
}

export interface BuildStatsPeriodSummary {
  key: StatsPeriodKey;
  label: string;
  completedRuns: number;
  wins: number;
  winRate: number | null;
  averageAttempts: number | null;
  averageBestScore: number | null;
  changeWinRate: number | null;
}

export interface BuildStatsDayPoint {
  dateKey: string;
  completedRuns: number;
  wins: number;
  winRate: number | null;
  averageAttempts: number | null;
  averageBestScore: number | null;
}

export interface BuildStatsWeekDay extends BuildStatsDayPoint {
  isToday: boolean;
  isFuture: boolean;
}

export interface BuildStatsAttemptDistributionEntry {
  key: "attempt-1" | "attempt-2" | "attempt-3" | "attempt-4" | "attempt-5" | "attempt-6" | "failed";
  label: string;
  attempts: 1 | 2 | 3 | 4 | 5 | 6;
  status: "won" | "failed";
  count: number;
  percent: number;
}

export interface BuildStatsModeSummary {
  key: BuildStatsModeFilter;
  label: string;
  count: number;
}

export interface BuildStatsDashboard {
  kind: "build";
  generatedAt: string;
  activeMode: "build";
  activeBuildMode: BuildStatsModeFilter;
  scoreScale: {
    attemptsMin: 1;
    attemptsMax: 6;
    scoreMin: 0;
    scoreMax: 100;
    rulesVersion: "classic-build-v1";
  };
  overview: BuildStatsOverview;
  periods: BuildStatsPeriodSummary[];
  recent30Days: BuildStatsDayPoint[];
  currentWeek: {
    completedDays: number;
    elapsedDays: number;
    days: BuildStatsWeekDay[];
  };
  weeklyGoal: WeeklyTrainingGoal;
  longTerm: LongTermStatsTrend;
  attemptDistribution: BuildStatsAttemptDistributionEntry[];
  buildModes: BuildStatsModeSummary[];
  modes: StatsModeSummary[];
}

export interface BuildStatsHistoryAttempt {
  attempt: number;
  score: number;
  shapeCorrect: boolean;
  feedback: {
    correct: number;
    misplaced: number;
    absent: number;
  };
}

export interface BuildStatsHistoryItem {
  country: string;
  flagCode: string;
  mode: BuildPlayMode;
  dateKey: string | null;
  packTitle: string | null;
  contentVersion: string | null;
  status: Exclude<BuildRunStatus, "active">;
  attemptsUsed: number;
  bestScore: number;
  finalScore: number;
  completedAt: string;
  attempts: BuildStatsHistoryAttempt[];
}

export interface BuildStatsHistoryResponse {
  generatedAt: string;
  activeBuildMode: BuildStatsModeFilter;
  history: BuildStatsHistoryItem[];
  excludedRuns: number;
  legacyRuns: number;
  pagination: {
    pageSize: number;
    returned: number;
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
    snapshotAt: string;
  };
}

export interface RecallAnalysisSummary {
  analyzedRuns: number;
  analyzedRounds: number;
  excludedRuns: number;
  averagePoints: number | null;
  bestPoints: number | null;
  averageAccuracy: number | null;
  averageMemoryStrength: number | null;
  averageResponseMs: number | null;
  shapeCorrectPercent: number | null;
}

export interface RecallAnalysisRoundBreakdown {
  round: 1 | 2 | 3;
  difficulty: "Easy" | "Medium" | "Hard";
  maxPoints: 100 | 150 | 200;
  attempts: number;
  averagePoints: number | null;
  averageAccuracy: number | null;
  averageMemoryStrength: number | null;
  averageResponseMs: number | null;
  shapeCorrectPercent: number | null;
}

export interface RecallAnalysisFlagBreakdown {
  country: string;
  flagCode: string;
  attempts: number;
  averageAccuracy: number;
  bestAccuracy: number;
  averageMemoryStrength: number;
  averageResponseMs: number;
  shapeCorrectPercent: number;
  lastSeenAt: string;
}

export interface RecallAnalysisPackBreakdown {
  packKey: string;
  packTitle: string;
  contentVersion: string | null;
  runs: number;
  averagePoints: number;
  bestPoints: number;
  averageAccuracy: number;
  lastCompletedAt: string;
}

export interface RecallAnalysisHistoryRound {
  round: 1 | 2 | 3;
  country: string;
  flagCode: string;
  difficulty: "Easy" | "Medium" | "Hard";
  points: number;
  maxPoints: 100 | 150 | 200;
  accuracy: number;
  memoryStrength: number;
  responseMs: number;
  shapeCorrect: boolean;
}

export interface RecallAnalysisHistoryRun {
  completedAt: string;
  mode: RecallPlayMode;
  packKey: string | null;
  packTitle: string | null;
  dateKey: string | null;
  totalPoints: number;
  rank: RecallRankLabel;
  streak: number;
  rounds: RecallAnalysisHistoryRound[];
}

export interface RecallAnalysisResponse {
  privacy: "private";
  generatedAt: string;
  activeRecallMode: RecallStatsModeFilter;
  scoreScale: {
    min: 0;
    max: 450;
    unit: "points";
    rulesVersion: "recall-v1";
  };
  summary: RecallAnalysisSummary;
  roundBreakdown: RecallAnalysisRoundBreakdown[];
  flags: RecallAnalysisFlagBreakdown[];
  packs: RecallAnalysisPackBreakdown[];
  history: RecallAnalysisHistoryRun[];
  pagination: {
    pageSize: number;
    returned: number;
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
    snapshotAt: string;
  };
}

export type DailyRankingPeriod = "today";

export interface DailyRankingEntry {
  rank: number;
  displayName: string;
  points: number;
  averageScore: number;
  completedDays: number;
  grade: GradeLabel;
  streak: number;
  isViewer: boolean;
  sticker: { flagCode: string; country: string } | null;
  profileUrl: string | null;
}

export interface DailyRankingProfile {
  displayName: string | null;
  visible: boolean;
}

export interface DailyRankingResponse {
  generatedAt: string;
  nextDailyAt: string;
  period: DailyRankingPeriod;
  window: {
    startsOn: string;
    endsOn: string;
  };
  locked: boolean;
  puzzle: {
    dateKey: string;
    country: string;
  } | null;
  participantCount: number;
  publicEntryCount: number;
  entries: DailyRankingEntry[];
  viewer: DailyRankingProfile & {
    completedToday: boolean;
    privatePosition: number | null;
    score: number | null;
    grade: GradeLabel | null;
    streak: number;
    completedDays: number;
    publicRank: number | null;
  };
}

export interface DailyRankingProfileResponse {
  profile: DailyRankingProfile;
}

export type RecallRankingPeriod = "today" | "7-days";

export interface RecallRankingEntry {
  rank: number;
  displayName: string;
  points: number;
  averagePoints: number;
  completedDays: number;
  recallRank: RecallRankLabel;
  streak: number;
  isViewer: boolean;
  sticker: { flagCode: string; country: string } | null;
  profileUrl: string | null;
}

export interface RecallRankingProfile {
  displayName: string | null;
  visible: boolean;
}

export interface RecallRankingResponse {
  generatedAt: string;
  period: RecallRankingPeriod;
  window: {
    startsOn: string;
    endsOn: string;
  };
  locked: boolean;
  participantCount: number;
  publicEntryCount: number;
  entries: RecallRankingEntry[];
  viewer: RecallRankingProfile & {
    completedToday: boolean;
    privatePosition: number | null;
    points: number | null;
    recallRank: RecallRankLabel | null;
    streak: number;
    completedDays: number;
    publicRank: number | null;
  };
}

export interface RecallRankingProfileResponse {
  profile: RecallRankingProfile;
}

export interface StickerCollectible {
  id: string;
  packKey: string;
  packTitle: string;
  flagCode: string;
  country: string;
  earnedAt: string;
  equipped: boolean;
}

export interface TrophyCollectible {
  packKey: string;
  packSlug: string;
  packTitle: string;
  flagCount: number;
}

export interface CollectiblesResponse {
  serverNow: string;
  stickers: StickerCollectible[];
  trophies: TrophyCollectible[];
  equipped: StickerCollectible | null;
}

export type PublicProfileRulesVersion = "public-profile-v1";
export type PublicProfileMutationAction = "publish" | "update_name" | "unpublish" | "rotate";

export interface PublicProfileOwnerStateResponse {
  serverNow: string;
  rulesVersion: PublicProfileRulesVersion;
  accountRequired: boolean;
  displayName: string | null;
  enabled: boolean;
  profileKey: string | null;
  profileUrl: string | null;
  revision: number | null;
  publishedAt: string | null;
  updatedAt: string | null;
}

export interface PublicProfileMutationResponse extends PublicProfileOwnerStateResponse {
  action: PublicProfileMutationAction;
  deduplicated: boolean;
}

export interface PublicProfileResponse {
  rulesVersion: PublicProfileRulesVersion;
  generatedAt: string;
  displayName: string;
  equippedSticker: {
    flagCode: string;
    country: string;
    packTitle: string;
  } | null;
  draw: {
    completedDaily: number;
    bestScore: number;
    currentStreak: number;
    scoreScale: 100;
  };
  recall: {
    completedRuns: number;
    bestPoints: number | null;
    currentDailyStreak: number;
    scoreScale: 450;
  };
  collection: {
    stickers: number;
    trophies: number;
  };
  map: {
    lit: number;
    playable: number;
    editorialEntities: number;
  };
  trophies: TrophyCollectible[];
}

export interface PublicProfileViewerResponse {
  serverNow: string;
  rulesVersion: PublicProfileRulesVersion;
  accountRequired: boolean;
  isOwner: boolean;
  reportAvailable: boolean;
  safetySubjectKey: string | null;
}

export type GalleryVisibility = "visible" | "hidden";

export interface GalleryItem {
  id: number;
  mode: GameMode;
  country: string;
  flagCode: string;
  score: number;
  grade: GradeLabel;
  dateKey: string | null;
  packKey: string | null;
  packTitle: string | null;
  createdAt: string;
  hiddenAt: string | null;
  thumbnailUrl: string;
  drawingUrl: string;
}

export interface GalleryResponse {
  serverNow: string;
  privacy: "private";
  visibility: GalleryVisibility;
  visibilityCounts: Record<GalleryVisibility, number>;
  total: number;
  items: GalleryItem[];
  pagination: {
    pageSize: number;
    returned: number;
    hasMore: boolean;
    nextCursor: string | null;
    snapshotAt: string;
  };
  filters: {
    modes: GameMode[];
    countries: Array<{ code: string; name: string }>;
    packs: Array<{ key: string; title: string }>;
  };
}

export interface GalleryVisibilityResponse {
  resultId: number;
  hidden: boolean;
  hiddenAt: string | null;
}

export interface MapEntityProgress {
  code: string;
  name: string;
  playable: boolean;
  unlocked: boolean;
  bestScore: number | null;
}

export interface WorldMapResponse {
  serverNow: string;
  geographyVersion: "svg-maps-world-v2-editorial-247";
  threshold: 85;
  total: number;
  playable: number;
  unlocked: number;
  progressPercent: number;
  entities: MapEntityProgress[];
  equippedSticker: StickerCollectible | null;
}

export interface MapShareResponse {
  share: {
    title: string;
    text: string;
    unlocked: number;
    total: number;
    progressPercent: number;
    geographyVersion: "svg-maps-world-v2-editorial-247";
  };
}

export interface CreateResultShareResponse {
  share: {
    url: string;
    title: string;
    text: string;
    expiresAt: string;
  };
}

export interface PublicResultShareResponse {
  share: {
    mode: GameMode;
    score: number;
    grade: GradeLabel;
    country: string | null;
    dateKey: string | null;
    spoilerHidden: boolean;
    drawingDataUrl: string | null;
    createdAt: string;
    expiresAt: string;
    streak: number;
    sticker: { flagCode: string; country: string } | null;
  };
}

export type DrawChallengeSourceMode = "daily" | "practice";
export type DrawChallengeViewerRole = "creator" | "opponent" | "guest";

export interface DrawChallengePrompt {
  sourceMode: DrawChallengeSourceMode;
  country: string | null;
  usesCurrentDaily: boolean;
}

export interface DrawChallengeSide {
  score: number;
  grade: GradeLabel;
  drawingDataUrl: string;
  completedAt: string;
}

export interface DrawChallengeComparison {
  country: string;
  flagCode: string;
  referenceDataUrl: string;
  sourceMode: DrawChallengeSourceMode;
  winner: "creator" | "opponent" | "tie";
  viewerOutcome: "win" | "loss" | "tie";
  creator: DrawChallengeSide;
  opponent: DrawChallengeSide;
}

interface DrawChallengeViewBase {
  kind: DrawChallengeKind;
  serverNow: string;
  expiresAt: string;
  viewerRole: DrawChallengeViewerRole;
}

export interface DrawChallengeOpenView extends DrawChallengeViewBase {
  state: "open";
  prompt: DrawChallengePrompt;
  canAccept: boolean;
}

export type DrawChallengeAcceptedAction =
  | "wait_for_opponent"
  | "complete_current_daily"
  | "bind_saved_daily"
  | "draw_challenge";

interface DrawChallengeAcceptedParticipantView extends DrawChallengeViewBase {
  state: "accepted";
  prompt: DrawChallengePrompt;
  action: DrawChallengeAcceptedAction;
  waitingFor?: "acceptance" | "submission";
  puzzle: PuzzleResponse | null;
}

interface DrawChallengeClaimedView extends DrawChallengeViewBase {
  state: "accepted";
  action: "claimed";
  puzzle: null;
}

export type DrawChallengeAcceptedView =
  | DrawChallengeAcceptedParticipantView
  | DrawChallengeClaimedView;

export interface DrawChallengeCompletedView extends DrawChallengeViewBase {
  state: "completed";
  spoilerHidden: boolean;
  comparison: DrawChallengeComparison | null;
  growthAward: GrowthPlayAward | null;
}

export interface DrawChallengeExpiredView extends DrawChallengeViewBase {
  state: "expired";
}

export interface DrawChallengeCancelledView extends DrawChallengeViewBase {
  state: "cancelled";
  reason: "participant" | null;
}

export type DrawChallengeView =
  | DrawChallengeOpenView
  | DrawChallengeAcceptedView
  | DrawChallengeCompletedView
  | DrawChallengeExpiredView
  | DrawChallengeCancelledView;

export interface CreateDrawChallengeResponse {
  challenge: {
    kind: DrawChallengeKind;
    url: string;
    title: string;
    text: string;
    expiresAt: string;
    deduplicated: boolean;
  };
}

export interface DrawChallengeViewResponse {
  challenge: DrawChallengeView;
}

export interface DrawChallengeEntryResponse extends DrawChallengeViewResponse {
  deduplicated: boolean;
}

export type DrawChallengeHistoryProgress =
  | "waiting_for_friend"
  | "ready_to_draw"
  | "waiting_for_result"
  | "completed"
  | "expired"
  | "ended";

export interface DrawChallengeHistoryItem {
  round: number;
  attempt: number;
  kind: DrawChallengeKind;
  state: "open" | "accepted" | "completed" | "expired" | "cancelled";
  current: boolean;
  progress: DrawChallengeHistoryProgress;
  viewerRole: Exclude<DrawChallengeViewerRole, "guest">;
  outcome: "win" | "loss" | "tie" | null;
  ownScore: number | null;
  friendScore: number | null;
  createdAt: string;
  endedAt: string | null;
  url: string;
}

export interface DrawChallengeHistory {
  currentRound: number;
  currentAttempt: number;
  roundCount: number;
  attemptCount: number;
  canCancel: boolean;
  items: DrawChallengeHistoryItem[];
}

export interface DrawChallengeHistoryResponse {
  history: DrawChallengeHistory;
}

export interface DrawChallengeCancelRequest {
  requestId: string;
}

export interface DrawChallengeCancelResponse extends DrawChallengeViewResponse {
  deduplicated: boolean;
}

export interface RecallShareRound {
  round: number;
  difficulty: "Easy" | "Medium" | "Hard" | null;
  accuracy: number | null;
  multiplier: 1 | 1.5 | 2;
  points: number;
  country: string | null;
  flagCode: string | null;
  flagModelVersion: FlagModelVersion | null;
  canonicalAssetHash: CanonicalAssetHash | null;
}

export interface RecallShareSummary {
  mode: RecallPlayMode;
  packKey: string | null;
  packTitle: string | null;
  dateKey: string | null;
  spoilerHidden: boolean;
  totalPoints: number;
  maxPoints: 450;
  rank: string;
  streak: number;
  rounds: RecallShareRound[];
  expiresAt: string;
}

export interface CreateRecallShareResponse {
  share: {
    url: string;
    title: string;
    text: string;
    expiresAt: string;
    card: RecallShareSummary;
  };
}

export interface PublicRecallShareResponse {
  share: RecallShareSummary;
}

export interface DeleteDataResponse {
  deleted: true;
  deletedResults: number;
}

export interface AccountDataSummary {
  results: {
    total: number;
    daily: number;
    practice: number;
    packs: number;
    archive: number;
    challenge: number;
    bounty: number;
  };
  recallRuns: number;
  buildRuns: number;
  packFlags: number;
  stickers: number;
  trophies: number;
  eligiblePlays: number;
  totalGrowthSteps: number;
  archiveKeys: number;
  pendingRewards: number;
  accessGrants: number;
  archiveDays: number;
  completedArchiveDays: number;
  trainingGoals: number;
  bountyClaims: number;
  bountyRewards: number;
  bountyAccessGrants: number;
}

export interface AccountMergeConflicts {
  dailyResults: number;
  archiveResults: number;
  dailyRecallRuns: number;
  archiveRecallRuns: number;
  dailyBuildRuns: number;
  archiveBuildRuns: number;
  packFlags: number;
  accessGrants: number;
  archiveDays: number;
  publicProfile: number;
  trainingGoals: number;
  bountyClaims: number;
  bountyRewards: number;
  total: number;
}

export interface RecoveryAccountView {
  identityMethod: "recovery" | "password";
  credential: {
    identifier: string;
  } | null;
  createdAt: string;
  linkedDevices: number;
  devices: RecoveryDeviceView[];
  recoveryCodeHint: string;
  oauthAvailable: boolean;
  oauthProvidersAvailable: AccountOAuthAvailability;
  connectedOAuthProviders: AccountOAuthProvider[];
  publicDisplayName: string | null;
  rankingVisible: boolean;
  recallRankingVisible: boolean;
}

export type AccountOAuthProvider = "google" | "apple";

export interface AccountOAuthAvailability {
  google: boolean;
  apple: boolean;
}

export type OAuthAccountReviewMode =
  | "new-account"
  | "add-provider"
  | "already-linked"
  | "merge"
  | "conflict";

export interface OAuthAccountReviewResponse {
  serverNow: string;
  expiresAt: string;
  provider: AccountOAuthProvider;
  providerLabel: "Google" | "Apple";
  mode: OAuthAccountReviewMode;
  reviewDigest: `sha256:${string}`;
  source: AccountDataSummary;
  destination: AccountDataSummary;
  combined: AccountDataSummary;
  conflicts: AccountMergeConflicts;
  rulesVersion: "account-merge-v2";
  rules: string[];
}

export interface OAuthAccountConfirmResponse extends AccountStateResponse {
  oauth: {
    provider: AccountOAuthProvider;
    mode: Exclude<OAuthAccountReviewMode, "conflict">;
    merged: boolean;
  };
}

export interface RecoveryDeviceView {
  id: string;
  linkedAt: string;
  lastSeenAt: string;
  current: boolean;
  primary: boolean;
  canRevoke: boolean;
}

export interface AccountStateResponse {
  serverNow: string;
  oauthProvidersAvailable: AccountOAuthAvailability;
  account: RecoveryAccountView | null;
  data: AccountDataSummary;
}

export interface PasswordAccountResponse extends AccountStateResponse {
  passwordAccount: {
    created: boolean;
    merged: boolean;
  };
}

export interface AccountSessionResponse {
  signedIn: boolean;
}

export interface CreateRecoveryAccountResponse extends AccountStateResponse {
  recoveryCode: string;
}

export interface RotateRecoveryCodeResponse extends AccountStateResponse {
  recoveryCode: string;
}

export interface RevokeAccountDeviceResponse extends AccountStateResponse {
  revoked: {
    deviceId: string;
    current: boolean;
  };
}

export interface AccountMergePreviewResponse {
  serverNow: string;
  rulesVersion: "account-merge-v2";
  mergeToken: string;
  expiresAt: string;
  source: AccountDataSummary;
  destination: AccountDataSummary;
  combined: AccountDataSummary;
  conflicts: AccountMergeConflicts;
  rules: string[];
}

export interface AccountMergeResponse extends AccountStateResponse {
  merge: {
    mergedAt: string;
    conflicts: AccountMergeConflicts;
    deduplicated: boolean;
  };
}

export interface AccountExportResponse {
  version: "account-export-v2";
  exportedAt: string;
  account: RecoveryAccountView;
  summary: AccountDataSummary;
  data: Record<string, unknown>;
}

export interface DeleteAccountResponse {
  deleted: true;
  deletedResults: number;
  deletedDevices: number;
}

export type FriendInviteRulesVersion = "friend-invite-v1";

export interface FriendInviteLinkView {
  url: string;
  createdAt: string;
  expiresAt: string;
}

export interface FriendConnectionView {
  role: "inviter" | "invitee";
  displayName: string | null;
  profileUrl: string | null;
  safetySubjectKey: string;
  acceptedAt: string;
  sharedChallenges: number;
  sharedDays: number;
  lastSharedAt: string | null;
}

export interface FriendInviteMeResponse {
  serverNow: string;
  rulesVersion: FriendInviteRulesVersion;
  accountRequired: boolean;
  invite: FriendInviteLinkView | null;
  summary: {
    acceptedConnections: number;
    sharedChallenges: number;
    sharedDays: number;
  };
  connections: FriendConnectionView[];
}

export interface FriendInviteMutationResponse extends FriendInviteMeResponse {
  deduplicated: boolean;
}

export interface PublicFriendInviteResponse {
  serverNow: string;
  rulesVersion: FriendInviteRulesVersion;
  invite: {
    status: "active" | "expired" | "revoked";
    displayName: string | null;
    expiresAt: string | null;
  };
}

export interface AcceptFriendInviteResponse {
  serverNow: string;
  rulesVersion: FriendInviteRulesVersion;
  accepted: true;
  deduplicated: boolean;
  displayName: string | null;
  acceptedAt: string;
  next: {
    playPath: "/";
    accountPath: "/account/";
  };
}

export type PrivateLeagueRulesVersion = "private-league-v1";
export type PrivateLeagueJoinPolicy = "open" | "approval";
export type PrivateLeagueStatus = "active" | "closed";
export type PrivateLeagueRole = "owner" | "member";
export type PrivateLeagueMemberStatus =
  | "active"
  | "pending"
  | "left"
  | "removed"
  | "rejected";
export type PrivateLeagueRankingPeriod = "today" | "7-days";

export interface PrivateLeagueViewer {
  memberId: string;
  role: PrivateLeagueRole;
  status: PrivateLeagueMemberStatus;
}

export interface PrivateLeagueSummary {
  id: string;
  name: string;
  status: PrivateLeagueStatus;
  joinPolicy: PrivateLeagueJoinPolicy;
  maxMembers: 25;
  memberCount: number;
  pendingCount: number;
  viewer: PrivateLeagueViewer;
  createdAt: string;
  closedAt: string | null;
}

export interface PrivateLeagueCenterResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  prerequisites: {
    accountConnected: boolean;
    publicDisplayName: string | null;
  };
  leagues: PrivateLeagueSummary[];
}

export interface PrivateLeagueInviteCapability {
  code: string;
  url: string;
}

export interface CreatePrivateLeagueResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  league: PrivateLeagueSummary;
  invite: PrivateLeagueInviteCapability;
  deduplicated: boolean;
}

export interface PrivateLeagueMemberView {
  id: string;
  displayName: string;
  role: PrivateLeagueRole;
  status: PrivateLeagueMemberStatus;
  joinedAt: string | null;
  requestedAt: string;
  exitedAt: string | null;
  profileAvailable: boolean;
  isViewer: boolean;
  blocked: boolean;
  profileUrl: string | null;
  safetySubjectKey: string | null;
}

export interface PrivateLeagueRankingEntry {
  rank: number | null;
  memberId: string;
  displayName: string;
  role: PrivateLeagueRole;
  memberStatus: PrivateLeagueMemberStatus;
  former: boolean;
  completedToday: boolean;
  points: number;
  averageScore: number | null;
  completedDays: number;
  isViewer: boolean;
  blocked: boolean;
}

export type SocialSafetyRulesVersion = "social-safety-v1";
export type SocialSafetySource = "friend" | "league" | "profile";
export type SocialReportReason =
  | "abusive-name"
  | "impersonation"
  | "harassment"
  | "spam"
  | "other";

export interface SocialBlockView {
  subjectKey: string;
  displayName: string;
  blockedAt: string;
}

export interface SocialSafetyStateResponse {
  serverNow: string;
  rulesVersion: SocialSafetyRulesVersion;
  accountRequired: boolean;
  blocks: SocialBlockView[];
}

export interface SocialBlockMutationResponse extends SocialSafetyStateResponse {
  action: "block" | "unblock";
  deduplicated: boolean;
}

export interface SocialReportMutationResponse {
  serverNow: string;
  rulesVersion: SocialSafetyRulesVersion;
  received: true;
  source: SocialSafetySource;
  reason: SocialReportReason;
  reportedAt: string;
  deduplicated: boolean;
}

export interface PrivateLeagueDetailResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  period: PrivateLeagueRankingPeriod;
  window: { startsOn: string; endsOn: string };
  league: PrivateLeagueSummary;
  invite: PrivateLeagueInviteCapability | null;
  stats: {
    members: number;
    pending: number;
    completedToday: number;
  };
  members: PrivateLeagueMemberView[];
  ranking: PrivateLeagueRankingEntry[];
}

export interface PrivateLeagueMutationResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  leagueId: string;
  action:
    | "set-policy"
    | "close"
    | "rotate-code"
    | "approve"
    | "reject"
    | "remove"
    | "leave";
  deduplicated: boolean;
  invite: PrivateLeagueInviteCapability | null;
}

export interface PublicPrivateLeagueInviteResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  invite: {
    status: "active" | "closed" | "full";
    name: string;
    ownerDisplayName: string;
    joinPolicy: PrivateLeagueJoinPolicy;
    memberCount: number;
    maxMembers: 25;
  };
}

export interface JoinPrivateLeagueResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  league: { id: string; name: string };
  outcome: "joined" | "pending" | "already-member";
  deduplicated: boolean;
  next: { accountPath: "/account/" };
}

export interface PrivateLeaguePublicProfileResponse {
  serverNow: string;
  rulesVersion: PrivateLeagueRulesVersion;
  member: {
    id: string;
    displayName: string;
    equippedSticker: StickerCollectible | null;
  };
  worldMap: Pick<
    WorldMapResponse,
    | "geographyVersion"
    | "threshold"
    | "total"
    | "playable"
    | "unlocked"
    | "progressPercent"
  >;
  stickers: StickerCollectible[];
  trophies: CollectiblesResponse["trophies"];
  stats: ApiStats;
}

export type PartyDrawRulesVersion = "party-draw-v1";
export type PartyRecallRulesVersion = "party-recall-v1";
export type PartySpyRulesVersion = "party-spy-v1";
export type PartyRulesVersion =
  | PartyDrawRulesVersion
  | PartyRecallRulesVersion
  | PartySpyRulesVersion;
export type PartyMode = "draw" | "recall" | "spy";
export type PartyRecallDifficulty = "easy" | "medium" | "hard";
export type PartyPoolRulesVersion = "party-pool-v1";
export type PartyPoolType = "classics" | "world" | "growth-pack" | "live-event";
export type PartyPoolVersion = "party-classics-v1" | "party-world-v1" | PackContentVersion;
export interface PartyPoolSummary {
  rulesVersion: PartyPoolRulesVersion;
  id: string;
  type: PartyPoolType;
  title: string;
  flagCount: number;
  contentVersion: PartyPoolVersion;
}
export type PartyLobbyStatus =
  | "lobby"
  | "round-active"
  | "round-result"
  | "completed"
  | "closed";
export type PartyPlayerRole = "host" | "player";
export type PartyPlayerStatus = "active" | "eliminated" | "left" | "deleted";
export type PartyConnectionState = "connected" | "reconnecting" | "disconnected";

export interface PartyCapabilityView {
  roomCode: string;
  inviteUrl: string;
}

export interface PartyPlayerView {
  id: string;
  displayName: string;
  role: PartyPlayerRole;
  status: PartyPlayerStatus;
  ready: boolean;
  connectionState: PartyConnectionState;
  health: number;
  points: number;
  spyEscapes: number;
  correctSpyVotes: number;
  lastRoundScore: number | null;
  placement: number | null;
  isViewer: boolean;
  joinedAt: string;
}

export interface PartyRoundSubmissionView {
  playerId: string;
  displayName: string;
  submitted: boolean;
  score: number;
  damage: number;
  placement: number;
  drawingDataUrl: string | null;
}

export type PartySpyRole = "operative" | "spy";
export type PartySpyPhase = "prepare" | "briefing" | "drawing" | "voting" | "result";
export type PartySpyLayoutHint = "bands" | "crosses" | "focus" | "split";
export type PartySpyColourHint = "two" | "three" | "four-plus";

export interface PartySpyRegionRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PartySpyRegionView {
  playerId: string;
  displayName: string;
  turnIndex: number;
  regionIndex: number;
  regionLabel: string;
  rect: PartySpyRegionRect;
  startsAt: string;
  locksAt: string;
  status: "waiting" | "active" | "submitted" | "timed-out";
  drawingDataUrl: string | null;
}

export interface PartySpyVoteResultView {
  voterPlayerId: string;
  voterDisplayName: string;
  targetPlayerId: string | null;
  targetDisplayName: string | null;
}

export interface PartySpyRoundStateView {
  phase: PartySpyPhase;
  prepareEndsAt: string;
  briefingStartsAt: string;
  briefingEndsAt: string;
  votingStartsAt: string;
  votingEndsAt: string;
  currentTurn: number | null;
  viewerRole: PartySpyRole;
  viewerTurnIndex: number;
  viewerRegionIndex: number;
  viewerCanDraw: boolean;
  viewerHint: {
    layout: PartySpyLayoutHint;
    colours: PartySpyColourHint;
  } | null;
  viewerBriefingTarget: {
    flagCode: string;
    flagModelVersion: FlagModelVersion;
    canonicalAssetHash: CanonicalAssetHash;
  } | null;
  viewerVote: {
    submitted: boolean;
    targetPlayerId: string | null;
  } | null;
  regions: PartySpyRegionView[];
  votes: PartySpyVoteResultView[];
  spyPlayerId: string | null;
  caught: boolean | null;
  operativeVotesForSpy: number | null;
}

export interface PartyRoundView {
  id: string;
  index: number;
  status: "active" | "result";
  mode: PartyMode;
  puzzle: {
    country: string;
    flagCode: string;
    flagModelVersion: FlagModelVersion;
    canonicalAssetHash: CanonicalAssetHash;
    algorithmVersion: string;
  } | null;
  startsAt: string;
  locksAt: string;
  flashStartsAt: string | null;
  flashEndsAt: string | null;
  flashTarget: {
    flagCode: string;
    flagModelVersion: FlagModelVersion;
    canonicalAssetHash: CanonicalAssetHash;
  } | null;
  lockedAt: string | null;
  submissionNonce: string | null;
  viewerSubmitted: boolean;
  viewerDraft: {
    drawingDataUrl: string;
    drawingTimeline: DrawingTimeline;
    savedAt: string;
  } | null;
  highestScore: number | null;
  submissions: PartyRoundSubmissionView[];
  spy: PartySpyRoundStateView | null;
}

export interface PartyLobbyStateResponse {
  serverNow: string;
  serverSequence: number;
  rulesVersion: PartyRulesVersion;
  lobby: {
    id: string;
    status: PartyLobbyStatus;
    mode: PartyMode;
    recallDifficulty: PartyRecallDifficulty | null;
    poolVersion: PartyPoolVersion;
    pool: PartyPoolSummary;
    maxPlayers: 4 | 6;
    maxRounds: 4 | 10;
    currentRound: number;
    createdAt: string;
    expiresAt: string;
    completedAt: string | null;
  };
  viewer: {
    playerId: string;
    role: PartyPlayerRole;
    status: PartyPlayerStatus;
    ready: boolean;
    poolOptions: PartyPoolSummary[];
  };
  capability: PartyCapabilityView;
  players: PartyPlayerView[];
  round: PartyRoundView | null;
  growthAward: GrowthPlayAward | null;
}

export interface CreatePartyLobbyResponse extends PartyLobbyStateResponse {
  deduplicated: boolean;
}

export interface JoinPartyLobbyResponse extends PartyLobbyStateResponse {
  outcome: "joined" | "already-joined";
  deduplicated: boolean;
}

export interface PublicPartyInviteResponse {
  serverNow: string;
  rulesVersion: PartyRulesVersion;
  invite: {
    status: "available" | "full" | "unavailable";
    hostDisplayName: string;
    playerCount: number;
    maxPlayers: 4 | 6;
    mode: "Draw Battle" | "Recall Battle" | "Spy";
    recallDifficulty: PartyRecallDifficulty | null;
    poolTitle: string;
    poolFlagCount: number;
  };
}

export type PartyRecapRulesVersion = "party-recap-v1";
export type PartyRecapConsentStatus = "not-given" | "consented" | "withdrawn";

export interface PartyRecapStandingView {
  key: string;
  displayName: string;
  placement: number;
  points: number;
  health: number | null;
  spyEscapes: number | null;
  correctSpyVotes: number | null;
  status: "active" | "eliminated" | "left";
  isViewer?: boolean;
}

export interface PartyRecapSubmissionView {
  playerKey: string;
  displayName: string;
  submitted: boolean;
  score: number | null;
  damage: number | null;
  placement: number | null;
  drawingDataUrl: string | null;
}

export interface PartyRecapSpyRegionView {
  playerKey: string;
  displayName: string;
  regionIndex: number;
  regionLabel: string;
  drawingDataUrl: string | null;
}

export interface PartyRecapRoundView {
  key: string;
  index: number;
  country: string;
  flagCode: string;
  winners: string[];
  highestScore: number | null;
  submissions: PartyRecapSubmissionView[];
  spy: {
    regions: PartyRecapSpyRegionView[];
    spyPlayerKey: string;
    spyDisplayName: string;
    caught: boolean;
    operativeVotesForSpy: number;
  } | null;
}

export interface PartyRecapBaseResponse {
  rulesVersion: PartyRecapRulesVersion;
  serverNow: string;
  recap: {
    mode: PartyMode;
    recallDifficulty: PartyRecallDifficulty | null;
    pool: PartyPoolSummary;
    completedAt: string;
    expiresAt: string;
    roundCount: number;
    standings: PartyRecapStandingView[];
    rounds: PartyRecapRoundView[];
  };
}

export interface PartyPrivateRecapResponse extends PartyRecapBaseResponse {
  visibility: "private";
  viewer: {
    role: PartyPlayerRole;
    consentStatus: PartyRecapConsentStatus;
  };
  consent: {
    agreed: number;
    required: number;
    allConsented: boolean;
  };
  publication: {
    status: "unpublished" | "published" | "revoked" | "expired";
    shareUrl: string | null;
    publishedAt: string | null;
    expiresAt: string | null;
    canPublish: boolean;
    canRevoke: boolean;
  };
  deduplicated?: boolean;
}

export interface PartyPublicRecapResponse extends PartyRecapBaseResponse {
  visibility: "public";
}

export type PartyMutationAction =
  | "configure"
  | "ready"
  | "start"
  | "advance"
  | "heartbeat"
  | "leave"
  | "close";

export interface PartyEventView {
  eventId: string;
  lobbyId: string;
  serverSequence: number;
  serverTime: string;
  type:
    | "lobby.state"
    | "lobby.player.joined"
    | "lobby.player.left"
    | "lobby.player.ready"
    | "lobby.configured"
    | "round.prepare"
    | "round.start"
    | "round.lock"
    | "round.result"
    | "spy.briefing"
    | "spy.turn"
    | "spy.region.locked"
    | "spy.voting"
    | "spy.vote.received"
    | "spy.result"
    | "player.connection.changed"
    | "player.reconnected"
    | "match.result"
    | "lobby.closed";
  payload: Record<string, string | number | boolean | null>;
}

export type PrivateActivityRulesVersion = "private-activity-v1";
export type PrivateActivityCategory = "friend" | "challenge" | "league";
export type PrivateActivityKind =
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

export interface PrivateActivityEventView {
  eventKey: string;
  category: PrivateActivityCategory;
  kind: PrivateActivityKind;
  title: string;
  body: string;
  actionUrl: string;
  occurredAt: string;
  readAt: string | null;
}

export interface PrivateActivityInboxResponse {
  serverNow: string;
  rulesVersion: PrivateActivityRulesVersion;
  accountRequired: boolean;
  retentionDays: 30;
  maxEvents: 100;
  unreadCount: number;
  events: PrivateActivityEventView[];
}

export interface PrivateActivityMutationResponse extends PrivateActivityInboxResponse {
  deduplicated: boolean;
  markedRead: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
