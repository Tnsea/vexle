import { NextResponse } from "next/server";
import { z } from "zod";

import { rejectCrossOriginMutation } from "@/server/http";
import {
  RankingServiceError,
  updateDailyRankingProfile,
} from "@/server/ranking-service";
import { getOrCreateSessionId } from "@/server/session";
import type { ApiErrorResponse, DailyRankingProfileResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const profileSchema = z.object({
  displayName: z.string().max(80),
  visible: z.boolean(),
}).strict();

const PRIVATE_HEADERS = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  Vary: "Cookie",
} as const;

function privateError(status: number, code: string, message: string) {
  return NextResponse.json<ApiErrorResponse>(
    { error: { code, message } },
    { status, headers: PRIVATE_HEADERS },
  );
}

export async function PATCH(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) {
    const body = (await rejected.json()) as ApiErrorResponse;
    return NextResponse.json<ApiErrorResponse>(body, {
      status: rejected.status,
      headers: PRIVATE_HEADERS,
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }

  const parsed = profileSchema.safeParse(body);
  if (!parsed.success) {
    return privateError(
      400,
      "INVALID_REQUEST",
      "A public name and visibility choice are required.",
    );
  }

  try {
    const sessionId = await getOrCreateSessionId();
    return NextResponse.json<DailyRankingProfileResponse>(
      await updateDailyRankingProfile(sessionId, parsed.data),
      { headers: PRIVATE_HEADERS },
    );
  } catch (error) {
    if (error instanceof RankingServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(
      500,
      "INTERNAL_ERROR",
      "The public ranking profile could not be updated.",
    );
  }
}
