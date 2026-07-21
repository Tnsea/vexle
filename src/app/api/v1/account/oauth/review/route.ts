import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { AccountServiceError, getOAuthAccountReview } from "@/server/account-service";
import {
  oauthCookieOptions,
  OAUTH_REVIEW_COOKIE,
  OAuthAccountError,
  verifyOAuthReviewTicket,
} from "@/server/oauth-account";
import {
  apiError,
  privateNoStoreNoReferrer,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { OAuthAccountReviewResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    const [sessionId, cookieStore] = await Promise.all([
      getExistingRawSessionId(),
      cookies(),
    ]);
    const reviewToken = cookieStore.get(OAUTH_REVIEW_COOKIE)?.value;
    if (!sessionId || !reviewToken) {
      return privateNoStoreNoReferrer(new NextResponse(null, { status: 204 }));
    }
    const ticket = verifyOAuthReviewTicket(reviewToken, sessionId);
    return privateNoStoreNoReferrer(
      NextResponse.json<OAuthAccountReviewResponse>(
        await getOAuthAccountReview(sessionId, ticket),
      ),
    );
  } catch (error) {
    if (error instanceof AccountServiceError || error instanceof OAuthAccountError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The sign-in review could not be loaded.");
  }
}

export async function DELETE(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const response = privateNoStoreNoReferrer(new NextResponse(null, { status: 204 }));
  response.cookies.set(OAUTH_REVIEW_COOKIE, "", oauthCookieOptions(0));
  return response;
}
