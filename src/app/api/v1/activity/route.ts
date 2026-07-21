import { NextResponse } from "next/server";

import {
  getPrivateActivityInbox,
  PrivateActivityServiceError,
} from "@/server/private-activity-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getExistingRawSessionId } from "@/server/session";
import type { PrivateActivityInboxResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function privateError(status: number, code: string, message: string) {
  return privateNoStoreNoReferrer(apiError(status, code, message));
}

export async function GET() {
  try {
    return privateNoStoreNoReferrer(
      NextResponse.json<PrivateActivityInboxResponse>(
        await getPrivateActivityInbox(await getExistingRawSessionId()),
      ),
    );
  } catch (error) {
    if (error instanceof PrivateActivityServiceError) {
      return privateError(error.status, error.code, error.message);
    }
    return privateError(500, "INTERNAL_ERROR", "Private activity could not be loaded.");
  }
}
