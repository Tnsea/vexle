import { NextResponse } from "next/server";

import { EventServiceError, getActiveLiveEvent } from "@/server/event-service";
import { apiError } from "@/server/http";
import type { ActiveLiveEventResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function publicNoStore<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.delete("Set-Cookie");
  response.headers.delete("Vary");
  return response;
}

export async function GET() {
  try {
    return publicNoStore(NextResponse.json<ActiveLiveEventResponse>(getActiveLiveEvent()));
  } catch (error) {
    if (error instanceof EventServiceError) {
      return publicNoStore(apiError(error.status, error.code, error.message));
    }
    return publicNoStore(
      apiError(500, "EVENT_CALENDAR_UNAVAILABLE", "The Event calendar is unavailable."),
    );
  }
}
