import { ContentActivationServiceError } from "@/server/content-activation-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";

export function contentActivationRouteError(
  error: unknown,
  fallback = "The content activation operation could not be completed.",
) {
  if (error instanceof ContentActivationServiceError) {
    const response = apiError(error.status, error.code, error.message);
    privateNoStoreNoReferrer(response);
    response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
    return response;
  }
  const response = apiError(500, "CONTENT_ACTIVATION_INTERNAL_ERROR", fallback);
  privateNoStoreNoReferrer(response);
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

export function contentActivationWorkerResponse<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "private, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  response.headers.set("Vary", "Authorization");
  return response;
}

export function contentActivationWorkerError(
  error: unknown,
  fallback = "The deployment worker operation could not be completed.",
) {
  const response = error instanceof ContentActivationServiceError
    ? apiError(error.status, error.code, error.message)
    : apiError(500, "CONTENT_ACTIVATION_INTERNAL_ERROR", fallback);
  return contentActivationWorkerResponse(response);
}
