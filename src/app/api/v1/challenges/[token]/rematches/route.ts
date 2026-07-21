import { NextResponse } from "next/server";
import { z } from "zod";

import {
  ChallengeServiceError,
  createDrawChallengeRematch,
} from "@/server/challenge-service";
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
    return privateError(500, "INTERNAL_ERROR", "The private Rematch could not be created.");
  }
  if (!sessionId) {
    return privateError(404, "CHALLENGE_NOT_FOUND", "This private Challenge link is unavailable.");
  }
  const decoded = await readBoundedJson(request, 4_096);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The Rematch request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = createSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  }
  try {
    const { token } = await params;
    return privateNoStoreNoReferrer(NextResponse.json<CreateDrawChallengeResponse>(
      await createDrawChallengeRematch(
        sessionId,
        token,
        parsed.data.requestId,
        requestOrigin(request),
      ),
      { status: 201 },
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Rematch could not be created.");
  }
}
