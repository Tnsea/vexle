import { NextResponse } from "next/server";
import { z } from "zod";

import {
  acceptFriendInvite,
  FriendInviteServiceError,
  getPublicFriendInvite,
} from "@/server/friend-invite-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { AcceptFriendInviteResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const acceptSchema = z.object({ requestId: z.string().uuid() }).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 256);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The acceptance request is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const parsed = acceptSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  }
  const { token } = await context.params;
  try {
    const preview = await getPublicFriendInvite(token);
    if (preview.invite.status !== "active") {
      return privateError(410, "FRIEND_INVITE_UNAVAILABLE", "This Friend Invite is no longer active.");
    }
    const sessionId = await getOrCreateRawSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<AcceptFriendInviteResponse>(
        await acceptFriendInvite(token, sessionId, parsed.data.requestId),
      ),
    );
  } catch (error) {
    if (error instanceof FriendInviteServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Friend Invite could not be accepted.");
  }
}
