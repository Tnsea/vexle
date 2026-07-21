import { apiError } from "@/server/http";
import { contentOperatorPrivateResponse } from "@/server/content-operator-http";
import { ContentAssetServiceError } from "@/server/content-asset-service";
import { ContentAssetRegistrationServiceError } from "@/server/content-asset-registration-service";

export function contentAssetRouteError(
  error: unknown,
  fallback = "The content asset operation could not be completed.",
) {
  if (error instanceof ContentAssetServiceError) {
    return contentOperatorPrivateResponse(apiError(error.status, error.code, error.message));
  }
  return contentOperatorPrivateResponse(apiError(500, "CONTENT_ASSET_INTERNAL_ERROR", fallback));
}

export function contentAssetRegistrationRouteError(
  error: unknown,
  fallback = "The content asset registration could not be completed.",
) {
  if (error instanceof ContentAssetRegistrationServiceError) {
    return contentOperatorPrivateResponse(apiError(error.status, error.code, error.message));
  }
  return contentOperatorPrivateResponse(
    apiError(500, "CONTENT_ASSET_REGISTRATION_INTERNAL_ERROR", fallback),
  );
}
