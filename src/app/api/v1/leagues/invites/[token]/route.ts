import { NextResponse } from "next/server";

import {
  getPublicPrivateLeagueInvite,
  PrivateLeagueServiceError,
} from "@/server/private-league-service";
import { apiError } from "@/server/http";
import type { PublicPrivateLeagueInviteResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ token: string }> }

function capabilityNoStore<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

export async function GET(_request: Request, context: RouteContext) {
  const { token } = await context.params;
  try {
    return capabilityNoStore(
      NextResponse.json<PublicPrivateLeagueInviteResponse>(
        await getPublicPrivateLeagueInvite(token),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return capabilityNoStore(apiError(error.status, error.code, error.message));
    }
    return capabilityNoStore(
      apiError(500, "INTERNAL_ERROR", "This Private League invite could not be loaded."),
    );
  }
}
