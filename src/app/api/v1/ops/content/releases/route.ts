import { NextResponse } from "next/server";
import { z } from "zod";

import {
  contentOperatorPrivateResponse,
  contentOperatorRouteError,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { importContentOperatorRelease } from "@/server/content-operator-service";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const importSchema = z.object({
  requestId: z.string().uuid(),
  sourceRevision: z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/),
  artifact: z.unknown(),
}).strict();

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 524_288);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return contentOperatorPrivateResponse(apiError(413, "PAYLOAD_TOO_LARGE", "The Draft artifact is too large."));
  }
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = importSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_REQUEST", "The Draft import is invalid."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(await importContentOperatorRelease({
      sessionToken: await getContentOperatorSessionToken(),
      ...parsed.data,
    }), { status: 201 }));
  } catch (error) {
    return contentOperatorRouteError(error, "The Draft could not be imported.");
  }
}
