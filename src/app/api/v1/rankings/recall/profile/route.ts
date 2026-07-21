import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, rejectCrossOriginMutation } from "@/server/http";
import {
  RecallRankingServiceError,
  updateRecallRankingProfile,
} from "@/server/recall-ranking-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallRankingProfileResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.discriminatedUnion("visible", [
  z.object({ visible: z.literal(false), displayName: z.string().max(80).optional() }).strict(),
  z.object({ visible: z.literal(true), displayName: z.string().max(80) }).strict(),
]);

export async function PATCH(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "A visibility choice and public name are required.");
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<RecallRankingProfileResponse>(
      await updateRecallRankingProfile(sessionId, parsed.data),
      { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } },
    );
  } catch (error) {
    if (error instanceof RecallRankingServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The Recall ranking choice could not be updated.");
  }
}
