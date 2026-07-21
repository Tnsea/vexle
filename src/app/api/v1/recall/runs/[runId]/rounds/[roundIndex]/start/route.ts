import { NextResponse } from "next/server";

import { apiError, privateNoStore, rejectCrossOriginMutation } from "@/server/http";
import { RecallServiceError, startRecallRound } from "@/server/recall-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RecallRoundRouteContext {
  params: Promise<{ runId: string; roundIndex: string }>;
}

export async function POST(request: Request, context: RecallRoundRouteContext) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateNoStore(rejected);
  const { runId, roundIndex: rawRoundIndex } = await context.params;
  const roundIndex = Number(rawRoundIndex);
  if (!Number.isInteger(roundIndex) || roundIndex < 1 || roundIndex > 3) {
    return privateNoStore(apiError(400, "INVALID_ROUND", "Recall round must be 1, 2, or 3."));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(NextResponse.json<RecallRunResponse>(
      await startRecallRound(sessionId, runId, roundIndex),
    ));
  } catch (error) {
    if (error instanceof RecallServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Recall round could not be started."));
  }
}
