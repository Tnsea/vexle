import { after, NextResponse } from "next/server";

import {
  GameServiceError,
  getDailyPuzzleForRequest,
} from "@/server/game-read-service";
import { apiError, privateNoStore } from "@/server/http";
import { getOrCreateRawSessionContext } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function scheduleAfterResponse(task: () => Promise<void>) {
  try {
    after(task);
  } catch {
    // Direct Route Handler tests do not install Next's after-context.
    await task();
  }
}

export async function GET() {
  try {
    const startedAt = performance.now();
    const { sessionId, isNew } = await getOrCreateRawSessionContext();
    const daily = await getDailyPuzzleForRequest(sessionId, isNew);
    const response = privateNoStore(
      NextResponse.json<PuzzleResponse>(daily.puzzle),
    );
    const duration = (performance.now() - startedAt).toFixed(1);
    response.headers.set(
      "Server-Timing",
      `daily;dur=${duration}`,
    );
    response.headers.set("X-Vexle-Daily-Duration", duration);
    await scheduleAfterResponse(daily.afterResponse);
    return response;
  } catch (error) {
    if (error instanceof GameServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Daily puzzle could not be loaded."));
  }
}
