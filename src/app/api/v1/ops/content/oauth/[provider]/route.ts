import { NextResponse } from "next/server";

import {
  CONTENT_OPERATOR_ATTEMPT_COOKIE,
  CONTENT_OPERATOR_ATTEMPT_TTL_MS,
  ContentOperatorAuthError,
  contentOperatorAttemptCookieOptions,
  contentOperatorAuthorizationUrl,
  contentOperatorOAuthAvailability,
  createContentOperatorOAuthAttempt,
  isContentOperatorProvider,
} from "@/server/content-operator-auth";
import { contentOperatorPrivateResponse } from "@/server/content-operator-http";
import { apiError, requestOrigin } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ provider: string }> }

export async function GET(request: Request, context: RouteContext) {
  const { provider } = await context.params;
  if (!isContentOperatorProvider(provider)) {
    return contentOperatorPrivateResponse(
      apiError(404, "CONTENT_OPERATOR_PROVIDER_NOT_FOUND", "That operator sign-in provider is unavailable."),
    );
  }
  if (!contentOperatorOAuthAvailability()[provider]) {
    return contentOperatorPrivateResponse(
      apiError(503, "CONTENT_OPERATOR_PROVIDER_UNAVAILABLE", "That operator sign-in provider is unavailable."),
    );
  }
  try {
    const attempt = createContentOperatorOAuthAttempt(provider);
    const response = NextResponse.redirect(
      contentOperatorAuthorizationUrl(attempt.ticket, requestOrigin(request)),
      303,
    );
    response.cookies.set(
      CONTENT_OPERATOR_ATTEMPT_COOKIE,
      attempt.token,
      contentOperatorAttemptCookieOptions(Math.floor(CONTENT_OPERATOR_ATTEMPT_TTL_MS / 1000)),
    );
    return contentOperatorPrivateResponse(response);
  } catch (error) {
    if (error instanceof ContentOperatorAuthError) {
      return contentOperatorPrivateResponse(apiError(error.status, error.code, error.message));
    }
    return contentOperatorPrivateResponse(
      apiError(500, "CONTENT_OPERATOR_INTERNAL_ERROR", "The operator sign-in could not be started."),
    );
  }
}
