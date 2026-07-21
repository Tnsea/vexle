import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, privateNoStoreNoReferrer, readBoundedJson, requireSameOriginMutation } from "@/server/http";
import {
  markPrivateActivityRead,
  PrivateActivityServiceError,
} from "@/server/private-activity-service";
import { getExistingRawSessionId } from "@/server/session";
import type { PrivateActivityMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("mark-one"),
    eventKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    requestId: z.string().uuid(),
  }).strict(),
  z.object({
    action: z.literal("mark-all"),
    requestId: z.string().uuid(),
  }).strict(),
]);

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 1_024);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The activity request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(
      400,
      "INVALID_REQUEST",
      "A valid activity action and UUID request ID are required.",
    );
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Sign in to your Vexle account before marking private activity.",
    );
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateActivityMutationResponse>(
        await markPrivateActivityRead(sessionId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateActivityServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Private activity could not be updated.");
  }
}
