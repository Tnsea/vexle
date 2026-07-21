import { NextResponse } from "next/server";

import {
  FriendInviteServiceError,
  getPublicFriendInvite,
} from "@/server/friend-invite-service";
import { apiError } from "@/server/http";
import type { PublicFriendInviteResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function publicNoStore<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

interface RouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  try {
    return publicNoStore(
      NextResponse.json<PublicFriendInviteResponse>(await getPublicFriendInvite(token)),
    );
  } catch (error) {
    if (error instanceof FriendInviteServiceError) {
      return publicNoStore(apiError(error.status, error.code, error.message));
    }
    return publicNoStore(
      apiError(500, "INTERNAL_ERROR", "This Friend Invite could not be loaded."),
    );
  }
}
