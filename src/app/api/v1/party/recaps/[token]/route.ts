import { NextResponse } from "next/server";

import { apiError } from "@/server/http";
import { partyPublic } from "@/server/party-http";
import { getPublicPartyRecap, PartyServiceError } from "@/server/party-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ token: string }> }

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  try {
    return partyPublic(NextResponse.json(await getPublicPartyRecap(token)));
  } catch (error) {
    if (error instanceof PartyServiceError) {
      return partyPublic(apiError(error.status, error.code, error.message));
    }
    return partyPublic(apiError(500, "INTERNAL_ERROR", "This Party recap could not be loaded."));
  }
}
