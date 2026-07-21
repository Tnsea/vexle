import { NextResponse } from "next/server";
import { z } from "zod";

import { CONTENT_ACTIVATION_CACHE_TAGS } from "@/lib/content-activation";
import { acknowledgeContentActivation } from "@/server/content-activation-service";
import {
  contentActivationWorkerError,
  contentActivationWorkerResponse,
} from "@/server/content-activation-http";
import { apiError, readBoundedJson } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const common = {
  requestId: z.string().uuid(),
  expectedRevision: z.number().int().positive(),
  claimId: z.string().uuid(),
};

const successSchema = z.object({
  action: z.literal("succeed"),
  ...common,
  providerDeploymentId: z.string().min(1).max(120),
  deployedRevision: z.string().regex(/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/),
  deployedAt: z.string().max(40),
  cacheTags: z.tuple(CONTENT_ACTIVATION_CACHE_TAGS.map((tag) => z.literal(tag)) as [
    z.ZodLiteral<"content-release">,
    z.ZodLiteral<"daily">,
    z.ZodLiteral<"events">,
    z.ZodLiteral<"packs">,
    z.ZodLiteral<"bounties">,
    z.ZodLiteral<"flags">,
    z.ZodLiteral<"grades">,
  ]),
  cacheInvalidatedAt: z.string().max(40),
  baseUrl: z.string().url().max(2048),
  smokeCheckedAt: z.string().max(40),
  smokeStatus: z.literal("passed"),
}).strict();

const failureSchema = z.object({
  action: z.literal("fail"),
  ...common,
  failureCode: z.string().min(3).max(64),
  failureSummary: z.string().min(1).max(500),
}).strict();

const bodySchema = z.discriminatedUnion("action", [successSchema, failureSchema]);

export async function POST(
  request: Request,
  context: { params: Promise<{ planId: string }> },
) {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return contentActivationWorkerResponse(apiError(415, "JSON_REQUIRED", "The request must use application/json."));
  }
  const decoded = await readBoundedJson(request, 12_000);
  if (!decoded.ok) {
    return contentActivationWorkerResponse(apiError(
      decoded.reason === "payload_too_large" ? 413 : 400,
      decoded.reason === "payload_too_large" ? "PAYLOAD_TOO_LARGE" : "INVALID_JSON",
      decoded.reason === "payload_too_large" ? "The worker acknowledgement is too large." : "The request body must be valid JSON.",
    ));
  }
  const parsed = bodySchema.safeParse(decoded.value);
  if (!parsed.success) {
    return contentActivationWorkerResponse(apiError(400, "ACTIVATION_REQUEST_INVALID", "The worker acknowledgement is invalid."));
  }
  try {
    const { planId } = await context.params;
    return contentActivationWorkerResponse(NextResponse.json(await acknowledgeContentActivation({
      authorization: request.headers.get("authorization"),
      planId,
      ...parsed.data,
    })));
  } catch (error) {
    return contentActivationWorkerError(error);
  }
}
