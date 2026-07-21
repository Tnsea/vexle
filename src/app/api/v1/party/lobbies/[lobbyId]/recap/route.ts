import { requestOrigin } from "@/server/http";
import { partyError, partyJson, partyServiceFailure } from "@/server/party-http";
import { getPartyRecap } from "@/server/party-service";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RouteContext { params: Promise<{ lobbyId: string }> }

export async function GET(request: Request, context: RouteContext) {
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) {
    return partyError(404, "PARTY_RECAP_UNAVAILABLE", "This Party recap is unavailable.");
  }
  const { lobbyId } = await context.params;
  try {
    return partyJson(await getPartyRecap(sessionId, lobbyId, requestOrigin(request)));
  } catch (error) {
    return partyServiceFailure(error, "The Party recap could not be loaded.");
  }
}
