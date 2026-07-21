import { NextResponse } from "next/server";

import { AccountServiceError, deleteRecoveryAccount } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { clearSessionCookie, getOrCreateRawSessionId } from "@/server/session";
import type { DeleteAccountResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateRawSessionId();
  try {
    const deleted = await deleteRecoveryAccount(sessionId);
    await clearSessionCookie();
    return NextResponse.json<DeleteAccountResponse>({
      deleted: true,
      deletedResults: deleted.deletedResults,
      deletedDevices: deleted.deletedDevices,
    });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The recovery account could not be deleted.");
  }
}
