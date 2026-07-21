import { NextResponse } from "next/server";
import { z } from "zod";

import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import {
  getPublicProfileOwnerState,
  mutatePublicProfile,
  PublicProfileServiceError,
} from "@/server/public-profile-service";
import { getExistingRawSessionId } from "@/server/session";
import type {
  PublicProfileMutationResponse,
  PublicProfileOwnerStateResponse,
} from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("publish"),
    requestId: z.string().uuid(),
    displayName: z.string(),
    consent: z.literal(true),
  }).strict(),
  z.object({
    action: z.literal("update_name"),
    requestId: z.string().uuid(),
    displayName: z.string(),
  }).strict(),
  z.object({ action: z.literal("unpublish"), requestId: z.string().uuid() }).strict(),
  z.object({ action: z.literal("rotate"), requestId: z.string().uuid() }).strict(),
]);

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PublicProfileOwnerStateResponse>(
        await getPublicProfileOwnerState(await getExistingRawSessionId()),
      ),
    );
  } catch (error) {
    if (error instanceof PublicProfileServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Public Profile settings could not be loaded.");
  }
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 1_024);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The Public Profile request is too large.");
  }
  if (!decoded.ok) return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A valid Profile action and UUID request ID are required.");
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(409, "PUBLIC_PROFILE_ACCOUNT_REQUIRED", "Sign in to your Vexle account before publishing.");
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PublicProfileMutationResponse>(
        await mutatePublicProfile(sessionId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof PublicProfileServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Public Profile action could not be saved.");
  }
}
