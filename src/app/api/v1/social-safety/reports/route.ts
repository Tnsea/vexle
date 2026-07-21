import { NextResponse } from "next/server";
import { z } from "zod";

import { apiError, privateNoStoreNoReferrer, readBoundedJson, requireSameOriginMutation } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import {
  createSocialReport,
  SocialSafetyServiceError,
} from "@/server/social-safety-service";
import type { SocialReportMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const reportSchema = z.object({
  subjectKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  source: z.enum(["friend", "league"]),
  reason: z.enum(["abusive-name", "impersonation", "harassment", "spam", "other"]),
  note: z.string().max(600).nullable().optional(),
  requestId: z.string().uuid(),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return privateError(415, "JSON_REQUIRED", "The request must use application/json.");
  }
  const decoded = await readBoundedJson(request, 1_024);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return privateError(413, "PAYLOAD_TOO_LARGE", "The report request is too large.");
  }
  if (!decoded.ok) return privateError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = reportSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "A valid subject, source, reason, note, and UUID request ID are required.");
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(409, "RECOVERY_PROFILE_REQUIRED", "Sign in to your Vexle account before submitting a report.");
  }
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<SocialReportMutationResponse>(
        await createSocialReport(sessionId, parsed.data),
        { status: 201 },
      ),
    );
  } catch (error) {
    if (error instanceof SocialSafetyServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The report could not be submitted.");
  }
}
