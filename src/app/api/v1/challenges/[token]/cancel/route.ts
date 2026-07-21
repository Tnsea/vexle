import { NextResponse } from "next/server";
import { z } from "zod";

import {
  cancelDrawChallenge,
  ChallengeServiceError,
} from "@/server/challenge-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type {
  DrawChallengeCancelRequest,
  DrawChallengeCancelResponse,
} from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cancelSchema = z.object({
  requestId: z.string().uuid(),
}).strict();

interface RouteContext {
  params: Promise<{ token: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, { params }: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);

  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The private Challenge could not be ended.");
  }
  if (!sessionId) {
    return privateError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }

  const decoded = await readBoundedJson(request, 4_096);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The cancellation request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  }
  const parsed = cancelSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  }

  try {
    const { token } = await params;
    const input: DrawChallengeCancelRequest = parsed.data;
    return privateNoStoreNoReferrer(NextResponse.json<DrawChallengeCancelResponse>(
      await cancelDrawChallenge(sessionId, token, input.requestId),
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Challenge could not be ended.");
  }
}
