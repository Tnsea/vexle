import { NextResponse } from "next/server";

import { getPublicPartyInvite, PartyServiceError } from "@/server/party-service";
import { apiError } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ token: string }> }

function publicInvite<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  try {
    return publicInvite(NextResponse.json(await getPublicPartyInvite(token)));
  } catch (error) {
    if (error instanceof PartyServiceError) {
      return publicInvite(apiError(error.status, error.code, error.message));
    }
    return publicInvite(apiError(500, "INTERNAL_ERROR", "This Party invite could not be loaded."));
  }
}
