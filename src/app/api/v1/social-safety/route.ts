import { NextResponse } from "next/server";

import {
  getSocialSafetyState,
  SocialSafetyServiceError,
} from "@/server/social-safety-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { SocialSafetyStateResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<SocialSafetyStateResponse>(
        await getSocialSafetyState(await getExistingRawSessionId()),
      ),
    );
  } catch (error) {
    if (error instanceof SocialSafetyServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Social Safety settings could not be loaded.");
  }
}
