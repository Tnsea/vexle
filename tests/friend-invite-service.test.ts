import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { findFlag } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  confirmAccountMerge,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  previewAccountMerge,
} from "@/server/account-service";
import {
  acceptDrawChallenge,
  createDrawChallenge,
  submitDrawChallengeEntry,
} from "@/server/challenge-service";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  acceptFriendInvite,
  createOrRotateFriendInvite,
  FriendInviteServiceError,
  friendInviteTokenHash,
  getFriendInviteCenter,
  getPublicFriendInvite,
} from "@/server/friend-invite-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";
process.env.VEXLE_CHALLENGE_SECRET =
  "test-only-draw-challenge-secret-with-more-than-32-characters";

const ORIGIN = "https://local.vexle.test";
const INVITER = "41111111-1111-4111-8111-111111111111";
const INVITEE = "42222222-2222-4222-8222-222222222222";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function practiceResult(sessionId: string, now: Date) {
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await getDatabase().ensureSession(sessionId, now.getTime());
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: "practice:fr",
    date_key: null,
    mode: "practice",
    flag_code: "fr",
    score: 84,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: sampleDrawingTimeline(),
    drawing_png_base64: Buffer.from("friend-invite-creator").toString("base64"),
    created_at: now.getTime(),
  });
}

test("personal links require recovery, rotate safely, and explicit acceptance has zero entitlement", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const database = getDatabase();
  await database.ensureSession(INVITER, now.getTime());
  await database.ensureSession(INVITEE, now.getTime());

  assert.equal((await getFriendInviteCenter(null, ORIGIN, now)).accountRequired, true);
  assert.equal((await getFriendInviteCenter(INVITER, ORIGIN, now)).accountRequired, true);
  await assert.rejects(
    () => createOrRotateFriendInvite(
      INVITER,
      "43333333-3333-4333-8333-333333333333",
      "create",
      ORIGIN,
      now,
    ),
    (error) => error instanceof FriendInviteServiceError && error.code === "RECOVERY_PROFILE_REQUIRED",
  );

  await createRecoveryProfile(INVITER, now);
  const beforeGrowth = await database.getGrowthProgress(INVITEE);
  const first = await createOrRotateFriendInvite(
    INVITER,
    "43333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
    now,
  );
  assert.equal(first.deduplicated, false);
  assert.ok(first.invite);
  const token = tokenFrom(first.invite.url);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const stored = await database.findFriendInviteByTokenHash(friendInviteTokenHash(token));
  assert.ok(stored);
  assert.notEqual(stored.token_hash, token);
  assert.equal(JSON.stringify(stored).includes(token), false);

  const repeated = await createOrRotateFriendInvite(
    INVITER,
    "43333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
    new Date(now.getTime() + 100),
  );
  assert.equal(repeated.deduplicated, true);
  assert.equal(repeated.invite?.url, first.invite.url);
  const existing = await createOrRotateFriendInvite(
    INVITER,
    "44444444-4444-4444-8444-444444444444",
    "create",
    ORIGIN,
    new Date(now.getTime() + 200),
  );
  assert.equal(existing.deduplicated, true);
  assert.equal(existing.invite?.url, first.invite.url);

  assert.equal((await getPublicFriendInvite(token, now)).invite.displayName, null);
  await database.updateRankingProfile(INVITER, {
    display_name: "Public Friend",
    display_name_key: "public friend",
    ranking_visible: true,
  });
  assert.equal((await getPublicFriendInvite(token, now)).invite.displayName, "Public Friend");

  const accepted = await acceptFriendInvite(
    token,
    INVITEE,
    "45555555-5555-4555-8555-555555555555",
    new Date(now.getTime() + 300),
  );
  assert.equal(accepted.accepted, true);
  assert.equal(accepted.deduplicated, false);
  assert.equal(accepted.displayName, "Public Friend");
  assert.deepEqual(await database.getGrowthProgress(INVITEE), beforeGrowth);
  const acceptedAgain = await acceptFriendInvite(
    token,
    INVITEE,
    "45555555-5555-4555-8555-555555555555",
    new Date(now.getTime() + 400),
  );
  assert.equal(acceptedAgain.deduplicated, true);
  assert.deepEqual(await database.getGrowthProgress(INVITEE), beforeGrowth);
  await assert.rejects(
    () => acceptFriendInvite(
      token,
      INVITER,
      "46666666-6666-4666-8666-666666666666",
      new Date(now.getTime() + 500),
    ),
    (error) => error instanceof FriendInviteServiceError && error.code === "FRIEND_INVITE_SELF",
  );

  const center = await getFriendInviteCenter(INVITER, ORIGIN, now);
  assert.deepEqual(center.summary, {
    acceptedConnections: 1,
    sharedChallenges: 0,
    sharedDays: 0,
  });
  assert.equal(center.connections[0]?.displayName, null);

  const rotated = await createOrRotateFriendInvite(
    INVITER,
    "47777777-7777-4777-8777-777777777777",
    "rotate",
    ORIGIN,
    new Date(now.getTime() + 600),
  );
  assert.notEqual(rotated.invite?.url, first.invite.url);
  assert.equal((await getPublicFriendInvite(token, new Date(now.getTime() + 700))).invite.status, "revoked");
  assert.equal(
    (await getPublicFriendInvite(tokenFrom(rotated.invite!.url), new Date(now.getTime() + 700))).invite.status,
    "active",
  );
  const oldCreateRetry = await createOrRotateFriendInvite(
    INVITER,
    "44444444-4444-4444-8444-444444444444",
    "create",
    ORIGIN,
    new Date(now.getTime() + 800),
  );
  assert.equal(oldCreateRetry.deduplicated, true);
  assert.equal(oldCreateRetry.invite?.url, rotated.invite?.url);
  await assert.rejects(
    () => createOrRotateFriendInvite(
      INVITER,
      "44444444-4444-4444-8444-444444444444",
      "rotate",
      ORIGIN,
      new Date(now.getTime() + 900),
    ),
    (error) => error instanceof FriendInviteServiceError && error.code === "FRIEND_INVITE_REQUEST_CONFLICT",
  );
});

