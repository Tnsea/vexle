import { NextResponse } from "next/server";

import { getPackDetail, PackServiceError } from "@/server/pack-service";
import { apiError } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { PackDetailResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  try {
    const { slug } = await context.params;
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<PackDetailResponse>(await getPackDetail(sessionId, slug), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof PackServiceError) return apiError(error.status, error.code, error.message);
    return apiError(500, "INTERNAL_ERROR", "The Pack could not be loaded.");
  }
}
