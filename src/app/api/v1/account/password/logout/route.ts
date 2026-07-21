import { NextResponse } from "next/server";

import { AccountServiceError, signOutOAuthAccountBrowser } from "@/server/account-service";
import { apiError, privateNoStoreNoReferrer, requireSameOriginMutation } from "@/server/http";
import { clearSessionCookie, getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  try {
    const sessionId = await getExistingRawSessionId();
    const result = sessionId
      ? await signOutOAuthAccountBrowser(sessionId)
      : { signedOut: true as const, revoked: false };
    await clearSessionCookie();
    return privateNoStoreNoReferrer(NextResponse.json(result));
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(
      apiError(500, "INTERNAL_ERROR", "This browser could not be signed out."),
    );
  }
}
