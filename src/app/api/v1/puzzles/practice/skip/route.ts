import { NextResponse } from "next/server";
import { z } from "zod";

import { GameServiceError, skipPracticePuzzle } from "@/server/game-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const skipSchema = z.object({
  puzzleId: z.string().min(1).max(80),
});

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }

  const parsed = skipSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "A valid practice puzzle ID is required.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<PuzzleResponse>(
      await skipPracticePuzzle(sessionId, parsed.data.puzzleId),
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    if (error instanceof GameServiceError) return apiError(error.status, error.code, error.message);
    return apiError(500, "INTERNAL_ERROR", "The practice flag could not be skipped.");
  }
}
