import { NextResponse } from "next/server";

import { deleteSessionData } from "@/server/game-service";
import { rejectCrossOriginMutation } from "@/server/http";
import { clearSessionCookie, getOrCreateSessionId } from "@/server/session";
import type { DeleteDataResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const rejected = rejectCrossOriginMutation(request);
  if (rejected) return rejected;
  const sessionId = await getOrCreateSessionId();
  const deletedResults = await deleteSessionData(sessionId);
  await clearSessionCookie();
  return NextResponse.json<DeleteDataResponse>({ deleted: true, deletedResults });
}
