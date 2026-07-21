import { NextResponse } from "next/server";

import { GameServiceError, getDailyPuzzle } from "@/server/game-service";
import { apiError, privateNoStore } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(
      NextResponse.json<PuzzleResponse>(await getDailyPuzzle(sessionId)),
    );
  } catch (error) {
    if (error instanceof GameServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Daily puzzle could not be loaded."));
  }
}
