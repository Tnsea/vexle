import { NextResponse } from "next/server";

import {
  CONTENT_OPERATOR_ATTEMPT_COOKIE,
  CONTENT_OPERATOR_SESSION_COOKIE,
  contentOperatorAttemptCookieOptions,
  contentOperatorSessionCookieOptions,
} from "@/server/content-operator-auth";
import {
  contentOperatorPrivateResponse,
  contentOperatorRouteError,
  getContentOperatorSessionToken,
} from "@/server/content-operator-http";
import { revokeContentOperatorBrowserSession } from "@/server/content-operator-service";
import { requireSameOriginMutation } from "@/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return contentOperatorPrivateResponse(rejected);
  try {
    const result = await revokeContentOperatorBrowserSession(await getContentOperatorSessionToken());
    const response = NextResponse.json(result);
    response.cookies.set(CONTENT_OPERATOR_SESSION_COOKIE, "", contentOperatorSessionCookieOptions(0));
    response.cookies.set(CONTENT_OPERATOR_ATTEMPT_COOKIE, "", contentOperatorAttemptCookieOptions(0));
    return contentOperatorPrivateResponse(response);
  } catch (error) {
    return contentOperatorRouteError(error, "This operator browser could not be signed out.");
  }
}
