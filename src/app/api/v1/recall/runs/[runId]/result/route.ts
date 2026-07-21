import { NextResponse } from "next/server";

import { apiError, privateNoStore } from "@/server/http";
import { getRecallRun, RecallServiceError } from "@/server/recall-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RecallRunRouteContext {
  params: Promise<{ runId: string }>;
}

export async function GET(_request: Request, context: RecallRunRouteContext) {
  const { runId } = await context.params;
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(
      NextResponse.json<RecallRunResponse>(await getRecallRun(sessionId, runId)),
    );
  } catch (error) {
    if (error instanceof RecallServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Recall run could not be restored."));
  }
}
