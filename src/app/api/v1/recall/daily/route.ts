import { NextResponse } from "next/server";

import { getDailyRecallState, RecallServiceError } from "@/server/recall-service";
import { apiError, privateNoStore } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallStateResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(
      NextResponse.json<RecallStateResponse>(await getDailyRecallState(sessionId)),
    );
  } catch (error) {
    if (error instanceof RecallServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "Daily Recall could not be loaded."));
  }
}
