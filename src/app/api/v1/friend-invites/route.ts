import { NextResponse } from "next/server";
import { z } from "zod";

import {
  createOrRotateFriendInvite,
  FriendInviteServiceError,
} from "@/server/friend-invite-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requestOrigin,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { FriendInviteMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mutationSchema = z.object({
  action: z.enum(["create", "rotate"]),
  requestId: z.string().uuid(),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 512);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The Friend Invite request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(
      400,
      "INVALID_REQUEST",
      "A create or rotate action and UUID request ID are required.",
    );
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Sign in to your Vexle account before creating a personal Friend Invite.",
    );
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<FriendInviteMutationResponse>(
        await createOrRotateFriendInvite(
          sessionId,
          parsed.data.requestId,
          parsed.data.action,
          requestOrigin(request),
        ),
        { status: parsed.data.action === "create" ? 201 : 200 },
      ),
    );
  } catch (error) {
    if (error instanceof FriendInviteServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Friend Invite could not be saved.");
  }
}
