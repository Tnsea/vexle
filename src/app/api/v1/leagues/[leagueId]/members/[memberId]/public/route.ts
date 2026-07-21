import { NextResponse } from "next/server";
import { z } from "zod";

import {
  getPrivateLeaguePublicProfile,
  PrivateLeagueServiceError,
} from "@/server/private-league-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { PrivateLeaguePublicProfileResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
interface RouteContext { params: Promise<{ leagueId: string; memberId: string }> }

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(_request: Request, context: RouteContext) {
  const { leagueId, memberId } = await context.params;
  if (!idSchema.safeParse(leagueId).success || !idSchema.safeParse(memberId).success) {
    return privateError(404, "PRIVATE_LEAGUE_PROFILE_NOT_FOUND", "That member profile is unavailable.");
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return privateError(401, "SESSION_REQUIRED", "A connected recovery profile is required.");
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeaguePublicProfileResponse>(
        await getPrivateLeaguePublicProfile(sessionId, leagueId, memberId),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The member profile could not be loaded.");
  }
}
