import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach } from "node:test";

import { findFlag } from "@/lib/flag-catalog";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  createPartyLobby,
  getPartyLobby,
  getPartyRecap,
  getPublicPartyRecap,
  joinPartyByInvite,
  mutatePartyLobby,
  mutatePartyRecapConsent,
  mutatePartyRecapPublication,
  PartyServiceError,
  submitPartyDrawing,
} from "@/server/party-service";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PARTY_SECRET = "test-only-party-recap-secret-with-at-least-thirty-two-characters";

const origin = "https://local.vexle.test";
const host = "60111111-1111-4111-8111-111111111111";
const guest = "60222222-2222-4222-8222-222222222222";
const outsider = "60333333-3333-4333-8333-333333333333";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function completedDrawRoom() {
  const at = new Date("2026-07-19T12:00:00.000Z");
  for (const sessionId of [host, guest, outsider]) {
    await getDatabase().ensureSession(sessionId, 0);
  }
  const created = await createPartyLobby(host, {
    displayName: "Recap host",
    requestId: randomUUID(),
  }, origin, at);
  await joinPartyByInvite(guest, tokenFrom(created.capability.inviteUrl), {
    displayName: "Recap guest",
    requestId: randomUUID(),
  }, origin, at);
  for (const sessionId of [host, guest]) {
    await mutatePartyLobby(sessionId, created.lobby.id, {
      action: "ready",
      ready: true,
      requestId: randomUUID(),
    }, origin, at);
  }
  const active = await mutatePartyLobby(host, created.lobby.id, {
    action: "start",
    requestId: randomUUID(),
  }, origin, at);
  const flag = findFlag(active.round!.puzzle!.flagCode)!;
  await submitPartyDrawing(host, created.lobby.id, {
    roundId: active.round!.id,
    requestId: randomUUID(),
    submissionNonce: active.round!.submissionNonce!,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
  }, origin, new Date(at.getTime() + 2_000));
  await mutatePartyLobby(guest, created.lobby.id, {
    action: "leave",
    requestId: randomUUID(),
  }, origin, new Date(at.getTime() + 3_000));
  for (const tick of [30_000, 60_000]) {
    await mutatePartyLobby(host, created.lobby.id, {
      action: "heartbeat",
      requestId: randomUUID(),
    }, origin, new Date(at.getTime() + tick));
  }
  const resultAt = new Date(active.round!.locksAt).getTime() + 1;
  const result = await getPartyLobby(host, created.lobby.id, origin, new Date(resultAt));
  assert.equal(result.lobby.status, "round-result");
  const completed = await mutatePartyLobby(host, created.lobby.id, {
    action: "advance",
    requestId: randomUUID(),
  }, origin, new Date(resultAt + 1));
  assert.equal(completed.lobby.status, "completed");
  return { lobbyId: created.lobby.id, completedAt: new Date(resultAt + 1) };
}

