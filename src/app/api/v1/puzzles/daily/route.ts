import { NextResponse } from "next/server";

import {
  GameServiceError,
  getDailyPuzzleForRequest,
} from "@/server/game-read-service";
import { apiError, privateNoStore } from "@/server/http";
import { getOrCreateRawSessionContext } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const startedAt = performance.now();
    const { sessionId, isNew } = await getOrCreateRawSessionContext();
    const response = privateNoStore(
      NextResponse.json<PuzzleResponse>(
        await getDailyPuzzleForRequest(sessionId, isNew),
      ),
    );
    response.headers.set(
      "Server-Timing",
      `daily;dur=${(performance.now() - startedAt).toFixed(1)}`,
    );
    return response;
  } catch (error) {
    if (error instanceof GameServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Daily puzzle could not be loaded."));
  }
}
