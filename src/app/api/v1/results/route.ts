import { NextResponse } from "next/server";
import { z } from "zod";

import { GameServiceError, submitResult } from "@/server/game-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { InvalidDrawingError } from "@/server/scoring";
import { getOrCreateSessionId } from "@/server/session";
import type { ResultResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resultSchema = z.object({
  puzzleId: z.string().min(1).max(80),
  mode: z.enum(["daily", "practice"]),
  drawingDataUrl: z.string().min(100).max(4_200_000),
});

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > 4_300_000) {
    return apiError(413, "PAYLOAD_TOO_LARGE", "The drawing payload is too large.");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = resultSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "Puzzle ID, mode, and a valid PNG drawing are required.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<ResultResponse>(await submitResult(sessionId, parsed.data), { status: 201 });
  } catch (error) {
    if (error instanceof GameServiceError) return apiError(error.status, error.code, error.message);
    if (error instanceof InvalidDrawingError) return apiError(422, "INVALID_DRAWING", error.message);
    return apiError(500, "INTERNAL_ERROR", "The result could not be saved.");
  }
}