test("completed non-cancelled Draw Challenges become the only shared-play activity", async () => {
  const now = new Date("2026-07-18T14:00:00.000Z");
  const database = getDatabase();
  await database.ensureSession(INVITER, now.getTime());
  await database.ensureSession(INVITEE, now.getTime());
  await createRecoveryProfile(INVITER, now);
  const invite = await createOrRotateFriendInvite(
    INVITER,
    "48111111-1111-4111-8111-111111111111",
    "create",
    ORIGIN,
    now,
  );
  const friendToken = tokenFrom(invite.invite!.url);
  await acceptFriendInvite(
    friendToken,
    INVITEE,
    "48222222-2222-4222-8222-222222222222",
    new Date(now.getTime() + 100),
  );

  const source = await practiceResult(INVITER, new Date(now.getTime() + 200));
  const challenge = await createDrawChallenge(
    INVITER,
    source.id,
    "48333333-3333-4333-8333-333333333333",
    ORIGIN,
    new Date(now.getTime() + 300),
  );
  const challengeToken = tokenFrom(challenge.challenge.url);
  const acceptedChallenge = await acceptDrawChallenge(
    INVITEE,
    challengeToken,
    new Date(now.getTime() + 400),
  );
  assert.equal(acceptedChallenge.challenge.state, "accepted");
  const puzzle = acceptedChallenge.challenge.state === "accepted"
    ? acceptedChallenge.challenge.puzzle
    : null;
  assert.ok(puzzle);
  assert.equal((await getFriendInviteCenter(INVITER, ORIGIN, now)).summary.sharedChallenges, 0);

  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await submitDrawChallengeEntry(INVITEE, challengeToken, {
    kind: "draw_challenge",
    submissionRequestId: "48444444-4444-4444-8444-444444444444",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_000));

  const center = await getFriendInviteCenter(
    INVITER,
    ORIGIN,
    new Date(now.getTime() + 2_100),
  );
  assert.deepEqual(center.summary, {
    acceptedConnections: 1,
    sharedChallenges: 1,
    sharedDays: 1,
  });
  assert.equal(center.connections[0]?.sharedChallenges, 1);
  assert.equal(center.connections[0]?.sharedDays, 1);
  assert.equal(center.connections[0]?.lastSharedAt, "2026-07-18T14:00:02.000Z");
});

test("account merge collapses duplicate pairs while export and deletion stay minimal", async () => {
  const now = new Date("2026-07-18T16:00:00.000Z");
  const friend = "49111111-1111-4111-8111-111111111111";
  const target = "49222222-2222-4222-8222-222222222222";
  const source = "49333333-3333-4333-8333-333333333333";
  const database = getDatabase();
  await database.ensureSession(friend, now.getTime());
  await database.ensureSession(target, now.getTime());
  await database.ensureSession(source, now.getTime());
  await createRecoveryProfile(friend, now);
  const targetRecovery = await createRecoveryProfile(target, now);
  const invite = await createOrRotateFriendInvite(
    friend,
    "49444444-4444-4444-8444-444444444444",
    "create",
    ORIGIN,
    now,
  );
  const token = tokenFrom(invite.invite!.url);
  await acceptFriendInvite(
    token,
    target,
    "49555555-5555-4555-8555-555555555555",
    new Date(now.getTime() + 100),
  );
  await acceptFriendInvite(
    token,
    source,
    "49666666-6666-4666-8666-666666666666",
    new Date(now.getTime() + 200),
  );
  assert.equal((await getFriendInviteCenter(friend, ORIGIN, now)).summary.acceptedConnections, 2);

  const preview = await previewAccountMerge(source, targetRecovery.recoveryCode, now);
  await confirmAccountMerge(source, preview.mergeToken, new Date(now.getTime() + 300));
  assert.equal((await getFriendInviteCenter(friend, ORIGIN, now)).summary.acceptedConnections, 1);
  assert.equal((await getFriendInviteCenter(target, ORIGIN, now)).summary.acceptedConnections, 1);

  const exported = await exportRecoveryAccount(target, now);
  const connections = exported.data.friendConnections as Array<Record<string, unknown>>;
  assert.equal(connections.length, 1);
  assert.deepEqual(Object.keys(connections[0]!).sort(), [
    "acceptedAt",
    "displayName",
    "lastSharedAt",
    "role",
    "sharedChallenges",
    "sharedDays",
  ]);
  assert.doesNotMatch(JSON.stringify(connections), /token|digest|session|inviteId|connectionId/i);

  await deleteRecoveryAccount(target);
  assert.equal((await getFriendInviteCenter(friend, ORIGIN, now)).summary.acceptedConnections, 0);
});
