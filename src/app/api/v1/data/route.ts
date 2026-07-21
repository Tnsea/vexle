import { NextResponse } from "next/server";

import { deleteSessionData } from "@/server/game-service";
import { getDatabase } from "@/server/db";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { clearSessionCookie, getOrCreateRawSessionId } from "@/server/session";
import type { DeleteDataResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateRawSessionId();
  if (await getDatabase().getAccountBySession(sessionId)) {
    return apiError(
      409,
      "ACCOUNT_DELETE_REQUIRED",
      "This browser is connected to a recovery profile. Delete the profile from Account so every linked device is covered.",
    );
  }
  const deletedResults = await deleteSessionData(sessionId);
  await clearSessionCookie();
  return NextResponse.json<DeleteDataResponse>({ deleted: true, deletedResults });
}
