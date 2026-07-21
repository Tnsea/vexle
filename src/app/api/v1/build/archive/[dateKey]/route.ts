import { NextResponse } from "next/server";

import { getArchiveBuildState, BuildServiceError } from "@/server/build-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { ArchiveBuildStateResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return privateNoStoreNoReferrer(response);
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ dateKey: string }> },
) {
  try {
    const { dateKey } = await context.params;
    const sessionId = await getOrCreateSessionId();
    return privateResponse(NextResponse.json<ArchiveBuildStateResponse>(
      await getArchiveBuildState(sessionId, dateKey),
    ));
  } catch (error) {
    if (error instanceof BuildServiceError) {
      return privateResponse(apiError(error.status, error.code, error.message));
    }
    return privateResponse(apiError(
      500,
      "INTERNAL_ERROR",
      "Historical Build could not be loaded.",
    ));
  }
}
