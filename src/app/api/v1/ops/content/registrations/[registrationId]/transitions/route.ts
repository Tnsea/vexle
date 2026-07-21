import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRegistrationRouteError } from "@/server/content-asset-http";
import { transitionContentAssetRegistrationService } from "@/server/content-asset-registration-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const submitSchema = z.object({
  action: z.literal("submit"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
}).strict();
const approveSchema = z.object({
  action: z.literal("approve"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
  geometryChecked: z.literal(true),
  licenseChecked: z.literal(true),
}).strict();
const rejectSchema = z.object({
  action: z.literal("reject"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
  note: z.string().max(500).refine((value) => value.trim().replace(/\s+/g, " ").length >= 10),
}).strict();
const transitionSchema = z.discriminatedUnion("action", [submitSchema, approveSchema, rejectSchema]);

export async function POST(
  request: Request,
  context: { params: Promise<{ registrationId: string }> },
) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  const { registrationId } = await context.params;
  if (!z.string().uuid().safeParse(registrationId).success) {
    return contentOperatorPrivateResponse(apiError(404, "REGISTRATION_NOT_FOUND", "That registration was not found."));
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large"
        ? "The registration review action is too large."
        : "The request body must be valid JSON.",
    ));
  }
  const parsed = transitionSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_REQUEST", "The registration review action is invalid."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(
      await transitionContentAssetRegistrationService({
        sessionToken: await getContentOperatorSessionToken(),
        registrationId,
        ...parsed.data,
      }),
    ));
  } catch (error) {
    return contentAssetRegistrationRouteError(error, "The registration review action could not be saved.");
  }
}
