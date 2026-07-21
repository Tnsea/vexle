import { NextResponse } from "next/server";

import { AccountServiceError, exportRecoveryAccount } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { AccountExportResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateRawSessionId();
  try {
    return NextResponse.json<AccountExportResponse>(await exportRecoveryAccount(sessionId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The account export could not be created.");
  }
}
