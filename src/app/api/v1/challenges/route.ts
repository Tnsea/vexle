import { NextResponse } from "next/server";
import { z } from "zod";

import { ChallengeServiceError, createDrawChallenge } from "@/server/challenge-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requestOrigin,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { CreateDrawChallengeResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  resultId: z.number().int().positive(),
  requestId: z.string().uuid(),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The private Challenge invite could not be created.");
  }
  if (!sessionId) {
    return privateError(404, "RESULT_NOT_FOUND", "That saved result is not available for a Challenge.");
  }
  const decoded = await readBoundedJson(request, 4_096);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The Challenge request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = createSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A saved result and UUID request ID are required.");
  }
  try {
    return privateNoStoreNoReferrer(NextResponse.json<CreateDrawChallengeResponse>(
      await createDrawChallenge(
        sessionId,
        parsed.data.resultId,
        parsed.data.requestId,
        requestOrigin(request),
      ),
      { status: 201 },
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Challenge invite could not be created.");
  }
}
