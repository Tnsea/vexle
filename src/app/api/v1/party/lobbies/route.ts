import { z } from "zod";

import { createPartyLobby } from "@/server/party-service";
import {
  partyError,
  partyJson,
  partyJsonRequired,
  partyPrivate,
  partyServiceFailure,
} from "@/server/party-http";
import {
  readBoundedJson,
  requestOrigin,
  requireSameOriginMutation,
} from "@/server/http";
import { getOrCreateRawSessionId } from "@/server/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z
  .object({
    displayName: z.string().min(1).max(80),
    requestId: z.string().uuid(),
    mode: z.enum(["draw", "recall", "spy"]).optional(),
    recallDifficulty: z.enum(["easy", "medium", "hard"]).optional(),
    poolId: z.string().regex(
      /^(?:classics|world|(?:pack|event):[a-z0-9][a-z0-9-]{2,79})$/,
    ).max(86).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    const mode = value.mode ?? "draw";
    if (mode !== "recall" && value.recallDifficulty !== undefined) {
      context.addIssue({
        code: "custom",
        message: "Recall difficulty is only valid for Recall Battle.",
        path: ["recallDifficulty"],
      });
    }
  });

export async function POST(request: Request) {
  const rejected = requireSameOriginMutation(request);
  if (rejected) return partyPrivate(rejected);
  const contentTypeError = partyJsonRequired(request);
  if (contentTypeError) return contentTypeError;
  const decoded = await readBoundedJson(request, 512);
  if (!decoded.ok && decoded.reason === "payload_too_large") {
    return partyError(413, "PAYLOAD_TOO_LARGE", "The Party request is too large.");
  }
  if (!decoded.ok) return partyError(400, "INVALID_JSON", "The request body must be valid JSON.");
  const parsed = createSchema.safeParse(decoded.value);
  if (!parsed.success) {
    return partyError(400, "INVALID_REQUEST", "A display name and UUID request ID are required.");
  }
  try {
    const sessionId = await getOrCreateRawSessionId();
    return partyJson(
      await createPartyLobby(sessionId, parsed.data, requestOrigin(request)),
      201,
    );
  } catch (error) {
    return partyServiceFailure(error, "The Party room could not be created.");
  }
}
