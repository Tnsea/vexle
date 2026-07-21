import { NextResponse } from "next/server";

import { apiError } from "@/server/http";
import { getPublicResultShare, ShareServiceError } from "@/server/share-service";
import type { PublicResultShareResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface ShareRouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, context: ShareRouteContext) {
  const { token } = await context.params;
  try {
    const response = await getPublicResultShare(token);
    return NextResponse.json<PublicResultShareResponse>(response, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof ShareServiceError) return apiError(error.status, error.code, error.message);
    return apiError(500, "INTERNAL_ERROR", "The shared result could not be loaded.");
  }
}
