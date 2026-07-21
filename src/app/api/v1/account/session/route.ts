import { NextResponse } from "next/server";

import { hasConnectedAccount } from "@/server/account-service";
import { privateNoStoreNoReferrer } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { AccountSessionResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getExistingRawSessionId();
  const response = NextResponse.json<AccountSessionResponse>({
    signedIn: sessionId ? await hasConnectedAccount(sessionId) : false,
  });
  return privateNoStoreNoReferrer(response);
}
