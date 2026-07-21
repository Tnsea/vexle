import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { afterEach } from "node:test";

import {
  confirmAccountMerge,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  previewAccountMerge,
} from "@/server/account-service";
import {
  DatabaseConflictError,
  getDatabase,
  resetDatabaseForTests,
} from "@/server/db";
import {
  acceptFriendInvite,
  createOrRotateFriendInvite,
  FriendInviteServiceError,
  getFriendInviteCenter,
} from "@/server/friend-invite-service";
import {
  createPrivateLeague,
  getPrivateLeagueDetail,
  getPrivateLeaguePublicProfile,
  joinPrivateLeague,
  PrivateLeagueServiceError,
} from "@/server/private-league-service";
import {
  createSocialReport,
  getSocialSafetyState,
  mutateSocialBlock,
  SocialSafetyServiceError,
} from "@/server/social-safety-service";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";
process.env.VEXLE_LEAGUE_SECRET =
  "test-only-private-league-secret-with-more-than-32-characters";
process.env.VEXLE_SOCIAL_SAFETY_SECRET =
  "test-only-social-safety-secret-with-more-than-32-characters";

const ORIGIN = "https://local.vexle.test";
const OWNER = "81111111-1111-4111-8111-111111111111";
const MEMBER = "82222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-07-19T12:00:00.000Z");

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function connectedProfile(sessionId: string, displayName: string) {
  const database = getDatabase();
  await database.ensureSession(sessionId, NOW.getTime());
  await createRecoveryProfile(sessionId, NOW);
  await database.updateRankingProfile(sessionId, {
    display_name: displayName,
    display_name_key: displayName.toLocaleLowerCase("en-US"),
    ranking_visible: true,
  });
}

async function connectFriends() {
  await connectedProfile(OWNER, "Safety Owner");
  await connectedProfile(MEMBER, "Safety Member");
  const invite = await createOrRotateFriendInvite(
    OWNER,
    "83333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
    NOW,
  );
  await acceptFriendInvite(
    tokenFrom(invite.invite!.url),
    MEMBER,
    "84444444-4444-4444-8444-444444444444",
    new Date(NOW.getTime() + 100),
  );
  return invite.invite!.url;
}

test("Friend report/block/unblock is private, idempotent and has zero entitlement side effects", async () => {
  const inviteUrl = await connectFriends();
  const database = getDatabase();
  const growthBefore = await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
  ]);
  const ownerCenter = await getFriendInviteCenter(OWNER, ORIGIN, NOW);
  const subjectKey = ownerCenter.connections[0]?.safetySubjectKey;
  assert.match(subjectKey ?? "", /^[A-Za-z0-9_-]{43}$/);
  assert.doesNotMatch(JSON.stringify(ownerCenter), new RegExp(MEMBER, "i"));

  const report = await createSocialReport(OWNER, {
    subjectKey: subjectKey!,
    source: "friend",
    reason: "spam",
    note: "Repeated unwanted invitations",
    requestId: "85555555-5555-4555-8555-555555555555",
  }, NOW);
  assert.equal(report.received, true);
  assert.equal(report.deduplicated, false);
  const duplicate = await createSocialReport(OWNER, {
    subjectKey: subjectKey!,
    source: "friend",
    reason: "spam",
    note: "Different text is not stored in a second report window",
    requestId: "86666666-6666-4666-8666-666666666666",
  }, new Date(NOW.getTime() + 1_000));
  assert.equal(duplicate.deduplicated, true);
  await assert.rejects(
    () => createSocialReport(OWNER, {
      subjectKey: subjectKey!,
      source: "friend",
      reason: "other",
      note: "See https://example.test",
      requestId: "87777777-7777-4777-8777-777777777777",
    }, NOW),
    (error) => error instanceof SocialSafetyServiceError && error.code === "SOCIAL_REPORT_NOTE_INVALID",
  );

  const blocked = await mutateSocialBlock(OWNER, {
    action: "block",
    subjectKey: subjectKey!,
    requestId: "88888888-8888-4888-8888-888888888888",
  }, NOW);
  assert.equal(blocked.deduplicated, false);
  assert.equal(blocked.blocks.length, 1);
  assert.equal((await getFriendInviteCenter(OWNER, ORIGIN, NOW)).connections.length, 0);
  assert.equal((await getFriendInviteCenter(MEMBER, ORIGIN, NOW)).connections.length, 0);
  await assert.rejects(
    () => acceptFriendInvite(
      tokenFrom(inviteUrl),
      MEMBER,
      "89999999-9999-4999-8999-999999999999",
      new Date(NOW.getTime() + 2_000),
    ),
    (error) => error instanceof FriendInviteServiceError && error.code === "FRIEND_INVITE_UNAVAILABLE",
  );

  const state = await getSocialSafetyState(OWNER, NOW);
  assert.equal(state.accountRequired, false);
  assert.equal(state.blocks[0]?.displayName, "Safety Member");
  const blockedExport = await exportRecoveryAccount(OWNER, NOW);
  assert.deepEqual(blockedExport.data.friendConnections, []);
  assert.deepEqual(blockedExport.data.socialBlocks, [{
    displayName: "Safety Member",
    blockedAt: NOW.toISOString(),
  }]);
  const unblocked = await mutateSocialBlock(OWNER, {
    action: "unblock",
    subjectKey: state.blocks[0]!.subjectKey,
    requestId: "8aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  }, new Date(NOW.getTime() + 3_000));
  assert.equal(unblocked.blocks.length, 0);
  assert.equal((await getFriendInviteCenter(OWNER, ORIGIN, NOW)).connections.length, 1);
  assert.deepEqual(await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
  ]), growthBefore);

  const exported = await exportRecoveryAccount(OWNER, NOW);
  const reports = exported.data.socialReports as Array<Record<string, unknown>>;
  assert.deepEqual(Object.keys(reports[0]!).sort(), [
    "displayName", "reason", "reportedAt", "source", "status",
  ]);
  assert.doesNotMatch(JSON.stringify(reports), /note|subjectKey|session|request/i);
});

