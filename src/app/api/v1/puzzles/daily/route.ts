import { NextResponse } from "next/server";

import { getDailyPuzzle } from "@/server/game-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const sessionId = await getOrCreateSessionId();
  return NextResponse.json<PuzzleResponse>(await getDailyPuzzle(sessionId));
}
