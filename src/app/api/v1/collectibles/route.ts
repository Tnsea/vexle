import { NextResponse } from "next/server";

import { getCollectibles } from "@/server/collection-service";
import { getOrCreateSessionId } from "@/server/session";
import type { CollectiblesResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json<CollectiblesResponse>(await getCollectibles(sessionId), {
    headers: {
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
      Vary: "Cookie",
    },
  });
}
