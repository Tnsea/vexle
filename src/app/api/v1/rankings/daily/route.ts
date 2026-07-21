import { NextResponse } from "next/server";

import { getDailyRanking } from "@/server/ranking-service";
import { getOrCreateSessionId } from "@/server/session";
import type { ApiErrorResponse, DailyRankingResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  Vary: "Cookie",
} as const;

function privateError(status: number, code: string, message: string) {
  return NextResponse.json<ApiErrorResponse>(
    { error: { code, message } },
    { status, headers: PRIVATE_HEADERS },
  );
}

export async function GET(request: Request) {
  const period = new URL(request.url).searchParams.get("period");
  if (period !== null && period !== "today") {
    return privateError(
      400,
      "INVALID_RANKING_PERIOD",
      "Only today's Daily ranking is available.",
    );
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<DailyRankingResponse>(await getDailyRanking(sessionId), {
      headers: PRIVATE_HEADERS,
    });
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The Daily ranking could not be loaded.");
  }
}
