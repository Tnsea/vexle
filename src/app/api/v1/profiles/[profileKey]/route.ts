import { NextResponse } from "next/server";

import { apiError, publicNoStoreNoReferrer } from "@/server/http";
import {
  getPublicProfile,
  PublicProfileServiceError,
} from "@/server/public-profile-service";
import type { PublicProfileResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ profileKey: string }> }

function publicError(status: number, code: string, message: string) {
  return publicNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET(_request: Request, context: RouteContext) {
  const { profileKey } = await context.params;
  try {
    return publicNoStoreNoReferrer(
      NextResponse.json<PublicProfileResponse>(await getPublicProfile(profileKey)),
    );
  } catch (error) {
    if (error instanceof PublicProfileServiceError) {
      return publicError(error.status, error.code, error.message);
    }
    return publicError(500, "INTERNAL_ERROR", "That public Profile could not be loaded.");
  }
}
