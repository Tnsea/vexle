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
} from "@/server/friend-invite-service";
import {
  getPrivateActivityInbox,
  markPrivateActivityRead,
  PrivateActivityServiceError,
} from "@/server/private-activity-service";
import {
  createPrivateLeague,
  getPrivateLeagueDetail,
  joinPrivateLeague,
  mutatePrivateLeagueMember,
} from "@/server/private-league-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";
import { flagPatternPngDataUrl, sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_ACTIVITY_SECRET =
  "test-only-private-activity-secret-with-more-than-32-characters";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";
process.env.VEXLE_CHALLENGE_SECRET =
  "test-only-draw-challenge-secret-with-more-than-32-characters";
process.env.VEXLE_LEAGUE_SECRET =
  "test-only-private-league-secret-with-more-than-32-characters";

const ORIGIN = "https://local.vexle.test";
const OWNER = "a1111111-1111-4111-8111-111111111111";
const MEMBER = "a2222222-2222-4222-8222-222222222222";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function connected(sessionId: string, displayName: string, now: Date) {
  const database = getDatabase();
  await database.ensureSession(sessionId, now.getTime());
  await createRecoveryProfile(sessionId, now);
  await database.updateRankingProfile(sessionId, {
    display_name: displayName,
    display_name_key: displayName.toLowerCase(),
    ranking_visible: true,
  });
}

async function practiceResult(sessionId: string, now: Date) {
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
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
    drawing_png_base64: Buffer.from("activity-source").toString("base64"),
    created_at: now.getTime(),
  });
}

test("Friend and Challenge facts project to intended private inboxes and preserve entitlements", async () => {
  const now = new Date("2026-07-19T12:00:00.000Z");
  await connected(OWNER, "Activity Owner", now);
  await connected(MEMBER, "Activity Member", now);
  assert.equal((await getPrivateActivityInbox(null, now)).accountRequired, true);

  const database = getDatabase();
  const invite = await createOrRotateFriendInvite(
    OWNER,
    "a3333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
    now,
  );
  await acceptFriendInvite(
    tokenFrom(invite.invite!.url),
    MEMBER,
    "a4444444-4444-4444-8444-444444444444",
    new Date(now.getTime() + 100),
  );
  let ownerInbox = await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 200));
  assert.equal(ownerInbox.unreadCount, 1);
  assert.equal(ownerInbox.events[0]?.kind, "friend-accepted");
  assert.match(ownerInbox.events[0]?.body ?? "", /Activity Member/);
  assert.equal((await getPrivateActivityInbox(MEMBER, new Date(now.getTime() + 200))).events.length, 0);

  const source = await practiceResult(OWNER, new Date(now.getTime() + 300));
  const challenge = await createDrawChallenge(
    OWNER,
    source.id,
    "a5555555-5555-4555-8555-555555555555",
    ORIGIN,
    new Date(now.getTime() + 400),
  );
  const challengeToken = tokenFrom(challenge.challenge.url);
  const accepted = await acceptDrawChallenge(
    MEMBER,
    challengeToken,
    new Date(now.getTime() + 500),
  );
  ownerInbox = await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 600));
  assert.deepEqual(ownerInbox.events.map((event) => event.kind), [
    "challenge-accepted",
    "friend-accepted",
  ]);
  assert.equal(ownerInbox.events[0]?.actionUrl, `/challenge/${challengeToken}`);

  const puzzle = accepted.challenge.state === "accepted" ? accepted.challenge.puzzle : null;
  assert.ok(puzzle);
  const flag = findFlag("fr")!;
  const provenance = currentFlagModelProvenance(flag);
  await submitDrawChallengeEntry(MEMBER, challengeToken, {
    kind: "draw_challenge",
    submissionRequestId: "a6666666-6666-4666-8666-666666666666",
    puzzleId: puzzle.puzzle.id,
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    drawingTimeline: sampleDrawingTimeline(),
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
  }, new Date(now.getTime() + 2_000));
  ownerInbox = await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 2_100));
  const memberInbox = await getPrivateActivityInbox(MEMBER, new Date(now.getTime() + 2_100));
  assert.equal(ownerInbox.events[0]?.kind, "challenge-completed");
  assert.equal(memberInbox.events[0]?.kind, "challenge-completed");
  assert.equal(ownerInbox.events.some((event) => /score|84/.test(event.body)), false);

  const beforeReadGrowth = await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
  ]);
  const target = ownerInbox.events[0]!;
  const marked = await markPrivateActivityRead(OWNER, {
    action: "mark-one",
    eventKey: target.eventKey,
    requestId: "a7777777-7777-4777-8777-777777777777",
  }, new Date(now.getTime() + 2_200));
  assert.equal(marked.markedRead, 1);
  assert.equal(marked.unreadCount, ownerInbox.unreadCount - 1);
  const repeated = await markPrivateActivityRead(OWNER, {
    action: "mark-one",
    eventKey: target.eventKey,
    requestId: "a7777777-7777-4777-8777-777777777777",
  }, new Date(now.getTime() + 2_300));
  assert.equal(repeated.deduplicated, true);
  await assert.rejects(
    () => markPrivateActivityRead(OWNER, {
      action: "mark-all",
      requestId: "a7777777-7777-4777-8777-777777777777",
    }, new Date(now.getTime() + 2_400)),
    (error) => error instanceof PrivateActivityServiceError &&
      error.code === "PRIVATE_ACTIVITY_REQUEST_CONFLICT",
  );
  const allRead = await markPrivateActivityRead(OWNER, {
    action: "mark-all",
    requestId: "a8888888-8888-4888-8888-888888888888",
  }, new Date(now.getTime() + 2_500));
  assert.equal(allRead.unreadCount, 0);
  assert.deepEqual(await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
  ]), beforeReadGrowth);
  const exported = await exportRecoveryAccount(OWNER, new Date(now.getTime() + 2_600));
  const exportedActivity = exported.data.privateActivity as Array<Record<string, unknown>>;
  assert.equal(exportedActivity.length, 3);
  assert.deepEqual(Object.keys(exportedActivity[0]!).sort(), [
    "category",
    "kind",
    "occurredAt",
    "readAt",
    "title",
  ]);
  assert.doesNotMatch(JSON.stringify(exportedActivity), /eventKey|actionUrl|session|token|sourceId/i);
  assert.equal(
    (await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 31 * 86_400_000))).events.length,
    0,
  );
  await deleteRecoveryAccount(OWNER);
  assert.equal((await getPrivateActivityInbox(OWNER, now)).accountRequired, true);
});

