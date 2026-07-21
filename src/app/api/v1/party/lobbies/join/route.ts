import { z } from "zod";

import { readBoundedJson, requestOrigin, requireSameOriginMutation } from "@/server/http";
import { partyError, partyJson, partyJsonRequired, partyPrivate, partyServiceFailure } from "@/server/party-http";
import { joinPartyByCode } from "@/server/party-service";
import { getOrCreateRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const joinSchema = z.object({
  roomCode: z.string().min(1).max(32),
  displayName: z.string().min(1).max(80),
  requestId: z.string().uuid(),
}).strict();

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 768);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party join request is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = joinSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return partyError(400, "INVALID_REQUEST", "A room code, display name and UUID request ID are required.");
  }
  try {
    const sessionId = await getOrCreateRawSessionId();
    return partyJson(
      await joinPartyByCode(
        sessionId,
        parsed.data.roomCode,
        { displayName: parsed.data.displayName, requestId: parsed.data.requestId },
        requestOrigin(request),
      ),
    );
  } catch (error) {
    return partyServiceFailure(error, "The Party room could not be joined.");
  }
}
