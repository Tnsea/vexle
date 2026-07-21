import { NextResponse } from "next/server";
import { z } from "zod";

import { joinPrivateLeague, PrivateLeagueServiceError } from "@/server/private-league-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { JoinPrivateLeagueResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const joinSchema = z.object({ requestId: z.string().uuid() }).strict();
interface RouteContext { params: Promise<{ token: string }> }

function privateError(status: number, code: string, message: string) {
  return privateCapability(privateNoStoreNoReferrer(apiError(status, code, message)));
}

function privateCapability<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
  return response;
}

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 256);
  if (!decoded.ok) return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  const parsed = joinSchema.safeParse(decoded.value);
  if (!parsed.success) return privateError(400, "INVALID_REQUEST", "A UUID request ID is required.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Sign in to your Vexle account before joining a Private League.",
    );
  }
  const { token } = await context.params;
  try {
    return privateCapability(
      privateNoStoreNoReferrer(
        NextResponse.json<JoinPrivateLeagueResponse>(
          await joinPrivateLeague(sessionId, token, parsed.data.requestId),
        ),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Private League could not be joined.");
  }
}
