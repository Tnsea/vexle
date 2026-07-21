import {
  isTrainingGoalFamilyScope,
  isTrainingGoalTarget,
} from "@/lib/training-goals";
import { getDatabase, type TrainingGoalRow } from "@/server/db";
import type {
  TrainingGoalConfig,
  TrainingGoalFamily,
  TrainingGoalResponse,
  TrainingGoalScope,
} from "@/types/api";

export class TrainingGoalServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function assertGoalKey(family: unknown, scope: unknown): asserts family is TrainingGoalFamily {
  if (!isTrainingGoalFamilyScope(family, scope)) {
    throw new TrainingGoalServiceError(
      400,
      "INVALID_TRAINING_GOAL",
      "That weekly goal family and scope combination is not supported.",
    );
  }
}

function toConfig(row: TrainingGoalRow): TrainingGoalConfig {
  return {
    family: row.family,
    scope: row.scope,
    targetActiveDays: row.target_active_days,
    rulesVersion: row.rules_version,
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at).toISOString(),
  };
}

function response(row: TrainingGoalRow | undefined, now: Date): TrainingGoalResponse {
  return {
    serverNow: now.toISOString(),
    goal: row ? toConfig(row) : null,
  };
}

export async function getTrainingGoal(
  sessionId: string,
  family: TrainingGoalFamily,
  scope: TrainingGoalScope,
  now = new Date(),
) {
  assertGoalKey(family, scope);
  return response(await getDatabase().getTrainingGoal(sessionId, family, scope), now);
}

export async function saveTrainingGoal(
  sessionId: string,
  input: {
    family: TrainingGoalFamily;
    scope: TrainingGoalScope;
    targetActiveDays: number;
  },
  now = new Date(),
) {
  assertGoalKey(input.family, input.scope);
  if (!isTrainingGoalTarget(input.targetActiveDays)) {
    throw new TrainingGoalServiceError(
      400,
      "INVALID_TRAINING_GOAL",
      "A weekly goal must be a whole number from 1 through 7 active days.",
    );
  }
  return response(
    await getDatabase().setTrainingGoal({
      sessionId,
      family: input.family,
      scope: input.scope,
      targetActiveDays: input.targetActiveDays,
      now: now.getTime(),
    }),
    now,
  );
}

export async function removeTrainingGoal(
  sessionId: string,
  family: TrainingGoalFamily,
  scope: TrainingGoalScope,
  now = new Date(),
) {
  assertGoalKey(family, scope);
  await getDatabase().deleteTrainingGoal(sessionId, family, scope);
  return response(undefined, now);
}
