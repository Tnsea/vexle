import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRegistrationRouteError } from "@/server/content-asset-http";
import {
  loadContentAssetRegistrationWorkbench,
  prepareContentAssetRegistration,
} from "@/server/content-asset-registration-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const prepareSchema = z.object({
  requestId: z.string().uuid(),
  sourceAssetId: z.string().uuid(),
  expectedSourceRevision: z.number().int().min(1).max(1_000_000),
  geometry: z.record(z.string(), z.unknown()),
}).strict();

export async function GET() {
  try {
    return contentOperatorPrivateResponse(NextResponse.json(
      await loadContentAssetRegistrationWorkbench(await getContentOperatorSessionToken()),
    ));
  } catch (error) {
    return contentAssetRegistrationRouteError(error, "The registration queue could not be loaded.");
  }
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_500_000);
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large"
        ? "The registration candidate is too large."
        : "The request body must be valid JSON.",
    ));
  }
  const parsed = prepareSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(
      400,
      "INVALID_REQUEST",
      "The registration candidate request is invalid.",
    ));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(
      await prepareContentAssetRegistration({
        sessionToken: await getContentOperatorSessionToken(),
        ...parsed.data,
      }),
      { status: 201 },
    ));
  } catch (error) {
    return contentAssetRegistrationRouteError(error, "The registration candidate could not be prepared.");
  }
}
