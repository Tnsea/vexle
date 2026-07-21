import { NextResponse } from "next/server";

import { getStatsPage } from "@/server/game-service";
import { getRecallStatsPage } from "@/server/stats-service";
import {
  BuildStatsServiceError,
  getBuildStatsPage,
} from "@/server/build-stats-service";
import { getOrCreateSessionId } from "@/server/session";
import { isBuildStatsModeFilter } from "@/lib/build-stats-dashboard";
import { isStatsModeFilter } from "@/lib/stats-dashboard";
import { isRecallStatsModeFilter } from "@/lib/recall-stats-dashboard";
import type { DrawStatsModeFilter } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  Vary: "Cookie",
} as const;

function privateJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: PRIVATE_HEADERS });
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  const requestedMode = searchParams.get("mode") ?? "all";
  const requestedRecallMode = searchParams.get("recallMode");
  const requestedBuildMode = searchParams.get("buildMode");
  if (!isStatsModeFilter(requestedMode)) {
    return privateJson(
      { error: { code: "INVALID_STATS_MODE", message: "The requested stats mode is invalid." } },
      400,
    );
  }
  if (requestedRecallMode !== null && requestedBuildMode !== null) {
    return privateJson(
      { error: { code: "STATS_SCOPE_CONFLICT", message: "Recall and Build scopes cannot be combined." } },
      400,
    );
  }
  if (requestedMode === "recall" && requestedRecallMode !== null && !isRecallStatsModeFilter(requestedRecallMode)) {
    return privateJson(
      { error: { code: "INVALID_RECALL_STATS_MODE", message: "The requested Recall stats mode is invalid." } },
      400,
    );
  }
  if (requestedMode !== "recall" && requestedRecallMode !== null) {
    return privateJson(
      { error: { code: "RECALL_STATS_MODE_NOT_APPLICABLE", message: "Recall scope applies only to Recall stats." } },
      400,
    );
  }
  if (requestedMode === "build" && requestedBuildMode !== null && !isBuildStatsModeFilter(requestedBuildMode)) {
    return privateJson(
      { error: { code: "INVALID_BUILD_STATS_MODE", message: "The requested Build stats mode is invalid." } },
      400,
    );
  }
  if (requestedMode !== "build" && requestedBuildMode !== null) {
    return privateJson(
      { error: { code: "BUILD_STATS_MODE_NOT_APPLICABLE", message: "Build scope applies only to Build stats." } },
      400,
    );
  }

  try {
    const sessionId = await getOrCreateSessionId();
    const recallMode = requestedRecallMode ?? "all";
    const buildMode = requestedBuildMode ?? "all";
    const body = requestedMode === "recall"
      ? await getRecallStatsPage(sessionId, recallMode as "all" | "daily" | "practice" | "packs" | "archive")
      : requestedMode === "build"
        ? await getBuildStatsPage(sessionId, buildMode as "all" | "daily" | "practice" | "packs" | "archive")
        : await getStatsPage(sessionId, requestedMode as DrawStatsModeFilter);
    return privateJson(body);
  } catch (error) {
    if (error instanceof BuildStatsServiceError) {
      return privateJson(
        { error: { code: error.code, message: error.message } },
        error.status,
      );
    }
    console.error("Stats request failed", error);
    return privateJson(
      { error: { code: "STATS_UNAVAILABLE", message: "Stats could not be loaded." } },
      500,
    );
  }
}
