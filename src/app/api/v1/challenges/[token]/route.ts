import { NextResponse } from "next/server";

import { ChallengeServiceError, getDrawChallenge } from "@/server/challenge-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { DrawChallengeViewResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ token: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const [{ token }, sessionId] = await Promise.all([params, getExistingSessionId()]);
    return privateNoStoreNoReferrer(NextResponse.json<DrawChallengeViewResponse>(
      await getDrawChallenge(sessionId, token),
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Challenge could not be loaded.");
  }
}
