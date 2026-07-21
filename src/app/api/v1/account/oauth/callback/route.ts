import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  createOAuthReviewTicket,
  exchangeOAuthAuthorizationCode,
  oauthCallbackOrigin,
  oauthCookieOptions,
  OAUTH_ATTEMPT_COOKIE,
  OAUTH_REVIEW_COOKIE,
  OAUTH_REVIEW_TTL_MS,
  OAuthAccountError,
  verifyOAuthAttemptTicket,
} from "@/server/oauth-account";
import { privateNoStoreNoReferrer, requestOrigin } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function accountRedirect(request: Request, status: "review" | "error") {
  const url = new URL("/account/", oauthCallbackOrigin(requestOrigin(request)));
  url.searchParams.set("oauth", status);
  const response = NextResponse.redirect(url, 303);
  response.cookies.set(OAUTH_ATTEMPT_COOKIE, "", oauthCookieOptions(0));
  if (status === "error") {
    response.cookies.set(OAUTH_REVIEW_COOKIE, "", oauthCookieOptions(0));
  }
  return privateNoStoreNoReferrer(response);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const attemptId = url.searchParams.get("attempt") ?? "";
  const code = url.searchParams.get("code") ?? "";
  try {
    if (url.searchParams.has("error")) {
      throw new OAuthAccountError(400, "OAUTH_PROVIDER_CANCELLED", "The provider sign-in was cancelled.");
    }
    const [sessionId, cookieStore] = await Promise.all([
      getExistingRawSessionId(),
      cookies(),
    ]);
    const attemptToken = cookieStore.get(OAUTH_ATTEMPT_COOKIE)?.value;
    if (!sessionId || !attemptToken) {
      throw new OAuthAccountError(400, "OAUTH_ATTEMPT_INVALID", "The sign-in handoff is missing.");
    }
    const attempt = verifyOAuthAttemptTicket(attemptToken, {
      attemptId,
      sourceSessionId: sessionId,
    });
    const identity = await exchangeOAuthAuthorizationCode({
      provider: attempt.provider,
      code,
      verifier: attempt.verifier,
    });
    const review = createOAuthReviewTicket(identity.provider, identity.subjectHash, sessionId);
    const response = accountRedirect(request, "review");
    response.cookies.set(
      OAUTH_REVIEW_COOKIE,
      review.token,
      oauthCookieOptions(Math.floor(OAUTH_REVIEW_TTL_MS / 1000)),
    );
    return response;
  } catch {
    return accountRedirect(request, "error");
  }
}
