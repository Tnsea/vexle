import { z } from "zod";

import { readBoundedJson, requestOrigin, requireSameOriginMutation } from "@/server/http";
import { partyError, partyJson, partyJsonRequired, partyPrivate, partyServiceFailure } from "@/server/party-http";
import { mutatePartyRecapPublication } from "@/server/party-service";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["publish", "rotate", "revoke"]),
  requestId: z.string().uuid(),
}).strict();

interface RouteContext { params: Promise<{ lobbyId: string }> }

export async function POST(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 256);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party recap action is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = schema.safeParse(decoded.value);
  if (!parsed.success) return partyError(400, "INVALID_REQUEST", "The Party recap action is invalid.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return partyError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  const { lobbyId } = await context.params;
  try {
    return partyJson(
      await mutatePartyRecapPublication(
        sessionId,
        lobbyId,
        parsed.data,
        requestOrigin(request),
      ),
    );
  } catch (error) {
    return partyServiceFailure(error, "The Party recap publication could not be updated.");
  }
}
