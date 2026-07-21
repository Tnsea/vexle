import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import {
  getPracticeAttemptTimeline,
  PracticeAttemptServiceError,
} from "@/server/practice-attempt-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PracticeAttemptTimelineResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const querySchema = z.object({
  country: z.string().regex(/^[a-z]{2}$/).optional(),
  cursor: z.string().min(20).max(512).optional(),
  limit: z.coerce.number().int().min(1).max(24).optional(),
}).strict();

export async function GET(request: Request) {
  const parsed = querySchema.safeParse(
    Object.fromEntries(new URL(request.url).searchParams.entries()),
  );
  if (!parsed.success) {
    return privateNoStoreNoReferrer(apiError(
      400,
      "INVALID_PRACTICE_ATTEMPT_FILTERS",
      "Private Practice history filters are invalid.",
    ));
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<PracticeAttemptTimelineResponse>(
        await getPracticeAttemptTimeline(sessionId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof PracticeAttemptServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(apiError(
      500,
      "INTERNAL_ERROR",
      "Private Practice history could not be loaded.",
    ));
  }
}
