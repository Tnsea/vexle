import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRouteError } from "@/server/content-asset-http";
import { readContentAssetPreview } from "@/server/content-asset-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ assetId: string }> }

export async function GET(_request: Request, context: RouteContext) {
  const { assetId } = await context.params;
  if (!z.string().uuid().safeParse(assetId).success) {
    return contentOperatorPrivateResponse(apiError(404, "ASSET_NOT_FOUND", "That asset was not found."));
  }
  try {
    const preview = await readContentAssetPreview({
      sessionToken: await getContentOperatorSessionToken(),
      assetId,
    });
    return contentOperatorPrivateResponse(new NextResponse(new Uint8Array(preview.bytes), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="vexle-content-asset-${assetId}-preview.png"`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        ETag: `"${preview.digest}"`,
      },
    }));
  } catch (error) {
    return contentAssetRouteError(error, "The private asset preview could not be loaded.");
  }
}
