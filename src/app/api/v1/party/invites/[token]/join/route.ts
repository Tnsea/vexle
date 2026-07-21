import { z } from "zod";

import { readBoundedJson, requestOrigin, requireSameOriginMutation } from "@/server/http";
import { partyError, partyJson, partyJsonRequired, partyPrivate, partyServiceFailure } from "@/server/party-http";
import { joinPartyByInvite } from "@/server/party-service";
import { getOrCreateRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const joinSchema = z.object({
  displayName: z.string().min(1).max(80),
  requestId: z.string().uuid(),
}).strict();

interface RouteContext { params: Promise<{ token: string }> }

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 512);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party join request is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = joinSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return partyError(400, "INVALID_REQUEST", "A display name and UUID request ID are required.");
  }
  const { token } = await context.params;
  try {
    const sessionId = await getOrCreateRawSessionId();
    return partyJson(
      await joinPartyByInvite(sessionId, token, parsed.data, requestOrigin(request)),
    );
  } catch (error) {
    return partyServiceFailure(error, "The Party invite could not be joined.");
  }
}
