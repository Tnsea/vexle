import { listPartyEvents, PartyServiceError } from "@/server/party-service";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ lobbyId: string }> }

function eventResponse(body: string, status = 200) {
  return new Response(body, {
    status,
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "private, no-store, no-transform",
      "Referrer-Policy": "no-referrer",
      "X-Accel-Buffering": "no",
      "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
      Vary: "Cookie",
    },
  });
}

function cursor(request: Request) {
  const url = new URL(request.url);
  const candidate = url.searchParams.get("after") ?? request.headers.get("last-event-id") ?? "0";
  if (!/^\d{1,12}$/.test(candidate)) return null;
  const value = Number(candidate);
  return Number.isSafeInteger(value) ? value : null;
}

export async function GET(request: Request, context: RouteContext) {
  const after = cursor(request);
  if (after === null) {
    return eventResponse("event: error\ndata: {\"code\":\"PARTY_REQUEST_INVALID\"}\n\n", 400);
  }
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return eventResponse("event: error\ndata: {\"code\":\"PARTY_NOT_FOUND\"}\n\n", 404);
  }
  const { lobbyId } = await context.params;
  try {
    const events = await listPartyEvents(sessionId, lobbyId, after);
    const chunks = ["retry: 3000\n", ": keepalive\n\n"];
    for (const event of events) {
      chunks.push(
        `id: ${event.serverSequence}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`,
      );
    }
    return eventResponse(chunks.join(""));
  } catch (error) {
    const code = error instanceof PartyServiceError ? error.code : "INTERNAL_ERROR";
    const status = error instanceof PartyServiceError ? error.status : 500;
    return eventResponse(`event: error\ndata: ${JSON.stringify({ code })}\n\n`, status);
  }
}
