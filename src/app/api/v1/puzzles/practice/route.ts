import { NextResponse } from "next/server";

import { getPracticePuzzle } from "@/server/game-service";
import { getOrCreateSessionId } from "@/server/session";
import type { PuzzleResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const sessionId = await getOrCreateSessionId();
  const searchParams = new URL(request.url).searchParams;
  const exclude = searchParams.get("exclude") ?? undefined;
  const requestedCode = searchParams.get("code") ?? undefined;
  return NextResponse.json<PuzzleResponse>(
    await getPracticePuzzle(sessionId, exclude, requestedCode),
  );
}
