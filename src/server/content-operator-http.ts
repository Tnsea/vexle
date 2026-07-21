import { cookies } from "next/headers";

import {
  CONTENT_OPERATOR_SESSION_COOKIE,
} from "@/server/content-operator-auth";
import { ContentOperatorServiceError } from "@/server/content-operator-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";

export function contentOperatorPrivateResponse<ResponseType extends Response>(response: ResponseType) {
  privateNoStoreNoReferrer(response);
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

export async function getContentOperatorSessionToken() {
  return (await cookies()).get(CONTENT_OPERATOR_SESSION_COOKIE)?.value ?? null;
}

export function contentOperatorRouteError(
  error: unknown,
  fallback = "The content operator operation could not be completed.",
) {
  if (error instanceof ContentOperatorServiceError) {
    return contentOperatorPrivateResponse(apiError(error.status, error.code, error.message));
  }
  return contentOperatorPrivateResponse(apiError(500, "CONTENT_OPERATOR_INTERNAL_ERROR", fallback));
}
