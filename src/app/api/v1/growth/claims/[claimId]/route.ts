import { NextResponse } from "next/server";
import { z } from "zod";

import { claimGrowthReward, GrowthServiceError } from "@/server/growth-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { GrowthClaimResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const claimSchema = z.object({ packKey: z.string().min(1).max(80) }).strict();
const MAX_CLAIM_BODY_BYTES = 512;

interface ClaimRouteContext {
  params: Promise<{ claimId: string }>;
}

export async function POST(request: Request, context: ClaimRouteContext) {
  const privateError = (status: number, code: string, message: string) =>
    privateNoStoreNoReferrer(apiError(status, code, message));

  if (requireSameOriginMutation(request)) {
    return privateError(403, "SAME_ORIGIN_REQUIRED", "A same-origin request is required.");
  }
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
    return privateError(400, "INVALID_JSON", "The request body must be JSON.");
  }
  const decoded = await readBoundedJson(request, MAX_CLAIM_BODY_BYTES);
  if (!decoded.ok) {
    return privateError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large"
        ? "The Growth claim request is too large."
        : "The request body must be valid JSON.",
    );
  }
  const parsed = claimSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "Choose one saved Growth Pack candidate.");
  }
  const { claimId } = await context.params;
  if (!z.string().uuid().safeParse(claimId).success) {
    return privateError(404, "GROWTH_CLAIM_NOT_FOUND", "This Growth reward is no longer available.");
  }
  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The Growth session could not be verified.");
  }
  if (!sessionId) {
    return privateError(401, "SESSION_REQUIRED", "Load your private Growth progress first.");
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<GrowthClaimResponse>(
        await claimGrowthReward(sessionId, claimId, parsed.data.packKey),
      ),
    );
  } catch (error) {
    if (error instanceof GrowthServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Growth reward could not be claimed.");
  }
}
