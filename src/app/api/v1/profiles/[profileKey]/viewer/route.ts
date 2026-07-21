import { NextResponse } from "next/server";

import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import {
  getPublicProfileViewerState,
  PublicProfileServiceError,
} from "@/server/public-profile-service";
import { getExistingRawSessionId } from "@/server/session";
import type { PublicProfileViewerResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ profileKey: string }> }

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(_request: Request, context: RouteContext) {
  const { profileKey } = await context.params;
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PublicProfileViewerResponse>(
        await getPublicProfileViewerState(await getExistingRawSessionId(), profileKey),
      ),
    );
  } catch (error) {
    if (error instanceof PublicProfileServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Profile safety controls could not be loaded.");
  }
}
