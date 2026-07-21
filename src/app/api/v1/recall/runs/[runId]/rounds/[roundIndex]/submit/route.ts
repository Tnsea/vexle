import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, privateNoStore, rejectCrossOriginMutation } from "@/server/http";
import { RecallServiceError, submitRecallRound } from "@/server/recall-service";
import { getOrCreateSessionId } from "@/server/session";
import { PackServiceError } from "@/server/pack-service";
import type { RecallRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RecallRoundRouteContext {
  params: Promise<{ runId: string; roundIndex: string }>;
}

const submitSchema = z.object({
  colorsByRegion: z.record(z.string().min(1).max(40), z.string().min(4).max(20)),
}).strict();

export async function POST(request: Request, context: RecallRoundRouteContext) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateNoStore(rejected);
  const { runId, roundIndex: rawRoundIndex } = await context.params;
  const roundIndex = Number(rawRoundIndex);
  if (!Number.isInteger(roundIndex) || roundIndex < 1 || roundIndex > 3) {
    return privateNoStore(apiError(400, "INVALID_ROUND", "Recall round must be 1, 2, or 3."));
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateNoStore(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = submitSchema.safeParse(body);
  if (!parsed.success) {
    return privateNoStore(apiError(
      400,
      "INVALID_REQUEST",
      "Every numbered region needs a palette colour.",
    ));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateNoStore(NextResponse.json<RecallRunResponse>(
      await submitRecallRound(sessionId, runId, roundIndex, parsed.data.colorsByRegion),
    ));
  } catch (error) {
    if (error instanceof PackServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    if (error instanceof RecallServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Recall answer could not be saved."));
  }
}
