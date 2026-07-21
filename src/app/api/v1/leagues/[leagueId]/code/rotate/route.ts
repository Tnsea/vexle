import { NextResponse } from "next/server";
import { z } from "zod";

import {
  PrivateLeagueServiceError,
  rotatePrivateLeagueInvite,
} from "@/server/private-league-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requestOrigin,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { PrivateLeagueMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const rotateSchema = z.object({ requestId: z.string().uuid() }).strict();
interface RouteContext { params: Promise<{ leagueId: string }> }

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const { leagueId } = await context.params;
  if (!idSchema.safeParse(leagueId).success) {
    return privateError(404, "PRIVATE_LEAGUE_NOT_FOUND", "That Private League was not found.");
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 256);
  if (!decoded.ok) return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  const parsed = rotateSchema.safeParse(decoded.value);
  if (!parsed.success) return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return privateError(401, "SESSION_REQUIRED", "A connected recovery profile is required.");
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeagueMutationResponse>(
        await rotatePrivateLeagueInvite(
          sessionId,
          leagueId,
          parsed.data.requestId,
          requestOrigin(request),
        ),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The League invite code could not be rotated.");
  }
}
