import { NextResponse } from "next/server";
import { z } from "zod";

import { contentAssetRegistrationRouteError } from "@/server/content-asset-http";
import { readContentAssetRegistrationBundle } from "@/server/content-asset-registration-service";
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
    const bundle = await readContentAssetRegistrationBundle({
      sessionToken: await getContentOperatorSessionToken(),
      registrationId,
    });
    return contentOperatorPrivateResponse(new NextResponse(`${JSON.stringify(bundle, null, 2)}\n`, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="vexle-registration-${registrationId}.json"`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
        "X-Content-Type-Options": "nosniff",
        ETag: `"${bundle.artifactDigest}"`,
      },
    }));
  } catch (error) {
    return contentAssetRegistrationRouteError(error, "The registration bundle could not be loaded.");
  }
}
