import { NextResponse } from "next/server";
import { z } from "zod";

import { BuildServiceError, createBuildRun } from "@/server/build-service";
import { apiError, privateNoStoreNoReferrer, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import { PackServiceError } from "@/server/pack-service";
import type { BuildRunResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const standardCreateSchema = z.object({
  mode: z.enum(["daily", "practice", "pack"]),
  puzzleId: z.string().min(1).max(80),
  clientRunId: z.string().uuid().optional(),
}).strict();

const archiveCreateSchema = z.object({
  mode: z.literal("archive"),
  archiveDateKey: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  clientRunId: z.string().uuid().optional(),
}).strict();

const createSchema = z.union([standardCreateSchema, archiveCreateSchema]);

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  return privateNoStoreNoReferrer(response);
}

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return privateResponse(rejected);
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return privateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return privateResponse(apiError(400, "INVALID_REQUEST", "Build mode and puzzle ID are required."));
  try {
    const sessionId = await getOrCreateSessionId();
    const response = await createBuildRun(
      sessionId,
      parsed.data.mode,
      parsed.data.mode === "archive" ? undefined : parsed.data.puzzleId,
      new Date(),
      parsed.data.clientRunId,
      parsed.data.mode === "archive" ? parsed.data.archiveDateKey : undefined,
    );
    return privateResponse(NextResponse.json<BuildRunResponse>(response, {
      status: response.deduplicated ? 200 : 201,
    }));
  } catch (error) {
    if (error instanceof PackServiceError) return privateResponse(apiError(error.status, error.code, error.message));
    if (error instanceof BuildServiceError) return privateResponse(apiError(error.status, error.code, error.message));
    return privateResponse(apiError(500, "INTERNAL_ERROR", "The Build run could not be started."));
  }
}
