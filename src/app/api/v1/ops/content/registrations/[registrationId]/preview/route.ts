import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRegistrationRouteError } from "@/server/content-asset-http";
import { readContentAssetRegistrationPreview } from "@/server/content-asset-registration-service";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  context: { params: Promise<{ registrationId: string }> },
) {
  const { registrationId } = await context.params;
  if (!z.string().uuid().safeParse(registrationId).success) {
    return contentOperatorPrivateResponse(apiError(404, "REGISTRATION_NOT_FOUND", "That registration was not found."));
  }
  try {
    const preview = await readContentAssetRegistrationPreview({
      sessionToken: await getContentOperatorSessionToken(),
      registrationId,
    });
    return contentOperatorPrivateResponse(new NextResponse(new Uint8Array(preview.bytes), {
      headers: {
        "Content-Type": "image/png",
        "Content-Disposition": `inline; filename="vexle-registration-${registrationId}-preview.png"`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        ETag: `"${preview.geometryDigest}"`,
      },
    }));
  } catch (error) {
    return contentAssetRegistrationRouteError(error, "The registration preview could not be loaded.");
  }
}
