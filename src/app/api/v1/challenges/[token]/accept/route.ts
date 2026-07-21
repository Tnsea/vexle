import { NextResponse } from "next/server";
import { z } from "zod";

import {
  acceptDrawChallenge,
  ChallengeServiceError,
  getDrawChallenge,
} from "@/server/challenge-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import {
  attachSessionCookie,
  getExistingRawSessionId,
  getExistingSessionId,
  getOrCreateSessionId,
} from "@/server/session";
import type { DrawChallengeViewResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const acceptSchema = z.object({}).strict();

interface RouteContext {
  params: Promise<{ token: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, { params }: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const decoded = await readBoundedJson(request, 4_096);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The Challenge acceptance request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  if (!acceptSchema.safeParse(decoded.value).success) {
    return privateError(400, "INVALID_REQUEST", "The acceptance request must be empty.");
  }
  try {
    const { token } = await params;
    let sessionId = await getExistingSessionId();
    let responseSessionId = await getExistingRawSessionId();
    if (!sessionId) {
      const preview = await getDrawChallenge(null, token);
      if (preview.challenge.state !== "open" || !preview.challenge.canAccept) {
        return privateNoStoreNoReferrer(NextResponse.json<DrawChallengeViewResponse>(preview));
      }
      sessionId = await getOrCreateSessionId();
      responseSessionId = sessionId;
    }
    const response = privateNoStoreNoReferrer(NextResponse.json<DrawChallengeViewResponse>(
      await acceptDrawChallenge(sessionId, token),
    ));
    return attachSessionCookie(response, responseSessionId ?? sessionId);
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Challenge could not be accepted.");
  }
}
