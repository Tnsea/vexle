import { NextResponse } from "next/server";
import { z } from "zod";

import {
  DrawingTimelineValidationError,
  parseDrawingTimeline,
} from "@/lib/drawing-timeline";
import type { CanonicalAssetHash, FlagModelVersion } from "@/lib/flag-model";
import {
  ChallengeServiceError,
  submitDrawChallengeEntry,
  type ChallengeEntryInput,
} from "@/server/challenge-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingSessionId } from "@/server/session";
import type { DrawChallengeEntryResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bindSchema = z.object({
  kind: z.literal("bind_daily"),
  submissionRequestId: z.string().uuid(),
}).strict();

const drawingSchema = z.object({
  kind: z.literal("draw_challenge"),
  submissionRequestId: z.string().uuid(),
  puzzleId: z.string().min(1).max(120),
  drawingDataUrl: z.string().min(100).max(4_200_000),
  drawingTimeline: z.unknown(),
  flagModelVersion: z.string()
    .regex(/^flag-model-v[1-9][0-9]*$/)
    .transform((value) => value as FlagModelVersion),
  canonicalAssetHash: z.string()
    .regex(/^sha256:[0-9a-f]{64}$/)
    .transform((value) => value as CanonicalAssetHash),
}).strict();

interface RouteContext {
  params: Promise<{ token: string }>;
}

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, { params }: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  let sessionId: string | null;
  try {
    sessionId = await getExistingSessionId();
  } catch {
    return privateError(500, "INTERNAL_ERROR", "The private Challenge drawing could not be saved.");
  }
  if (!sessionId) {
    return privateError(403, "CHALLENGE_NOT_ACCEPTED", "Accept this private Challenge before submitting.");
  }
  const decoded = await readBoundedJson(request, 4_600_000);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The drawing payload is too large.");
  }
  if (!decoded.ok) {
    return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  }
  const bind = bindSchema.safeParse(decoded.value);
  let entry: ChallengeEntryInput;
  if (bind.success) {
    entry = bind.data;
  } else {
    const drawing = drawingSchema.safeParse(decoded.value);
    if (!drawing.success) {
      return privateError(400, "INVALID_REQUEST", "Choose a Daily binding or a complete private drawing submission.");
    }
    try {
      entry = {
        ...drawing.data,
        drawingTimeline: parseDrawingTimeline(drawing.data.drawingTimeline),
      };
    } catch (error) {
      return privateError(
        400,
        "INVALID_DRAWING_TIMELINE",
        error instanceof DrawingTimelineValidationError
          ? error.message
          : "The drawing timeline is invalid.",
      );
    }
  }
  try {
    const { token } = await params;
    return privateNoStoreNoReferrer(NextResponse.json<DrawChallengeEntryResponse>(
      await submitDrawChallengeEntry(sessionId, token, entry),
      { status: 201 },
    ));
  } catch (error) {
    if (error instanceof ChallengeServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The private Challenge drawing could not be saved.");
  }
}
