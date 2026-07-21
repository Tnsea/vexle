import { NextResponse } from "next/server";

import { CollectionServiceError, equipCollectible } from "@/server/collection-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { CollectiblesResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ collectibleId: string }> },
) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  try {
    const sessionId = await getOrCreateSessionId();
    const { collectibleId } = await context.params;
    return NextResponse.json<CollectiblesResponse>(
      await equipCollectible(sessionId, collectibleId),
      {
        headers: {
          "Cache-Control": "private, no-store",
          "Referrer-Policy": "no-referrer",
          Vary: "Cookie",
        },
      },
    );
  } catch (error) {
    if (error instanceof CollectionServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The Sticker could not be equipped.");
  }
}
