import { NextResponse } from "next/server";

import { BountyServiceError, getTodayBounty } from "@/server/bounty-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { BountyTodayResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<BountyTodayResponse>(await getTodayBounty(sessionId)),
    );
  } catch (error) {
    if (error instanceof BountyServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Today's Daily Bounties could not be loaded.");
  }
}
