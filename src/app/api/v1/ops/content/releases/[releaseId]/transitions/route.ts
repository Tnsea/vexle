import { NextResponse } from "next/server";
import { z } from "zod";

import {
  contentOperatorPrivateResponse,
  contentOperatorRouteError,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { transitionContentOperatorRelease } from "@/server/content-operator-service";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const releaseIdSchema = z.string().regex(/^content-release-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{2}$/);
const transitionSchema = z.object({
  action: z.enum(["submit", "approve", "reject"]),
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().min(1).max(1_000_000),
  note: z.string().max(500).optional(),
}).strict().superRefine((value, context) => {
  if (value.action === "reject" && (value.note?.trim().replace(/\s+/g, " ").length ?? 0) < 10) {
    context.addIssue({ code: "custom", path: ["note"], message: "A rejection reason is required." });
  }
  if (value.action !== "reject" && value.note !== undefined) {
    context.addIssue({ code: "custom", path: ["note"], message: "Only a rejection can include a note." });
  }
});

interface RouteContext { params: Promise<{ releaseId: string }> }

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  const { releaseId } = await context.params;
  if (!releaseIdSchema.safeParse(releaseId).success) {
    return contentOperatorPrivateResponse(apiError(404, "WORKFLOW_RELEASE_NOT_FOUND", "That release was not found."));
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 2_048);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return contentOperatorPrivateResponse(apiError(413, "PAYLOAD_TOO_LARGE", "The review action is too large."));
  }
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = transitionSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_REQUEST", "The review action is invalid."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(await transitionContentOperatorRelease({
      sessionToken: await getContentOperatorSessionToken(),
      releaseId,
      ...parsed.data,
    })));
  } catch (error) {
    return contentOperatorRouteError(error, "The review action could not be saved.");
  }
}
