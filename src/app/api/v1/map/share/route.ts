import { NextResponse } from "next/server";

import { CollectionServiceError, getMapShare } from "@/server/collection-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { MapShareResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<MapShareResponse>(await getMapShare(sessionId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The map share could not be prepared.");
  }
}
