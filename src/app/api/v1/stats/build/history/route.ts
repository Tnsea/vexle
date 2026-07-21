import { NextResponse } from "next/server";
import { z } from "zod";

import {
  BuildStatsServiceError,
  getBuildStatsHistory,
} from "@/server/build-stats-service";
import { apiError } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { BuildStatsHistoryResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  mode: z.enum(["all", "daily", "practice", "packs", "archive"]).optional(),
  cursor: z.string().min(20).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(24).optional(),
});

function privateNoStore(response: NextResponse) {
  response.headers.set("Cache-Control", "private, no-store");
  const vary = response.headers.get("Vary");
  if (!vary?.toLowerCase().split(",").some((value) => value.trim() === "cookie")) {
    response.headers.set("Vary", vary ? `${vary}, Cookie` : "Cookie");
  }
  return response;
}

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return privateNoStore(apiError(
      400,
      "INVALID_BUILD_STATS_FILTERS",
      "Private Build history filters are invalid.",
    ));
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(NextResponse.json<BuildStatsHistoryResponse>(
      await getBuildStatsHistory(sessionId, parsed.data),
    ));
  } catch (error) {
    if (error instanceof BuildStatsServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    console.error("Private Build history request failed", error);
    return privateNoStore(apiError(
      500,
      "INTERNAL_ERROR",
      "Private Build history could not be loaded.",
    ));
  }
}
