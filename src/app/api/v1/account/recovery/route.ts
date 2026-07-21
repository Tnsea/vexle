import { NextResponse } from "next/server";

import { AccountServiceError, createRecoveryProfile } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { CreateRecoveryAccountResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateRawSessionId();
  try {
    return NextResponse.json<CreateRecoveryAccountResponse>(
      await createRecoveryProfile(sessionId),
      { status: 201, headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The recovery profile could not be created.");
  }
}
