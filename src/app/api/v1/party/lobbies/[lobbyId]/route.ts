import { z } from "zod";

import { readBoundedJson, requestOrigin, requireSameOriginMutation } from "@/server/http";
import { partyError, partyJson, partyJsonRequired, partyPrivate, partyServiceFailure } from "@/server/party-http";
import { getPartyLobby, mutatePartyLobby } from "@/server/party-service";
import { getExistingRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const mutationSchema = z.object({
  action: z.enum(["configure", "ready", "start", "advance", "heartbeat", "leave", "close"]),
  requestId: z.string().uuid(),
  ready: z.boolean().optional(),
  mode: z.enum(["draw", "recall", "spy"]).optional(),
  recallDifficulty: z.enum(["easy", "medium", "hard"]).optional(),
  poolId: z.string().regex(
    /^(?:classics|world|(?:pack|event):[a-z0-9][a-z0-9-]{2,79})$/,
  ).max(86).optional(),
}).strict().superRefine((value, context) => {
  if (value.action === "ready" && typeof value.ready !== "boolean") {
    context.addIssue({ code: "custom", message: "Ready state is required.", path: ["ready"] });
  }
  if (value.action !== "ready" && value.ready !== undefined) {
    context.addIssue({ code: "custom", message: "Ready state is not valid for this action.", path: ["ready"] });
  }
  if (value.action === "configure" && value.mode === undefined) {
    context.addIssue({ code: "custom", message: "Mode is required.", path: ["mode"] });
  }
  if (value.action !== "configure" && (value.mode !== undefined || value.recallDifficulty !== undefined || value.poolId !== undefined)) {
    context.addIssue({ code: "custom", message: "Configuration is not valid for this action.", path: ["mode"] });
  }
  if (value.action === "configure" && value.mode !== "recall" && value.recallDifficulty !== undefined) {
    context.addIssue({ code: "custom", message: "Recall difficulty is only valid for Recall Battle.", path: ["recallDifficulty"] });
  }
});

interface RouteContext { params: Promise<{ lobbyId: string }> }

export async function GET(request: Request, context: RouteContext) {
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return partyError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  const { lobbyId } = await context.params;
  try {
    return partyJson(await getPartyLobby(sessionId, lobbyId, requestOrigin(request)));
  } catch (error) {
    return partyServiceFailure(error, "The Party room could not be loaded.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 512);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party mutation is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = mutationSchema.safeParse(decoded.value);
  if (!parsed.success) return partyError(400, "INVALID_REQUEST", "The Party action is invalid.");
  const sessionId = await getExistingRawSessionId();
  if (!sessionId) return partyError(404, "PARTY_NOT_FOUND", "This Party room was not found.");
  const { lobbyId } = await context.params;
  try {
    return partyJson(
      await mutatePartyLobby(sessionId, lobbyId, parsed.data, requestOrigin(request)),
    );
  } catch (error) {
    return partyServiceFailure(error, "The Party room could not be updated.");
  }
}
