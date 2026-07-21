import { NextResponse } from "next/server";
import { z } from "zod";

import { getPackPuzzle, GameServiceError } from "@/server/game-service";
import { apiError } from "@/server/http";
import { PackServiceError } from "@/server/pack-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const positionSchema = z.coerce.number().int().min(1).max(100).optional();

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const parsedPosition = positionSchema.safeParse(
    new URL(request.url).searchParams.get("position") ?? undefined,
  );
  if (!parsedPosition.success) {
    return apiError(400, "INVALID_PACK_POSITION", "Pack position must be a positive integer.");
  }
  try {
    const { slug } = await context.params;
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<PuzzleResponse>(
      await getPackPuzzle(sessionId, slug, parsedPosition.data),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof PackServiceError || error instanceof GameServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The Pack drawing could not be loaded.");
  }
}
