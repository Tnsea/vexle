import { NextResponse } from "next/server";
import { z } from "zod";

import { isRankingWindowPeriod } from "@/lib/daily-ranking";
import {
  getPrivateLeagueDetail,
  mutatePrivateLeague,
  PrivateLeagueServiceError,
} from "@/server/private-league-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requestOrigin,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type {
  PrivateLeagueDetailResponse,
  PrivateLeagueMutationResponse,
} from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const leagueIdSchema = z.string().uuid();
const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set-policy"),
    joinPolicy: z.enum(["open", "approval"]),
    requestId: z.string().uuid(),
  }).strict(),
  z.object({ action: z.literal("close"), requestId: z.string().uuid() }).strict(),
  z.object({ action: z.literal("leave"), requestId: z.string().uuid() }).strict(),
]);

interface RouteContext { params: Promise<{ leagueId: string }> }

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(request: Request, context: RouteContext) {
  const { leagueId } = await context.params;
  if (!leagueIdSchema.safeParse(leagueId).success) {
    return privateError(404, "PRIVATE_LEAGUE_NOT_FOUND", "That Private League was not found.");
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return privateError(401, "SESSION_REQUIRED", "A connected recovery profile is required.");
  const requestedPeriod = new URL(request.url).searchParams.get("period");
  if (!isRankingWindowPeriod(requestedPeriod)) {
    return privateError(400, "INVALID_PERIOD", "Choose today or 7-days.");
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeagueDetailResponse>(
        await getPrivateLeagueDetail(
          sessionId,
          leagueId,
          requestedPeriod,
          requestOrigin(request),
        ),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Private League could not be loaded.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const { leagueId } = await context.params;
  if (!leagueIdSchema.safeParse(leagueId).success) {
    return privateError(404, "PRIVATE_LEAGUE_NOT_FOUND", "That Private League was not found.");
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 512);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The League action is too large.");
  }
  if (!decoded.ok) return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) return privateError(400, "INVALID_REQUEST", "The League action is invalid.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return privateError(401, "SESSION_REQUIRED", "A connected recovery profile is required.");
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeagueMutationResponse>(
        await mutatePrivateLeague(sessionId, leagueId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Private League action could not be saved.");
  }
}
