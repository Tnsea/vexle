import { NextResponse } from "next/server";

import { AccountServiceError, revokeRecoveryDevice } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { clearSessionCookie, getOrCreateRawSessionId } from "@/server/session";
import type { RevokeAccountDeviceResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(
  request: Request,
  context: { params: Promise<{ deviceId: string }> },
) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateRawSessionId();
  const { deviceId } = await context.params;
  try {
    const body = await revokeRecoveryDevice(sessionId, deviceId);
    if (body.revoked.current) await clearSessionCookie();
    return NextResponse.json<RevokeAccountDeviceResponse>(body, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The linked browser could not be revoked.");
  }
}
