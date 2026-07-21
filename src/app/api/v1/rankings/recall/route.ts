import { NextResponse } from "next/server";

import { isRecallRankingPeriod } from "@/lib/recall-ranking";
import { apiError } from "@/server/http";
import { getRecallRanking } from "@/server/recall-ranking-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallRankingResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const period = new URL(request.url).searchParams.get("period") ?? "today";
  if (!isRecallRankingPeriod(period)) {
    return apiError(400, "INVALID_RANKING_PERIOD", "The requested Recall ranking period is invalid.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<RecallRankingResponse>(await getRecallRanking(sessionId, period), {
      headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
    });
  } catch {
    return apiError(500, "INTERNAL_ERROR", "The Recall ranking could not be loaded.");
  }
}
