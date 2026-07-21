import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { z } from "zod";

import { AccountServiceError, confirmOAuthAccountReview } from "@/server/account-service";
import {
  oauthCookieOptions,
  OAUTH_REVIEW_COOKIE,
  OAuthAccountError,
  verifyOAuthReviewTicket,
} from "@/server/oauth-account";
import {
  apiError,
  privateNoStoreNoReferrer,
  readBoundedJson,
  requireSameOriginMutation,
} from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { OAuthAccountConfirmResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  reviewDigest: z.string().regex(/^sha256:[a-f0-9]{64}$/),
}).strict();

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return privateNoStoreNoReferrer(rejected);
  const bounded = await readBoundedJson(request, 512);
  const parsed = bodySchema.safeParse(bounded.ok ? bounded.value : null);
  if (!parsed.success) {
    return privateError(400, "INVALID_REQUEST", "The sign-in confirmation is invalid.");
  }
  try {
    const [sessionId, cookieStore] = await Promise.all([
      getExistingRawSessionId(),
      cookies(),
    ]);
    const reviewToken = cookieStore.get(OAUTH_REVIEW_COOKIE)?.value;
    if (!sessionId || !reviewToken) {
      throw new OAuthAccountError(400, "OAUTH_REVIEW_INVALID", "The sign-in review is missing.");
    }
    const ticket = verifyOAuthReviewTicket(reviewToken, sessionId);
    const response = privateNoStoreNoReferrer(
      NextResponse.json<OAuthAccountConfirmResponse>(
        await confirmOAuthAccountReview(
          sessionId,
          ticket,
          parsed.data.reviewDigest,
        ),
      ),
    );
    response.cookies.set(OAUTH_REVIEW_COOKIE, "", oauthCookieOptions(0));
    return response;
  } catch (error) {
    if (error instanceof AccountServiceError || error instanceof OAuthAccountError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "The sign-in confirmation could not be completed.");
  }
}
