import { NextResponse } from "next/server";
import { z } from "zod";

import { BuildServiceError, submitBuildAttempt } from "@/server/build-service";
import { apiError, privateNoStoreNoReferrer, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import { PackServiceError } from "@/server/pack-service";
import type { BuildRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const attemptSchema = z.object({
  clientAttemptId: z.string().uuid(),
  templateId: z.string().min(1).max(40),
  colorsByRegion: z.record(z.string().min(1).max(40), z.string().regex(/^#[0-9a-f]{6}$/i)),
}).strict();

interface BuildAttemptContext { params: Promise<{ runId: string }> }

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  return privateNoStoreNoReferrer(response);
}

export async function POST(request: Request, context: BuildAttemptContext) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateResponse(rejected);
  const { runId } = await context.params;
  if (!z.string().uuid().safeParse(runId).success) {
    return privateResponse(apiError(404, "BUILD_RUN_NOT_FOUND", "This Build run does not exist."));
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = attemptSchema.safeParse(body);
  if (!parsed.success) {
    return privateResponse(apiError(400, "INVALID_REQUEST", "A complete structured Build attempt is required."));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateResponse(NextResponse.json<BuildRunResponse>(
      await submitBuildAttempt(sessionId, runId, parsed.data),
    ));
  } catch (error) {
    if (error instanceof PackServiceError) return privateResponse(apiError(error.status, error.code, error.message));
    if (error instanceof BuildServiceError) return privateResponse(apiError(error.status, error.code, error.message));
    return privateResponse(apiError(500, "INTERNAL_ERROR", "The Build attempt could not be saved."));
  }
}
