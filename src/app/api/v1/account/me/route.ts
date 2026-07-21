import { NextResponse } from "next/server";

import { getAccountState } from "@/server/account-service";
import { privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { AccountStateResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getOrCreateRawSessionId();
  return privateNoStoreNoReferrer(
    NextResponse.json<AccountStateResponse>(await getAccountState(sessionId)),
  );
}
