import { NextResponse } from "next/server";
import { z } from "zod";

import { BuildServiceError, getBuildRun } from "@/server/build-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { BuildRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface BuildRunContext { params: Promise<{ runId: string }> }

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  return privateNoStoreNoReferrer(response);
}

export async function GET(_request: Request, context: BuildRunContext) {
  const { runId } = await context.params;
  if (!z.string().uuid().safeParse(runId).success) {
    return privateResponse(apiError(404, "BUILD_RUN_NOT_FOUND", "This Build run does not exist."));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateResponse(NextResponse.json<BuildRunResponse>(await getBuildRun(sessionId, runId)));
  } catch (error) {
    if (error instanceof BuildServiceError) return privateResponse(apiError(error.status, error.code, error.message));
    return privateResponse(apiError(500, "INTERNAL_ERROR", "The Build run could not be loaded."));
  }
}
