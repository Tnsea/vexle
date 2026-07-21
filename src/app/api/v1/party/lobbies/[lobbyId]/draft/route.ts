import { z } from "zod";

import { readBoundedJson, requestOrigin, requireSameOriginMutation } from "@/server/http";
import { partyError, partyJson, partyJsonRequired, partyPrivate, partyServiceFailure } from "@/server/party-http";
import { savePartyDraft } from "@/server/party-service";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const draftSchema = z.object({
  roundId: z.string().uuid(),
  requestId: z.string().uuid(),
  drawingDataUrl: z.string().min(1).max(4_300_000),
  drawingTimeline: z.unknown(),
}).strict();

interface RouteContext { params: Promise<{ lobbyId: string }> }

export async function PUT(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 4_700_000);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party draft is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = draftSchema.safeParse(decoded.value);
  if (!parsed.success) return partyError(400, "INVALID_REQUEST", "The Party draft is invalid.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return partyError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  const { lobbyId } = await context.params;
  try {
    return partyJson(await savePartyDraft(sessionId, lobbyId, parsed.data, requestOrigin(request)));
  } catch (error) {
    return partyServiceFailure(error, "The Party draft could not be saved.");
  }
}
