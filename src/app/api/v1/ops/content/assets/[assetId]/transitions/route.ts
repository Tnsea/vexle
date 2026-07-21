import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRouteError } from "@/server/content-asset-http";
import { transitionContentAsset } from "@/server/content-asset-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const assetIdSchema = z.string().uuid();
const submitSchema = z.object({
  action: z.literal("submit"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
}).strict();
const approveSchema = z.object({
  action: z.literal("approve"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
  visualChecked: z.literal(true),
  licenseChecked: z.literal(true),
}).strict();
const rejectSchema = z.object({
  action: z.literal("reject"),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
  note: z.string().max(500).refine((value) => value.trim().replace(/\s+/g, " ").length >= 10),
}).strict();
const transitionSchema = z.discriminatedUnion("action", [submitSchema, approveSchema, rejectSchema]);

interface RouteContext { params: Promise<{ assetId: string }> }

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  const { assetId } = await context.params;
  if (!assetIdSchema.safeParse(assetId).success) {
    return contentOperatorPrivateResponse(apiError(404, "ASSET_NOT_FOUND", "That asset was not found."));
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return contentOperatorPrivateResponse(apiError(413, "PAYLOAD_TOO_LARGE", "The asset review action is too large."));
  }
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = transitionSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_REQUEST", "The asset review action is invalid."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(await transitionContentAsset({
      sessionToken: await getContentOperatorSessionToken(),
      assetId,
      ...parsed.data,
    })));
  } catch (error) {
    return contentAssetRouteError(error, "The asset review action could not be saved.");
  }
}