test("activity read receipts merge into the destination account without owner-bound fingerprints", async () => {
  const now = new Date("2026-07-19T13:00:00.000Z");
  const source = "ab111111-1111-4111-8111-111111111111";
  const target = "ab222222-2222-4222-8222-222222222222";
  const database = getDatabase();
  await database.ensureSession(source, now.getTime());
  await database.ensureSession(target, now.getTime());
  const recovery = await createRecoveryProfile(target, now);
  const fingerprint = `sha256:${"a".repeat(64)}`;
  await database.markPrivateActivityRead({
    sessionId: source,
    requestId: "ab333333-3333-4333-8333-333333333333",
    requestDigest: `sha256:${"b".repeat(64)}`,
    eventFingerprints: [fingerprint],
    now: now.getTime(),
  });
  const preview = await previewAccountMerge(source, recovery.recoveryCode, now);
  await confirmAccountMerge(source, preview.mergeToken, new Date(now.getTime() + 100));
  assert.deepEqual(await database.listPrivateActivityReads(target), [{
    event_fingerprint: fingerprint,
    read_at: now.getTime(),
  }]);
  assert.deepEqual(await database.listPrivateActivityReads(source), [{
    event_fingerprint: fingerprint,
    read_at: now.getTime(),
  }]);
});

test("Private League requests and decisions project only to the Owner and affected member", async () => {
  const now = new Date("2026-07-19T14:00:00.000Z");
  await connected(OWNER, "League Activity Owner", now);
  await connected(MEMBER, "League Activity Member", now);
  const created = await createPrivateLeague(OWNER, {
    name: "Activity Flag Club",
    joinPolicy: "approval",
    requestId: "a9111111-1111-4111-8111-111111111111",
  }, ORIGIN, now);
  await joinPrivateLeague(
    MEMBER,
    tokenFrom(created.invite.url),
    "a9222222-2222-4222-8222-222222222222",
    new Date(now.getTime() + 100),
  );
  let ownerInbox = await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 200));
  assert.equal(ownerInbox.events[0]?.kind, "league-join-requested");
  assert.match(ownerInbox.events[0]?.body ?? "", /League Activity Member/);
  assert.equal((await getPrivateActivityInbox(MEMBER, new Date(now.getTime() + 200))).events.length, 0);

  const detail = await getPrivateLeagueDetail(OWNER, created.league.id, "today", ORIGIN, now);
  const member = detail.members.find((row) => row.displayName === "League Activity Member")!;
  await mutatePrivateLeagueMember(OWNER, created.league.id, member.id, {
    action: "approve",
    requestId: "a9333333-3333-4333-8333-333333333333",
  }, new Date(now.getTime() + 300));
  ownerInbox = await getPrivateActivityInbox(OWNER, new Date(now.getTime() + 400));
  const memberInbox = await getPrivateActivityInbox(MEMBER, new Date(now.getTime() + 400));
  assert.equal(ownerInbox.events[0]?.kind, "league-member-joined");
  assert.equal(memberInbox.events[0]?.kind, "league-request-approved");
  assert.equal(memberInbox.events[0]?.actionUrl, "/account/#leagues");
  assert.equal(JSON.stringify(memberInbox).includes(created.league.id), false);
  assert.equal(JSON.stringify(memberInbox).includes(created.invite.code), false);
});
