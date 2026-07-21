import { NextResponse } from "next/server";
import { z } from "zod";

import {
  CollectionServiceError,
  setGalleryItemVisibility,
} from "@/server/collection-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { GalleryVisibilityResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ hidden: z.boolean() }).strict();

function privateResponse<T>(response: NextResponse<T>) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}

function privateError(status: number, code: string, message: string) {
  return privateResponse(apiError(status, code, message));
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ resultId: string }> },
) {
  const originError = rejectCrossOriginMutation(request);
  if (originError) return privateResponse(originError);

  const { resultId: rawResultId } = await context.params;
  const resultId = Number(rawResultId);
  if (!Number.isSafeInteger(resultId) || resultId < 1) {
    return privateError(404, "GALLERY_ITEM_NOT_FOUND", "That private Gallery item was not found.");
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return privateError(400, "INVALID_GALLERY_VISIBILITY", "Gallery visibility must be valid JSON.");
  }
  const body = bodySchema.safeParse(rawBody);
  if (!body.success) {
    return privateError(
      400,
      "INVALID_GALLERY_VISIBILITY",
      "Gallery visibility must contain only a boolean hidden value.",
    );
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return privateResponse(NextResponse.json<GalleryVisibilityResponse>(
      await setGalleryItemVisibility(sessionId, resultId, body.data.hidden),
    ));
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Gallery visibility could not be updated.");
  }
}
