import { NextResponse } from "next/server";
import { z } from "zod";

import {
  CollectionServiceError,
  exportGallerySelection,
  MAX_GALLERY_EXPORT_ITEMS,
} from "@/server/collection-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  resultIds: z.array(z.number().int().positive().safe()).min(1).max(MAX_GALLERY_EXPORT_ITEMS),
}).strict().superRefine((value, context) => {
  if (new Set(value.resultIds).size !== value.resultIds.length) {
    context.addIssue({ code: "custom", message: "Result IDs must be unique.", path: ["resultIds"] });
  }
});

function privateResponse<T>(response: NextResponse<T>) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Vary", "Cookie");
  return response;
}

function privateError(status: number, code: string, message: string) {
  return privateResponse(apiError(status, code, message));
}

export async function POST(request: Request) {
  const originError = rejectCrossOriginMutation(request);
  if (originError) return privateResponse(originError);

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return privateError(400, "INVALID_GALLERY_EXPORT", "Gallery export must be valid JSON.");
  }
  const body = bodySchema.safeParse(rawBody);
  if (!body.success) {
    return privateError(
      400,
      "INVALID_GALLERY_EXPORT",
      `Choose between 1 and ${MAX_GALLERY_EXPORT_ITEMS} different Gallery drawings.`,
    );
  }

  try {
    const sessionId = await getOrCreateSessionId();
    const exported = await exportGallerySelection(sessionId, body.data.resultIds);
    return privateResponse(new NextResponse(new Uint8Array(exported.archive), {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${exported.fileName}"`,
        "Content-Length": String(exported.archive.byteLength),
        "X-Content-Type-Options": "nosniff",
      },
    }));
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The selected Gallery drawings could not be exported.");
  }
}
