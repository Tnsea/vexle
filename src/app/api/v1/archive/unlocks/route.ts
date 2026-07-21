import { NextResponse } from "next/server";
import { z } from "zod";

import { ArchiveServiceError, unlockArchiveDay } from "@/server/archive-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  rejectCrossOriginMutation,
} from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { ArchiveUnlockResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return privateNoStoreNoReferrer(response);
}

const unlockSchema = z.object({
  dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  requestId: z.string().uuid(),
});

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateResponse(rejected);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) {
    return privateResponse(apiError(400, "INVALID_ARCHIVE_UNLOCK", "A historical date and request ID are required."));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    const response = await unlockArchiveDay(
      sessionId,
      parsed.data.dateKey,
      parsed.data.requestId,
    );
    return privateResponse(NextResponse.json<ArchiveUnlockResponse>(response, {
      status: response.deduplicated ? 200 : 201,
    }));
  } catch (error) {
    if (error instanceof ArchiveServiceError) {
      return privateResponse(apiError(error.status, error.code, error.message));
    }
    return privateResponse(apiError(500, "INTERNAL_ERROR", "The Archive Daily could not be unlocked."));
  }
}
