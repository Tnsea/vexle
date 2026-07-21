import { NextResponse } from "next/server";
import { z } from "zod";

import {
  mutatePrivateLeagueMember,
  PrivateLeagueServiceError,
} from "@/server/private-league-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { PrivateLeagueMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const idSchema = z.string().uuid();
const mutationSchema = z.object({
  action: z.enum(["approve", "reject", "remove"]),
  requestId: z.string().uuid(),
}).strict();

interface RouteContext { params: Promise<{ leagueId: string; memberId: string }> }

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function PATCH(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const { leagueId, memberId } = await context.params;
  if (!idSchema.safeParse(leagueId).success || !idSchema.safeParse(memberId).success) {
    return privateError(404, "PRIVATE_LEAGUE_MEMBER_NOT_FOUND", "That League member was not found.");
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 384);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The member action is too large.");
  }
  if (!decoded.ok) return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) return privateError(400, "INVALID_REQUEST", "The member action is invalid.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return privateError(401, "SESSION_REQUIRED", "A connected recovery profile is required.");
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeagueMutationResponse>(
        await mutatePrivateLeagueMember(sessionId, leagueId, memberId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The League member action could not be saved.");
  }
}
