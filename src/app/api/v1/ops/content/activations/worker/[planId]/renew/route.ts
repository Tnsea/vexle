import { NextResponse } from "next/server";
import { z } from "zod";

import { renewContentActivationClaimLease } from "@/server/content-activation-service";
import {
  contentActivationWorkerError,
  contentActivationWorkerResponse,
} from "@/server/content-activation-http";
import { apiError, readBoundedJson } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().positive(),
  claimId: z.string().uuid(),
}).strict();

export async function POST(
  request: Request,
  context: { params: Promise<{ planId: string }> },
) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentActivationWorkerResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok) {
    return contentActivationWorkerResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large" ? "The claim renewal is too large." : "The request body must be valid JSON.",
    ));
  }
  const parsed = bodySchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentActivationWorkerResponse(apiError(400, "ACTIVATION_REQUEST_INVALID", "The claim renewal is invalid."));
  }
  try {
    const { planId } = await context.params;
    return contentActivationWorkerResponse(NextResponse.json(await renewContentActivationClaimLease({
      authorization: request.headers.get("authorization"),
      planId,
      ...parsed.data,
    })));
  } catch (error) {
    return contentActivationWorkerError(error);
  }
}
