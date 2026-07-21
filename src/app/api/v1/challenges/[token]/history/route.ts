import { NextResponse } from "next/server";

import {
  ChallengeServiceError,
  getDrawChallengeHistory,
} from "@/server/challenge-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { DrawChallengeHistoryResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(_request: Request, { params }: RouteContext) {
  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The private match history could not be loaded.");
  }
  if (!sessionId) {
    return privateError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  try {
    const { token } = await params;
    return privateNoStoreNoReferrer(NextResponse.json<DrawChallengeHistoryResponse>(
      await getDrawChallengeHistory(sessionId, token),
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private match history could not be loaded.");
  }
}