test("Party recap stays private, requires every consent and closes on withdrawal", async () => {
  const { lobbyId, completedAt } = await completedDrawRoom();
  const growthBeforeRecap = await getDatabase().getGrowthProgress(host);
  const privateRecap = await getPartyRecap(host, lobbyId, origin, completedAt);
  assert.equal(privateRecap.visibility, "private");
  assert.equal(privateRecap.rulesVersion, "party-recap-v1");
  assert.equal(privateRecap.recap.roundCount, 1);
  assert.equal(privateRecap.recap.rounds[0]?.submissions.length, 2);
  assert.equal(privateRecap.recap.rounds[0]?.submissions[0]?.drawingDataUrl?.startsWith("data:image/png;base64,"), true);
  assert.equal(privateRecap.recap.rounds[0]?.submissions[1]?.drawingDataUrl, null);
  assert.deepEqual(privateRecap.consent, { agreed: 0, required: 2, allConsented: false });
  assert.equal(privateRecap.publication.canPublish, false);
  assert.equal(JSON.stringify(privateRecap).includes(host), false);
  assert.equal(JSON.stringify(privateRecap).includes("drawingTimeline"), false);

  await assert.rejects(
    () => getPartyRecap(outsider, lobbyId, origin, completedAt),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECAP_UNAVAILABLE",
  );

  const hostConsentRequest = randomUUID();
  const hostConsent = await mutatePartyRecapConsent(host, lobbyId, {
    action: "consent",
    requestId: hostConsentRequest,
  }, origin, completedAt);
  const hostConsentRetry = await mutatePartyRecapConsent(host, lobbyId, {
    action: "consent",
    requestId: hostConsentRequest,
  }, origin, completedAt);
  assert.equal(hostConsent.consent.agreed, 1);
  assert.equal(hostConsentRetry.deduplicated, true);
  await assert.rejects(
    () => mutatePartyRecapPublication(host, lobbyId, {
      action: "publish",
      requestId: randomUUID(),
    }, origin, completedAt),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECAP_CONSENT_REQUIRED",
  );

  const guestConsent = await mutatePartyRecapConsent(guest, lobbyId, {
    action: "consent",
    requestId: randomUUID(),
  }, origin, completedAt);
  assert.deepEqual(guestConsent.consent, { agreed: 2, required: 2, allConsented: true });
  assert.equal(guestConsent.publication.canPublish, false);

  const publishRequest = randomUUID();
  const published = await mutatePartyRecapPublication(host, lobbyId, {
    action: "publish",
    requestId: publishRequest,
  }, origin, completedAt);
  const publishRetry = await mutatePartyRecapPublication(host, lobbyId, {
    action: "publish",
    requestId: publishRequest,
  }, origin, completedAt);
  assert.equal(published.publication.status, "published");
  assert.match(published.publication.shareUrl!, /\/party\/recap\/[A-Za-z0-9_-]{43}$/);
  assert.equal(publishRetry.publication.shareUrl, published.publication.shareUrl);
  assert.equal(publishRetry.deduplicated, true);

  const publicToken = tokenFrom(published.publication.shareUrl!);
  const publicRecap = await getPublicPartyRecap(publicToken, completedAt);
  assert.equal(publicRecap.visibility, "public");
  assert.equal(JSON.stringify(publicRecap).includes("isViewer"), false);
  assert.equal(JSON.stringify(publicRecap).includes("consent"), false);
  assert.equal(JSON.stringify(publicRecap).includes("publication"), false);
  assert.equal(JSON.stringify(publicRecap).includes("playerId"), false);
  assert.equal(JSON.stringify(publicRecap).includes("requestId"), false);

  const withdrawn = await mutatePartyRecapConsent(guest, lobbyId, {
    action: "withdraw",
    requestId: randomUUID(),
  }, origin, new Date(completedAt.getTime() + 1));
  assert.equal(withdrawn.publication.status, "revoked");
  await assert.rejects(
    () => getPublicPartyRecap(publicToken, new Date(completedAt.getTime() + 2)),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECAP_UNAVAILABLE",
  );
  assert.deepEqual(await getDatabase().getGrowthProgress(host), growthBeforeRecap);
});

test("Party recap Host can rotate and revoke an all-consented public capability", async () => {
  const { lobbyId, completedAt } = await completedDrawRoom();
  for (const sessionId of [host, guest]) {
    await mutatePartyRecapConsent(sessionId, lobbyId, {
      action: "consent",
      requestId: randomUUID(),
    }, origin, completedAt);
  }
  const first = await mutatePartyRecapPublication(host, lobbyId, {
    action: "publish",
    requestId: randomUUID(),
  }, origin, completedAt);
  const firstToken = tokenFrom(first.publication.shareUrl!);
  const rotated = await mutatePartyRecapPublication(host, lobbyId, {
    action: "rotate",
    requestId: randomUUID(),
  }, origin, new Date(completedAt.getTime() + 1));
  const secondToken = tokenFrom(rotated.publication.shareUrl!);
  assert.notEqual(secondToken, firstToken);
  await assert.rejects(() => getPublicPartyRecap(firstToken, completedAt));
  assert.equal((await getPublicPartyRecap(secondToken, completedAt)).visibility, "public");

  const revoked = await mutatePartyRecapPublication(host, lobbyId, {
    action: "revoke",
    requestId: randomUUID(),
  }, origin, new Date(completedAt.getTime() + 2));
  assert.equal(revoked.publication.status, "revoked");
  await assert.rejects(() => getPublicPartyRecap(secondToken, completedAt));
});

test("Party recap private and public reads fail closed after source retention", async () => {
  const { lobbyId, completedAt } = await completedDrawRoom();
  const initial = await getPartyRecap(host, lobbyId, origin, completedAt);
  for (const sessionId of [host, guest]) {
    await mutatePartyRecapConsent(sessionId, lobbyId, {
      action: "consent",
      requestId: randomUUID(),
    }, origin, completedAt);
  }
  const published = await mutatePartyRecapPublication(host, lobbyId, {
    action: "publish",
    requestId: randomUUID(),
  }, origin, completedAt);
  const afterRetention = new Date(new Date(initial.recap.expiresAt).getTime() + 1);
  await assert.rejects(
    () => getPartyRecap(host, lobbyId, origin, afterRetention),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECAP_UNAVAILABLE",
  );
  await assert.rejects(
    () => getPublicPartyRecap(tokenFrom(published.publication.shareUrl!), afterRetention),
    (error) => error instanceof PartyServiceError && error.code === "PARTY_RECAP_UNAVAILABLE",
  );
});
