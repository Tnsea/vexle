import { NextResponse } from "next/server";

import { getPracticePuzzle } from "@/server/game-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const sessionId = await getOrCreateSessionId();
  const exclude = new URL(request.url).searchParams.get("exclude") ?? undefined;
  return NextResponse.json<PuzzleResponse>(await getPracticePuzzle(sessionId, exclude));
}
