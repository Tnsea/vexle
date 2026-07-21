import { NextResponse } from "next/server";
import { z } from "zod";

import {
  createPrivateLeague,
  getPrivateLeagueCenter,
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
  CreatePrivateLeagueResponse,
  PrivateLeagueCenterResponse,
} from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().min(1).max(160),
  joinPolicy: z.enum(["open", "approval"]),
  requestId: z.string().uuid(),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateLeagueCenterResponse>(
        await getPrivateLeagueCenter(await getExistingRawSessionId()),
      ),
    );
  } catch {
    return privateError(500, "INTERNAL_ERROR", "Private Leagues could not be loaded.");
  }
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 1024);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The League request is too large.");
  }
  if (!decoded.ok) return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = createSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(
      400,
      "INVALID_REQUEST",
      "A League name, join policy, and UUID request ID are required.",
    );
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(
      409,
      "RECOVERY_PROFILE_REQUIRED",
      "Sign in to your Vexle account before creating a Private League.",
    );
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<CreatePrivateLeagueResponse>(
        await createPrivateLeague(sessionId, parsed.data, requestOrigin(request)),
        { status: 201 },
      ),
    );
  } catch (error) {
    if (error instanceof PrivateLeagueServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Private League could not be created.");
  }
}
