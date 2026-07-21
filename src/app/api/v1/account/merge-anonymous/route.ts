import { NextResponse } from "next/server";
import { z } from "zod";

import { AccountServiceError, confirmAccountMerge } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { AccountMergeResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ mergeToken: z.string().length(64) }).strict();

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "The merge confirmation is invalid.");
  }
  const sessionId = await getOrCreateRawSessionId();
  try {
    return NextResponse.json<AccountMergeResponse>(
      await confirmAccountMerge(sessionId, parsed.data.mergeToken),
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The account merge could not be completed.");
  }
}
