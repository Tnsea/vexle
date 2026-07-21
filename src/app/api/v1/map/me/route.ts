import { NextResponse } from "next/server";

import { getWorldMap } from "@/server/collection-service";
import { getOrCreateSessionId } from "@/server/session";
import type { WorldMapResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json<WorldMapResponse>(await getWorldMap(sessionId), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
