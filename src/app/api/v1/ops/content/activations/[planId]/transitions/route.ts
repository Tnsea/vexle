import { NextResponse } from "next/server";
import { z } from "zod";

import { cancelScheduledContentActivation } from "@/server/content-activation-service";
import { contentActivationRouteError } from "@/server/content-activation-http";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  action: z.literal("cancel"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().positive(),
  reason: z.string().min(1).max(500),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ planId: string }> },
) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large" ? "The cancellation request is too large." : "The request body must be valid JSON.",
    ));
  }
  const parsed = bodySchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "ACTIVATION_REQUEST_INVALID", "The cancellation request is invalid."));
  }
  try {
    const { planId } = await context.params;
    return contentOperatorPrivateResponse(NextResponse.json(await cancelScheduledContentActivation({
      sessionToken: await getContentOperatorSessionToken(),
      planId,
      requestId: parsed.data.requestId,
      expectedRevision: parsed.data.expectedRevision,
      reason: parsed.data.reason,
    })));
  } catch (error) {
    return contentActivationRouteError(error);
  }
}