test("Social Safety merge, quota, export and deletion follow the canonical account lifecycle", async () => {
  const database = getDatabase();
  const target = "8f111111-1111-4111-8111-111111111111";
  const source = "8f222222-2222-4222-8222-222222222222";
  await database.ensureSession(target, NOW.getTime());
  await database.ensureSession(source, NOW.getTime());
  const recovery = await createRecoveryProfile(target, NOW);
  await database.mutateSocialBlock({
    id: "8f333333-3333-4333-8333-333333333333",
    sessionId: target,
    subjectSessionId: source,
    displayName: "Local browser",
    action: "block",
    requestId: "8f444444-4444-4444-8444-444444444444",
    now: NOW.getTime(),
  });
  await database.createSocialReport({
    id: "8f555555-5555-4555-8555-555555555555",
    sessionId: target,
    subjectSessionId: source,
    displayName: "Local browser",
    source: "friend",
    reason: "other",
    note: null,
    requestId: "8f666666-6666-4666-8666-666666666666",
    now: NOW.getTime(),
  });

  const preview = await previewAccountMerge(source, recovery.recoveryCode, NOW);
  await confirmAccountMerge(source, preview.mergeToken, NOW);
  assert.deepEqual(await database.listSocialBlocks(target), []);
  assert.deepEqual(await database.listSocialReports(target), []);

  const subjects = Array.from({ length: 21 }, (_, index) =>
    `8a000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
  );
  for (const subject of subjects) await database.ensureSession(subject, NOW.getTime());
  for (let index = 0; index < 20; index += 1) {
    await database.createSocialReport({
      id: `8b000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      sessionId: target,
      subjectSessionId: subjects[index]!,
      displayName: `Quota subject ${index + 1}`,
      source: "friend",
      reason: "spam",
      note: null,
      requestId: `8c000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}`,
      now: NOW.getTime() + index,
    });
  }
  await assert.rejects(
    () => database.createSocialReport({
      id: "8d000000-0000-4000-8000-000000000021",
      sessionId: target,
      subjectSessionId: subjects[20]!,
      displayName: "Quota subject 21",
      source: "friend",
      reason: "spam",
      note: null,
      requestId: "8e000000-0000-4000-8000-000000000021",
      now: NOW.getTime() + 20,
    }),
    (error) => error instanceof DatabaseConflictError && error.message === "SOCIAL_REPORT_LIMIT",
  );

  await deleteRecoveryAccount(source);
  assert.deepEqual(await database.listSocialBlocks(target), []);
  assert.deepEqual(await database.listSocialReports(target), []);
});

