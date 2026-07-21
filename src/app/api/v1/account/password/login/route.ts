import { NextResponse } from "next/server";
import { z } from "zod";

import {
  AccountServiceError,
  consumePasswordAccountRateLimit,
  loginPasswordAccount,
} from "@/server/account-service";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { PasswordAccountResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const loginSchema = z.object({
  identifier: z.string().min(3).max(254),
  password: z.string().min(1).max(128),
}).strict();

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const decoded = await readBoundedJson(request, 1_024);
  if (!decoded.ok) {
    const error = decoded.reason === "payload_too_large"
      ? apiError(413, "PAYLOAD_TOO_LARGE", "The sign-in request is too large.")
      : apiError(400, "INVALID_JSON", "The request body must be valid JSON.");
    return privateNoStoreNoReferrer(error);
  }
  const parsed = loginSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return privateNoStoreNoReferrer(
      apiError(401, "INVALID_CREDENTIALS", "The username, email, or password is incorrect."),
    );
  }
  try {
    const rateLimit = await consumePasswordAccountRateLimit(
      request,
      "login",
      parsed.data.identifier,
    );
    if (!rateLimit.allowed) {
      const response = apiError(
        429,
        "ACCOUNT_AUTH_RATE_LIMITED",
        "Too many sign-in attempts. Try again later.",
      );
      response.headers.set("Retry-After", String(rateLimit.retryAfterSeconds));
      return privateNoStoreNoReferrer(response);
    }
    const sessionId = await getOrCreateRawSessionId();
    return privateNoStoreNoReferrer(
      NextResponse.json<PasswordAccountResponse>(
        await loginPasswordAccount(sessionId, parsed.data),
      ),
    );
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(
      apiError(500, "INTERNAL_ERROR", "The Vexle account could not be signed in."),
    );
  }
}
