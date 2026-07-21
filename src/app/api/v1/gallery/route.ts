import { NextResponse } from "next/server";
import { z } from "zod";

import { CollectionServiceError, getGallery } from "@/server/collection-service";
import { apiError } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { GalleryResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  visibility: z.enum(["visible", "hidden"]).optional(),
  mode: z.enum(["daily", "practice", "pack", "archive"]).optional(),
  country: z.string().regex(/^[a-z]{2}$/).optional(),
  pack: z.string().regex(/^[a-z0-9-]{3,80}$/).optional(),
  minimumScore: z.coerce.number().int().min(0).max(100).optional(),
  maximumScore: z.coerce.number().int().min(0).max(100).optional(),
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
  cursor: z.string().min(20).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(24).optional(),
});

function galleryError(status: number, code: string, message: string) {
  const response = apiError(status, code, message);
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const parsed = querySchema.safeParse(Object.fromEntries(url.searchParams.entries()));
  if (!parsed.success) return galleryError(400, "INVALID_GALLERY_FILTERS", "Gallery filters are invalid.");
  if (
    parsed.data.minimumScore !== undefined &&
    parsed.data.maximumScore !== undefined &&
    parsed.data.minimumScore > parsed.data.maximumScore
  ) {
    return galleryError(400, "INVALID_SCORE_RANGE", "The minimum score cannot exceed the maximum score.");
  }
  const sessionId = await getOrCreateSessionId();
  try {
    return NextResponse.json<GalleryResponse>(await getGallery(sessionId, parsed.data), {
      headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
    });
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return galleryError(error.status, error.code, error.message);
    }
    return galleryError(500, "INTERNAL_ERROR", "The private Gallery could not be loaded.");
  }
}
