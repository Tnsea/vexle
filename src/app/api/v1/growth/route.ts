import { NextResponse } from "next/server";

import { getGrowthState } from "@/server/growth-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { GrowthStateResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<GrowthStateResponse>(await getGrowthState(sessionId)),
    );
  } catch {
    return privateNoStoreNoReferrer(
      apiError(500, "INTERNAL_ERROR", "Growth progress is temporarily unavailable."),
    );
  }
}
