import { NextResponse } from "next/server";
import { z } from "zod";

import { AccountServiceError, rotateRecoveryCode } from "@/server/account-service";
import { apiError, rejectCrossOriginMutation } from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";
import type { RotateRecoveryCodeResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({ confirmation: z.literal("ROTATE") }).strict();

export async function POST(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return apiError(400, "INVALID_REQUEST", "Type ROTATE to replace the recovery code.");
  }
  const sessionId = await getOrCreateRawSessionId();
  try {
    return NextResponse.json<RotateRecoveryCodeResponse>(await rotateRecoveryCode(sessionId), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    if (error instanceof AccountServiceError) {
      return apiError(error.status, error.code, error.message);
    }
    return apiError(500, "INTERNAL_ERROR", "The recovery code could not be rotated.");
  }
}
