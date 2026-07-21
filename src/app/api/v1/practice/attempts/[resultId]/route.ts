import { NextResponse } from "next/server";

import { GameServiceError, getPracticeAttemptPuzzle } from "@/server/game-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ resultId: string }> },
) {
  const { resultId: rawResultId } = await context.params;
  const resultId = Number(rawResultId);
  if (!Number.isSafeInteger(resultId) || resultId < 1) {
    return privateNoStoreNoReferrer(apiError(
      404,
      "PRACTICE_ATTEMPT_NOT_FOUND",
      "That private Practice attempt was not found.",
    ));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<PuzzleResponse>(
        await getPracticeAttemptPuzzle(sessionId, resultId),
      ),
    );
  } catch (error) {
    if (error instanceof GameServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(apiError(
      500,
      "INTERNAL_ERROR",
      "That private Practice attempt could not be opened.",
    ));
  }
}
