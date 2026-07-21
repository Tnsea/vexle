import { NextResponse } from "next/server";

import { CollectionServiceError, getPrivateThumbnail } from "@/server/collection-service";
import { apiError } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ resultId: string }> },
) {
  const { resultId: rawResultId } = await context.params;
  const resultId = Number(rawResultId);
  if (!Number.isSafeInteger(resultId) || resultId < 1) {
    return apiError(404, "DRAWING_NOT_FOUND", "That private drawing was not found.");
  }
  try {
    const sessionId = await getOrCreateSessionId();
    const thumbnail = await getPrivateThumbnail(sessionId, resultId);
    return new NextResponse(new Uint8Array(thumbnail), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="vexle-drawing-${resultId}-thumbnail.webp"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The private drawing preview could not be loaded.");
  }
}
