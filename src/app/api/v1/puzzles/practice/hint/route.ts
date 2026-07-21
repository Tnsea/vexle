import { NextResponse } from "next/server";

import { GameServiceError, getPracticeHint } from "@/server/game-service";
import { apiError } from "@/server/http";
import type { PracticeHintResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const puzzleId = new URL(request.url).searchParams.get("puzzleId");
  if (!puzzleId || puzzleId.length > 80) {
    return apiError(400, "INVALID_REQUEST", "A valid practice puzzle ID is required.");
  }

  try {
    return NextResponse.json<PracticeHintResponse>(getPracticeHint(puzzleId), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof GameServiceError) return apiError(error.status, error.code, error.message);
    return apiError(500, "INTERNAL_ERROR", "The practice hint could not be loaded.");
  }
}
