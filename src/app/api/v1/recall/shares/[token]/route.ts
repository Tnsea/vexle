import { NextResponse } from "next/server";

import { apiError } from "@/server/http";
import {
  getPublicRecallShare,
  RecallShareServiceError,
} from "@/server/recall-share-service";
import type { PublicRecallShareResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RecallShareRouteContext {
  params: Promise<{ token: string }>;
}

export async function GET(_request: Request, context: RecallShareRouteContext) {
  const { token } = await context.params;
  try {
    const response = await getPublicRecallShare(token);
    return NextResponse.json<PublicRecallShareResponse>(response, {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof RecallShareServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The shared Recall result could not be loaded.");
  }
}
