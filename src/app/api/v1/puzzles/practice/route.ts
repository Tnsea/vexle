import { NextResponse } from "next/server";
import { z } from "zod";

import { GameServiceError, getPracticePuzzle } from "@/server/game-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  exclude: z.string().regex(/^[a-z]{2}$/).optional(),
  code: z.string().regex(/^[a-z]{2}$/).optional(),
}).strict();

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return privateNoStoreNoReferrer(apiError(
      400,
      "INVALID_PRACTICE_FILTERS",
      "The Practice flag request is invalid.",
    ));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStoreNoReferrer(NextResponse.json<PuzzleResponse>(
      await getPracticePuzzle(sessionId, parsed.data.exclude, parsed.data.code),
    ));
  } catch (error) {
    if (error instanceof GameServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(apiError(
      500,
      "INTERNAL_ERROR",
      "The Practice puzzle could not be loaded.",
    ));
  }
}
