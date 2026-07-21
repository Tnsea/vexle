import { NextResponse } from "next/server";
import { z } from "zod";

import { isTrainingGoalFamilyScope } from "@/lib/training-goals";
import { rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import {
  getTrainingGoal,
  removeTrainingGoal,
  saveTrainingGoal,
  TrainingGoalServiceError,
} from "@/server/training-goal-service";
import type {
  ApiErrorResponse,
  TrainingGoalFamily,
  TrainingGoalResponse,
  TrainingGoalScope,
} from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = { "Cache-Control": "private, no-store", Vary: "Cookie" } as const;

const goalSchema = z.object({
  family: z.enum(["draw", "recall", "build"]),
  scope: z.enum(["all", "daily", "practice", "packs", "archive"]),
  targetActiveDays: z.number().int().min(1).max(7),
}).strict();

function privateJson<T>(body: T, status = 200) {
  return NextResponse.json(body, { status, headers: PRIVATE_HEADERS });
}

function error(status: number, code: string, message: string) {
  return privateJson<ApiErrorResponse>({ error: { code, message } }, status);
}

function rejectedMutation(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (!rejected) return null;
  rejected.headers.set("Cache-Control", PRIVATE_HEADERS["Cache-Control"]);
  rejected.headers.set("Vary", PRIVATE_HEADERS.Vary);
  return rejected;
}

function goalKey(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const family = searchParams.get("family");
  const scope = searchParams.get("scope");
  if (!isTrainingGoalFamilyScope(family, scope)) return null;
  return {
    family: family as TrainingGoalFamily,
    scope: scope as TrainingGoalScope,
  };
}

function serviceError(cause: unknown) {
  if (cause instanceof TrainingGoalServiceError) {
    return error(cause.status, cause.code, cause.message);
  }
  console.error("Weekly training goal request failed", cause);
  return error(500, "TRAINING_GOAL_UNAVAILABLE", "The weekly goal could not be updated.");
}

export async function GET(request: Request) {
  const key = goalKey(request);
  if (!key) {
    return error(
      400,
      "INVALID_TRAINING_GOAL",
      "A supported weekly goal family and scope are required.",
    );
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateJson<TrainingGoalResponse>(
      await getTrainingGoal(sessionId, key.family, key.scope),
    );
  } catch (cause) {
    return serviceError(cause);
  }
}

export async function PUT(request: Request) {
  const rejected = rejectedMutation(request);
  if (rejected) return rejected;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return error(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = goalSchema.safeParse(body);
  if (!parsed.success || !isTrainingGoalFamilyScope(parsed.data.family, parsed.data.scope)) {
    return error(
      400,
      "INVALID_TRAINING_GOAL",
      "Choose 1 through 7 active days for a supported Stats family and scope.",
    );
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateJson<TrainingGoalResponse>(await saveTrainingGoal(sessionId, parsed.data));
  } catch (cause) {
    return serviceError(cause);
  }
}

export async function DELETE(request: Request) {
  const rejected = rejectedMutation(request);
  if (rejected) return rejected;
  const key = goalKey(request);
  if (!key) {
    return error(
      400,
      "INVALID_TRAINING_GOAL",
      "A supported weekly goal family and scope are required.",
    );
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateJson<TrainingGoalResponse>(
      await removeTrainingGoal(sessionId, key.family, key.scope),
    );
  } catch (cause) {
    return serviceError(cause);
  }
}
