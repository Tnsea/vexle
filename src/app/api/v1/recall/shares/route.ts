import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, rejectCrossOriginMutation, requestOrigin } from "@/server/http";
import {
  createRecallShare,
  RecallShareServiceError,
} from "@/server/recall-share-service";
import { getOrCreateSessionId } from "@/server/session";
import type { CreateRecallShareResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const shareSchema = z.object({
  runId: z.string().uuid(),
}).strict();

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }

  const parsed = shareSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "A valid Recall run ID is required.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    const response = await createRecallShare(
      sessionId,
      parsed.data.runId,
      requestOrigin(request),
    );
    return NextResponse.json<CreateRecallShareResponse>(response, {
      status: 201,
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof RecallShareServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The Recall share link could not be created.");
  }
}
