import { NextResponse } from "next/server";

import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import {
  getArchiveRecallState,
  RecallServiceError,
} from "@/server/recall-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallStateResponse } from "@/types/api";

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
    return privateResponse(NextResponse.json<RecallStateResponse>(
      await getArchiveRecallState(sessionId, dateKey),
    ));
  } catch (error) {
    if (error instanceof RecallServiceError) {
      return privateResponse(apiError(error.status, error.code, error.message));
    }
    return privateResponse(apiError(
      500,
      "INTERNAL_ERROR",
      "Historical Recall could not be loaded.",
    ));
  }
}
