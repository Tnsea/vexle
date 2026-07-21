import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, privateNoStore, rejectCrossOriginMutation } from "@/server/http";
import { createRecallRun, RecallServiceError } from "@/server/recall-service";
import { PackServiceError } from "@/server/pack-service";
import { getOrCreateSessionId } from "@/server/session";
import type { RecallRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const runSchema = z.object({
  mode: z.enum(["daily", "practice", "pack", "archive"]),
  packKey: z.string().min(3).max(80).optional(),
  clientRunId: z.string().uuid().optional(),
  archiveDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict().superRefine((value, context) => {
  if (value.mode === "pack" && (!value.packKey || !value.clientRunId)) {
    context.addIssue({
      code: "custom",
      message: "Pack Recall requires a Pack key and client run ID.",
    });
  }
  if (value.mode === "archive" && !value.archiveDateKey) {
    context.addIssue({
      code: "custom",
      message: "Historical Recall requires an Archive date.",
    });
  }
  if (value.mode !== "pack" && (value.packKey || value.clientRunId)) {
    context.addIssue({
      code: "custom",
      message: "Pack fields apply only to Pack Recall.",
    });
  }
  if (value.mode !== "archive" && value.archiveDateKey) {
    context.addIssue({
      code: "custom",
      message: "Archive date applies only to Historical Recall.",
    });
  }
});

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateNoStore(rejected);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateNoStore(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = runSchema.safeParse(body);
  if (!parsed.success) {
    return privateNoStore(apiError(400, "INVALID_REQUEST", "Choose a valid Recall mode and source."));
  }
  try {
    const sessionId = await getOrCreateSessionId();
    const response = await createRecallRun(
      sessionId,
      parsed.data.mode,
      new Date(),
      parsed.data.packKey,
      parsed.data.clientRunId,
      parsed.data.archiveDateKey,
    );
    return privateNoStore(NextResponse.json<RecallRunResponse>(response, {
      status: response.deduplicated ? 200 : 201,
    }));
  } catch (error) {
    if (error instanceof PackServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    if (error instanceof RecallServiceError) {
      return privateNoStore(apiError(error.status, error.code, error.message));
    }
    return privateNoStore(apiError(500, "INTERNAL_ERROR", "The Recall run could not be started."));
  }
}
