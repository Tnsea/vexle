import { NextResponse } from "next/server";

import { getStats } from "@/server/game-service";
import { getOrCreateSessionId } from "@/server/session";
import type { StatsResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json<StatsResponse>({ stats: await getStats(sessionId) });
}
