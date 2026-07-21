import { NextResponse } from "next/server";

import { getFriendInviteCenter } from "@/server/friend-invite-service";
import { apiError, privateNoStoreNoReferrer, requestOrigin } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { FriendInviteMeResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<FriendInviteMeResponse>(
        await getFriendInviteCenter(
          await getExistingRawSessionId(),
          requestOrigin(request),
        ),
      ),
    );
  } catch {
    return privateNoStoreNoReferrer(
      apiError(500, "INTERNAL_ERROR", "Friend Invite activity could not be loaded."),
    );
  }
}
