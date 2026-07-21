import { NextResponse } from "next/server";

import { contentAssetRouteError } from "@/server/content-asset-http";
import {
  loadContentAssetWorkbench,
  uploadContentAsset,
} from "@/server/content-asset-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return contentOperatorPrivateResponse(NextResponse.json(
      await loadContentAssetWorkbench(await getContentOperatorSessionToken()),
    ));
  } catch (error) {
    return contentAssetRouteError(error, "The asset intake queue could not be loaded.");
  }
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 1_500_000);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return contentOperatorPrivateResponse(apiError(413, "PAYLOAD_TOO_LARGE", "The asset upload is too large."));
  }
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(await uploadContentAsset({
      sessionToken: await getContentOperatorSessionToken(),
      payload: decoded.value,
    }), { status: 201 }));
  } catch (error) {
    return contentAssetRouteError(error, "The asset could not be uploaded.");
  }
}
