import { NextResponse } from "next/server";
import { z } from "zod";

import {
  loadContentActivationWorkbench,
  scheduleContentActivation,
} from "@/server/content-activation-service";
import { contentActivationRouteError } from "@/server/content-activation-http";
import {
  contentOperatorPrivateResponse,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { apiError, readBoundedJson, requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const releaseSchema = z.object({
  kind: z.literal("release"),
  environment: z.enum(["staging", "production"]),
  activateAt: z.string().max(40),
  note: z.string().max(500).nullable().optional(),
  envelope: z.unknown(),
  requestId: z.string().uuid(),
}).strict();

const rollbackSchema = z.object({
  kind: z.literal("rollback"),
  activateAt: z.string().max(40),
  note: z.string().min(1).max(500),
  targetPlanId: z.string().uuid(),
  requestId: z.string().uuid(),
}).strict();

const requestSchema = z.discriminatedUnion("kind", [releaseSchema, rollbackSchema]);

export async function GET() {
  try {
    return contentOperatorPrivateResponse(NextResponse.json(
      await loadContentActivationWorkbench(await getContentOperatorSessionToken()),
    ));
  } catch (error) {
    return contentActivationRouteError(error, "The activation plans could not be loaded.");
  }
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentOperatorPrivateResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 96_000);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return contentOperatorPrivateResponse(apiError(413, "PAYLOAD_TOO_LARGE", "The activation request is too large."));
  }
  if (!decoded.ok) {
    return contentOperatorPrivateResponse(apiError(400, "INVALID_JSON", "The request body must be valid JSON."));
  }
  const parsed = requestSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentOperatorPrivateResponse(apiError(400, "ACTIVATION_REQUEST_INVALID", "The activation request is invalid."));
  }
  try {
    return contentOperatorPrivateResponse(NextResponse.json(await scheduleContentActivation({
      sessionToken: await getContentOperatorSessionToken(),
      ...parsed.data,
    }), { status: 201 }));
  } catch (error) {
    return contentActivationRouteError(error);
  }
}
