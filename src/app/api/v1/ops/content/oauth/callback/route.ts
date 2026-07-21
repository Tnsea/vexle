import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import {
  CONTENT_OPERATOR_ATTEMPT_COOKIE,
  CONTENT_OPERATOR_SESSION_COOKIE,
  CONTENT_OPERATOR_SESSION_TTL_MS,
  ContentOperatorAuthError,
  contentOperatorAttemptCookieOptions,
  contentOperatorCallbackOrigin,
  contentOperatorSessionCookieOptions,
  exchangeContentOperatorAuthorizationCode,
  verifyContentOperatorOAuthAttempt,
} from "@/server/content-operator-auth";
import { contentOperatorPrivateResponse } from "@/server/content-operator-http";
import { createContentOperatorBrowserSession } from "@/server/content-operator-service";
import { requestOrigin } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function workbenchRedirect(request: Request, status: "ready" | "denied") {
  const url = new URL("/ops/content/manage/", contentOperatorCallbackOrigin(requestOrigin(request)));
  url.searchParams.set("auth", status);
  const response = NextResponse.redirect(url, 303);
  response.cookies.set(CONTENT_OPERATOR_ATTEMPT_COOKIE, "", contentOperatorAttemptCookieOptions(0));
  if (status === "denied") {
    response.cookies.set(CONTENT_OPERATOR_SESSION_COOKIE, "", contentOperatorSessionCookieOptions(0));
  }
  return contentOperatorPrivateResponse(response);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  try {
    if (url.searchParams.has("error")) {
      throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_PROVIDER_CANCELLED", "The provider sign-in was cancelled.");
    }
    const attemptId = url.searchParams.get("attempt") ?? "";
    const code = url.searchParams.get("code") ?? "";
    const attemptToken = (await cookies()).get(CONTENT_OPERATOR_ATTEMPT_COOKIE)?.value;
    if (!attemptToken) {
      throw new ContentOperatorAuthError(400, "CONTENT_OPERATOR_ATTEMPT_INVALID", "The sign-in handoff is missing.");
    }
    const attempt = verifyContentOperatorOAuthAttempt(attemptToken, attemptId);
    const identity = await exchangeContentOperatorAuthorizationCode({
      provider: attempt.provider,
      code,
      verifier: attempt.verifier,
    });
    const session = await createContentOperatorBrowserSession(identity);
    if (!session) return workbenchRedirect(request, "denied");
    const response = workbenchRedirect(request, "ready");
    response.cookies.set(
      CONTENT_OPERATOR_SESSION_COOKIE,
      session.token,
      contentOperatorSessionCookieOptions(Math.floor(CONTENT_OPERATOR_SESSION_TTL_MS / 1000)),
    );
    return response;
  } catch {
    return workbenchRedirect(request, "denied");
  }
}
