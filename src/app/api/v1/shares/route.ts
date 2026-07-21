import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, rejectCrossOriginMutation, requestOrigin } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import { createResultShare, ShareServiceError } from "@/server/share-service";
import type { CreateResultShareResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const shareSchema = z.object({
  resultId: z.number().int().positive(),
});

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
    return apiError(400, "INVALID_REQUEST", "A valid result ID is required.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    const response = await createResultShare(
      sessionId,
      parsed.data.resultId,
      requestOrigin(request),
    );
    return NextResponse.json<CreateResultShareResponse>(response, {
      status: 201,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    if (error instanceof ShareServiceError) return apiError(error.status, error.code, error.message);
    return apiError(500, "INTERNAL_ERROR", "The share link could not be created.");
  }
}
