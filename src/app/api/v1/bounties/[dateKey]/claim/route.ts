import { NextResponse } from "next/server";
import { z } from "zod";

import { BountyServiceError, claimTodayBounty } from "@/server/bounty-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { BountyClaimRequest, BountyClaimResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const targetClaimSchema = z.object({
  action: z.literal("claim_target"),
  requestId: z.string().uuid(),
  targetKey: z.string().min(1).max(80),
  resultId: z.string().uuid(),
}).strict();

const rewardClaimSchema = z.object({
  action: z.literal("claim_reward"),
  requestId: z.string().uuid(),
  selection: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("pack"), packKey: z.string().min(1).max(80) }).strict(),
    z.object({ kind: z.literal("all_owned") }).strict(),
  ]),
}).strict();

const claimSchema = z.discriminatedUnion("action", [targetClaimSchema, rewardClaimSchema]);

interface RouteContext {
  params: Promise<{ dateKey: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, { params }: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) {
    return privateError(403, "SAME_ORIGIN_REQUIRED", "A same-origin request is required.");
  }
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
    return privateError(400, "INVALID_JSON", "The request body must be JSON.");
  }
  const decoded = await readBoundedJson(request, 4_096);
  if (!decoded.ok) {
    return privateError(
      400,
      "INVALID_JSON",
      decoded.reason === "payload_too_large"
        ? "The Daily Bounty request is too large."
        : "The request body must be valid JSON.",
    );
  }
  const parsed = claimSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_BOUNTY_REQUEST", "The Daily Bounty action is invalid.");
  }
  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The Daily Bounty session could not be verified.");
  }
  if (!sessionId) {
    return privateError(401, "SESSION_REQUIRED", "Load today's private Daily Bounty board first.");
  }
  try {
    const { dateKey } = await params;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) {
      return privateError(404, "BOUNTY_NOT_FOUND", "That Daily Bounty board is unavailable.");
    }
    return privateNoStoreNoReferrer(NextResponse.json<BountyClaimResponse>(
      await claimTodayBounty(sessionId, dateKey, parsed.data as BountyClaimRequest),
    ));
  } catch (error) {
    if (error instanceof BountyServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Daily Bounty action could not be completed.");
  }
}
