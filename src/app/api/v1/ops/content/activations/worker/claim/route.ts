import { NextResponse } from "next/server";
import { z } from "zod";

import { claimDueContentActivation } from "@/server/content-activation-service";
import {
  contentActivationWorkerError,
  contentActivationWorkerResponse,
} from "@/server/content-activation-http";
import { apiError, readBoundedJson } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  environment: z.enum(["staging", "production"]),
  requestId: z.string().uuid(),
  claimId: z.string().uuid(),
}).strict();

export async function POST(request: Request) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentActivationWorkerResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok) {
    return contentActivationWorkerResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large" ? "The worker claim is too large." : "The request body must be valid JSON.",
    ));
  }
  const parsed = bodySchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentActivationWorkerResponse(apiError(400, "ACTIVATION_REQUEST_INVALID", "The worker claim is invalid."));
  }
  try {
    return contentActivationWorkerResponse(NextResponse.json(await claimDueContentActivation({
      authorization: request.headers.get("authorization"),
      ...parsed.data,
    })));
  } catch (error) {
    return contentActivationWorkerError(error);
  }
}
