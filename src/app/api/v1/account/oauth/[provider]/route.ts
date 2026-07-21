import { NextResponse } from "next/server";

import {
  accountOAuthAvailability,
  createOAuthAttemptTicket,
  oauthAuthorizationUrl,
  oauthCookieOptions,
  OAUTH_ATTEMPT_COOKIE,
  OAUTH_ATTEMPT_TTL_MS,
  OAuthAccountError,
} from "@/server/oauth-account";
import { apiError, privateNoStoreNoReferrer, requestOrigin } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ provider: string }>;
}

export async function GET(request: Request, { params }: RouteContext) {
  const { provider } = await params;
  if (provider !== "google") {
    return privateNoStoreNoReferrer(
      apiError(404, "OAUTH_PROVIDER_NOT_FOUND", "That sign-in provider is not available."),
    );
  }
  if (!accountOAuthAvailability()[provider]) {
    return privateNoStoreNoReferrer(
      apiError(503, "OAUTH_PROVIDER_UNAVAILABLE", "That sign-in provider is not available."),
    );
  }
  try {
    const sessionId = await getOrCreateRawSessionId();
    const attempt = createOAuthAttemptTicket(provider, sessionId);
    const response = NextResponse.redirect(
      oauthAuthorizationUrl(attempt.ticket, requestOrigin(request)),
      303,
    );
    response.cookies.set(
      OAUTH_ATTEMPT_COOKIE,
      attempt.token,
      oauthCookieOptions(Math.floor(OAUTH_ATTEMPT_TTL_MS / 1000)),
    );
    return privateNoStoreNoReferrer(response);
  } catch (error) {
    if (error instanceof OAuthAccountError) {
      return privateNoStoreNoReferrer(apiError(error.status, error.code, error.message));
    }
    return privateNoStoreNoReferrer(
      apiError(500, "INTERNAL_ERROR", "The sign-in handoff could not be started."),
    );
  }
}
