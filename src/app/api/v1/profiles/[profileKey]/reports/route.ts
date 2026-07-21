import { NextResponse } from "next/server";
import { z } from "zod";

import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import {
  createPublicProfileReport,
  PublicProfileServiceError,
} from "@/server/public-profile-service";
import { getExistingRawSessionId } from "@/server/session";
import { SocialSafetyServiceError } from "@/server/social-safety-service";
import type { SocialReportMutationResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ profileKey: string }> }

const reportSchema = z.object({
  safetySubjectKey: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  reason: z.enum(["abusive-name", "impersonation", "harassment", "spam", "other"]),
  note: z.string().max(600).nullable().optional(),
  requestId: z.string().uuid(),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request, context: RouteContext) {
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
    return privateError(400, "INVALID_REQUEST", "A valid Profile subject, reason, note, and UUID request ID are required.");
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return privateError(409, "PUBLIC_PROFILE_REPORT_ACCOUNT_REQUIRED", "Sign in to your Vexle account before reporting a public Profile.");
  }
  const { profileKey } = await context.params;
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<SocialReportMutationResponse>(
        await createPublicProfileReport(sessionId, profileKey, parsed.data),
        { status: 201 },
      ),
    );
  } catch (error) {
    if (error instanceof PublicProfileServiceError || error instanceof SocialSafetyServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The Profile report could not be submitted.");
  }
}
