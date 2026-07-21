import type {
  TrainingGoalFamily,
  TrainingGoalRulesVersion,
  TrainingGoalScope,
  WeeklyTrainingGoal,
} from "@/types/api";

export const TRAINING_GOAL_RULES_VERSION: TrainingGoalRulesVersion =
  "weekly-active-days-v1";

export const TRAINING_GOAL_FAMILIES = ["draw", "recall", "build"] as const;
export const DRAW_TRAINING_GOAL_SCOPES = [
  "all",
  "daily",
  "practice",
  "packs",
  "archive",
] as const;
export const RUN_TRAINING_GOAL_SCOPES = ["all", "daily", "practice", "packs"] as const;

const DAY_MS = 86_400_000;

export function isTrainingGoalFamily(value: unknown): value is TrainingGoalFamily {
  return typeof value === "string" && TRAINING_GOAL_FAMILIES.includes(
    value as TrainingGoalFamily,
  );
}

export function isTrainingGoalScope(value: unknown): value is TrainingGoalScope {
  return typeof value === "string" && DRAW_TRAINING_GOAL_SCOPES.includes(
    value as TrainingGoalScope,
  );
}

export function isTrainingGoalFamilyScope(
  family: unknown,
  scope: unknown,
): family is TrainingGoalFamily {
  if (!isTrainingGoalFamily(family) || !isTrainingGoalScope(scope)) return false;
  return family === "draw" || scope !== "archive";
}

export function isTrainingGoalTarget(value: unknown): value is number {
  return Number.isInteger(value) && Number(value) >= 1 && Number(value) <= 7;
}

export function trainingGoalWeek(now = new Date()) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const mondayOffset = (now.getUTCDay() + 6) % 7;
  const startsAt = today - mondayOffset * DAY_MS;
  return {
    weekStartsOn: new Date(startsAt).toISOString().slice(0, 10),
    weekEndsOn: new Date(startsAt + 6 * DAY_MS).toISOString().slice(0, 10),
  };
}

export function buildWeeklyTrainingGoal(
  family: TrainingGoalFamily,
  scope: TrainingGoalScope,
  completedActiveDays: number,
  targetActiveDays: number | null,
  now = new Date(),
): WeeklyTrainingGoal {
  const completed = Math.max(0, Math.min(7, Math.trunc(completedActiveDays)));
  const target = isTrainingGoalTarget(targetActiveDays) ? targetActiveDays : null;
  return {
    family,
    scope,
    targetActiveDays: target,
    completedActiveDays: completed,
    achieved: target !== null && completed >= target,
    ...trainingGoalWeek(now),
    rulesVersion: TRAINING_GOAL_RULES_VERSION,
  };
}