test("a shared League keeps ranking facts while block hides identity and public profile", async () => {
  await connectedProfile(OWNER, "League Safety Owner");
  await connectedProfile(MEMBER, "League Safety Member");
  const league = await createPrivateLeague(OWNER, {
    name: "Safety League",
    joinPolicy: "open",
    requestId: "8bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
  }, ORIGIN, NOW);
  await joinPrivateLeague(
    MEMBER,
    tokenFrom(league.invite.url),
    "8ccccccc-cccc-4ccc-8ccc-cccccccccccc",
    new Date(NOW.getTime() + 100),
  );
  let detail = await getPrivateLeagueDetail(OWNER, league.league.id, "today", ORIGIN, NOW);
  const member = detail.members.find((row) => row.displayName === "League Safety Member")!;
  assert.match(member.safetySubjectKey ?? "", /^[A-Za-z0-9_-]{43}$/);
  await createSocialReport(OWNER, {
    subjectKey: member.safetySubjectKey!,
    source: "league",
    reason: "impersonation",
    requestId: "8ddddddd-dddd-4ddd-8ddd-dddddddddddd",
  }, NOW);
  await mutateSocialBlock(OWNER, {
    action: "block",
    subjectKey: member.safetySubjectKey!,
    requestId: "8eeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
  }, NOW);

  detail = await getPrivateLeagueDetail(OWNER, league.league.id, "today", ORIGIN, NOW);
  const hiddenMember = detail.members.find((row) => row.id === member.id)!;
  assert.equal(hiddenMember.displayName, "Blocked member");
  assert.equal(hiddenMember.blocked, true);
  assert.equal(hiddenMember.profileAvailable, false);
  assert.equal(hiddenMember.safetySubjectKey, null);
  const hiddenRanking = detail.ranking.find((row) => row.memberId === member.id)!;
  assert.equal(hiddenRanking.displayName, "Blocked member");
  assert.equal(hiddenRanking.blocked, true);
  await assert.rejects(
    () => getPrivateLeaguePublicProfile(OWNER, league.league.id, member.id, NOW),
    (error) => error instanceof PrivateLeagueServiceError && error.code === "PRIVATE_LEAGUE_PROFILE_NOT_FOUND",
  );
});

test("Social Safety migration keeps tables/RPCs service-role-only with RLS and account lifecycle hooks", () => {
  const sql = readFileSync(new URL("../supabase/migrations/202607190006_social_safety.sql", import.meta.url), "utf8");
  for (const table of ["social_blocks", "social_reports", "social_safety_receipts"]) {
    assert.match(sql, new RegExp(`create table public\\.${table}`));
    assert.match(sql, new RegExp(`alter table public\\.${table} enable row level security`));
    assert.match(sql, new RegExp(`revoke all on table public\\.${table}\\s+from public, anon, authenticated, service_role`));
  }
  for (const fn of [
    "list_social_safety_subjects_v1",
    "list_social_blocks_v1",
    "list_social_reports_v1",
    "mutate_social_block_v1",
    "create_social_report_v1",
  ]) {
    assert.match(sql, new RegExp(`function public\\.${fn}`));
  }
  assert.match(sql, /friend_connections_reject_blocked_pair/);
  assert.match(sql, /create or replace function public\.accept_friend_invite_v1[\s\S]*?FRIEND_INVITE_BLOCKED/);
  assert.match(sql, /account_sessions_merge_z_social_safety/);
  assert.match(sql, /v_report\.created_at - v_last_report_created < 86400000/);
  assert.match(sql, /SOCIAL_BLOCK_LIMIT/);
  assert.match(sql, /SOCIAL_REPORT_LIMIT/);
  assert.doesNotMatch(sql, /grant (?:select|execute).*\bto (?:anon|authenticated)\b/i);
});
