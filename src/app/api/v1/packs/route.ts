import { NextResponse } from "next/server";

import { getPackList } from "@/server/pack-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PackListResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.slice(0, 80) ?? "";
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json<PackListResponse>(await getPackList(sessionId, query), {
    headers: { "Cache-Control": "private, no-store" },
  });
}
