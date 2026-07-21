import { NextResponse } from "next/server";
import { z } from "zod";

import {
  DrawingTimelineValidationError,
  parseDrawingTimeline,
} from "@/lib/drawing-timeline";
import type { CanonicalAssetHash, FlagModelVersion } from "@/lib/flag-model";
import { GameServiceError, submitResult } from "@/server/game-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { InvalidDrawingError } from "@/server/scoring";
import { PackServiceError } from "@/server/pack-service";
import { getExistingSessionId, getOrCreateSessionId } from "@/server/session";
import type { PackContentVersion, ResultResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const resultSchema = z
  .object({
    puzzleId: z.string().min(1).max(80),
    mode: z.enum(["daily", "practice", "pack", "archive", "bounty"]),
    drawingDataUrl: z.string().min(100).max(4_200_000),
    drawingTimeline: z.unknown().optional().nullable(),
    flagModelVersion: z.string()
      .regex(/^flag-model-v[1-9][0-9]*$/)
      .transform((value) => value as FlagModelVersion)
      .optional(),
    canonicalAssetHash: z.string()
      .regex(/^sha256:[0-9a-f]{64}$/)
      .transform((value) => value as CanonicalAssetHash)
      .optional(),
    packContentVersion: z.string()
      .regex(/^pack-content-v[1-9][0-9]*$/)
      .transform((value) => value as PackContentVersion)
      .optional(),
    bounty: z.object({
      dateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      targetKey: z.string().min(1).max(80),
      rulesVersion: z.literal("daily-bounty-v1"),
    }).strict().optional(),
  })
  .strict()
  .superRefine((value, context) => {
    if ((value.flagModelVersion === undefined) !== (value.canonicalAssetHash === undefined)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Flag model version and canonical asset hash must be submitted together.",
      });
    }
    if (value.mode === "bounty" && value.bounty === undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Daily Bounty submissions require a board and target.",
      });
    }
    if (
      value.mode === "bounty" &&
      (value.flagModelVersion === undefined || value.canonicalAssetHash === undefined)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Daily Bounty submissions require frozen flag model provenance.",
      });
    }
    if (value.mode === "bounty" && value.packContentVersion !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Pack content provenance is not valid for Daily Bounties.",
      });
    }
    if (value.mode !== "bounty" && value.bounty !== undefined) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Daily Bounty context is only valid in Bounty mode.",
      });
    }
  });

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) {
    return privateNoStoreNoReferrer(apiError(
      403,
      "SAME_ORIGIN_REQUIRED",
      "A same-origin request is required.",
    ));
  }
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
    return privateNoStoreNoReferrer(apiError(400, "INVALID_JSON", "The request body must be JSON."));
  }
  const body = await readBoundedJson(request, 4_600_000);
  if (!body.ok) {
    return privateNoStoreNoReferrer(apiError(
      body.reason === "payload_too_large" ? 413 : 400,
      body.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      body.reason === "payload_too_large"
        ? "The drawing payload is too large."
        : "The request body must be valid JSON.",
    ));
  }
  const requestedMode = typeof body.value === "object" && body.value !== null && !Array.isArray(body.value)
    ? (body.value as Record<string, unknown>).mode
    : null;
  const parsed = resultSchema.safeParse(body.value);
  if (!parsed.success) {
    return privateNoStoreNoReferrer(apiError(
      400,
      requestedMode === "bounty" ? "INVALID_BOUNTY_REQUEST" : "INVALID_REQUEST",
      "Puzzle ID, mode, and a valid PNG drawing are required.",
    ));
  }

  let drawingTimeline = null;
  try {
    drawingTimeline = parsed.data.drawingTimeline
      ? parseDrawingTimeline(parsed.data.drawingTimeline)
      : null;
  } catch (error) {
    if (error instanceof DrawingTimelineValidationError) {
      return privateNoStoreNoReferrer(apiError(400, "INVALID_DRAWING_TIMELINE", error.message));
    }
    return privateNoStoreNoReferrer(apiError(
      400,
      "INVALID_DRAWING_TIMELINE",
      "The drawing timeline is invalid.",
    ));
  }

  try {
    const sessionId = parsed.data.mode === "bounty"
      ? await getExistingSessionId()
      : await getOrCreateSessionId();
    if (!sessionId) {
      return privateNoStoreNoReferrer(apiError(401, "SESSION_REQUIRED", "Start from today's private Daily Bounty board."));
    }
    return privateNoStoreNoReferrer(NextResponse.json<ResultResponse>(
      await submitResult(sessionId, { ...parsed.data, drawingTimeline }),
      { status: 201 },
    ));
  } catch (error) {
    if (error instanceof PackServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    if (error instanceof GameServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    if (error instanceof InvalidDrawingError) {
      return privateNoStoreNoReferrer(apiError(422, "INVALID_DRAWING", error.message));
    }
    return privateNoStoreNoReferrer(apiError(500, "INTERNAL_ERROR", "The result could not be saved."));
  }
}
