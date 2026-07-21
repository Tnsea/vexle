import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { dailyFlagEntry } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import {
  buildPrivateLeagueRanking,
  normalizePrivateLeagueName,
  PrivateLeagueNameError,
} from "@/lib/private-leagues";
import {
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
} from "@/server/account-service";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  createPrivateLeague,
  getPrivateLeagueCenter,
  getPrivateLeagueDetail,
  getPrivateLeaguePublicProfile,
  getPublicPrivateLeagueInvite,
  joinPrivateLeague,
  mutatePrivateLeague,
  mutatePrivateLeagueMember,
  PrivateLeagueServiceError,
  rotatePrivateLeagueInvite,
} from "@/server/private-league-service";
import { mutatePublicProfile } from "@/server/public-profile-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_LEAGUE_SECRET =
  "test-only-private-league-secret-with-more-than-32-characters";
process.env.VEXLE_PUBLIC_PROFILE_SECRET =
  "test-only-public-profile-secret-with-more-than-32-characters";

const ORIGIN = "https://local.vexle.test";
const OWNER = "61111111-1111-4111-8111-111111111111";
const MEMBER = "62222222-2222-4222-8222-222222222222";
const THIRD = "63333333-3333-4333-8333-333333333333";

afterEach(() => resetDatabaseForTests());

function tokenFrom(url: string) {
  return new URL(url).pathname.split("/").filter(Boolean).at(-1)!;
}

async function connectedProfile(sessionId: string, displayName: string, now: Date) {
  const database = getDatabase();
  await database.ensureSession(sessionId, now.getTime());
  await createRecoveryProfile(sessionId, now);
  await database.updateRankingProfile(sessionId, {
    display_name: displayName,
    display_name_key: displayName.toLocaleLowerCase("en-US"),
    ranking_visible: true,
  });
}

async function insertDaily(sessionId: string, dateKey: string, score: number, createdAt: number) {
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag);
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: `daily:${dateKey}:${flag.code}`,
    date_key: dateKey,
    mode: "daily",
    flag_code: flag.code,
    score,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: "cG5n",
    created_at: createdAt,
  });
}

test("League names and Today/7 Days ranking remain normalized, stable, and incomplete-aware", () => {
  assert.equal(normalizePrivateLeagueName("  Weekend   Flag Club  "), "Weekend Flag Club");
  for (const invalid of ["vx", "https://spam.example", "Vexle Official", "bad@address.com"]) {
    assert.throws(
      () => normalizePrivateLeagueName(invalid),
      (error) => error instanceof PrivateLeagueNameError,
    );
  }
  const now = new Date("2026-07-18T12:00:00.000Z");
  const members = [
    { memberId: "a", sessionId: "sa", displayName: "Alpha", role: "owner" as const, status: "active" as const, exitedAt: null, isViewer: true },
    { memberId: "b", sessionId: "sb", displayName: "Beta", role: "member" as const, status: "active" as const, exitedAt: null, isViewer: false },
    { memberId: "c", sessionId: "sc", displayName: "Former", role: "member" as const, status: "removed" as const, exitedAt: now.getTime(), isViewer: false },
  ];
  const ranking = buildPrivateLeagueRanking({
    members,
    rows: [
      { memberId: "a", dateKey: "2026-07-18", score: 91, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-18T10:00:00Z"), source: "live" },
      { memberId: "a", dateKey: "2026-07-17", score: 80, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-17T10:00:00Z"), source: "live" },
      { memberId: "b", dateKey: "2026-07-18", score: 100, algorithmVersion: "old", createdAt: Date.parse("2026-07-18T09:00:00Z"), source: "live" },
      { memberId: "c", dateKey: "2026-07-18", score: 85, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-18T11:00:00Z"), source: "snapshot" },
    ],
    period: "today",
    algorithmVersion: SCORE_ALGORITHM_VERSION,
    leagueClosed: false,
    now,
  });
  assert.deepEqual(ranking.entries.map((entry) => [entry.displayName, entry.rank, entry.points]), [
    ["Alpha", 1, 91],
    ["Former", 2, 85],
    ["Beta", null, 0],
  ]);
  assert.equal(ranking.entries[1]?.former, true);
  assert.equal(ranking.entries[2]?.completedToday, false);

  const week = buildPrivateLeagueRanking({
    members,
    rows: [
      { memberId: "a", dateKey: "2026-07-18", score: 91, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-18T10:00:00Z"), source: "live" },
      { memberId: "a", dateKey: "2026-07-17", score: 80, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-17T10:00:00Z"), source: "live" },
      { memberId: "c", dateKey: "2026-07-16", score: 85, algorithmVersion: SCORE_ALGORITHM_VERSION, createdAt: Date.parse("2026-07-16T11:00:00Z"), source: "snapshot" },
    ],
    period: "7-days",
    algorithmVersion: SCORE_ALGORITHM_VERSION,
    leagueClosed: false,
    now,
  });
  assert.equal(week.entries[0]?.points, 171);
  assert.equal(week.entries[0]?.completedDays, 2);
  assert.equal(week.entries[0]?.averageScore, 86);
});

test("Private League lifecycle covers approval, ranking, minimal profiles, snapshots, rotation, export and deletion", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const database = getDatabase();
  await connectedProfile(OWNER, "League Owner", now);
  await connectedProfile(MEMBER, "League Member", now);
  await connectedProfile(THIRD, "Third Player", now);
  const growthBefore = await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
    database.getGrowthProgress(THIRD),
  ]);

  const created = await createPrivateLeague(OWNER, {
    name: "Weekend Flag Club",
    joinPolicy: "approval",
    requestId: "64444444-4444-4444-8444-444444444444",
  }, ORIGIN, now);
  assert.equal(created.deduplicated, false);
  assert.equal(created.league.memberCount, 1);
  assert.equal(created.league.maxMembers, 25);
  assert.match(created.invite.code, /^[A-Za-z0-9_-]{43}$/);
  const originalToken = tokenFrom(created.invite.url);
  assert.equal((await getPublicPrivateLeagueInvite(originalToken, now)).invite.status, "active");

  const repeatedCreate = await createPrivateLeague(OWNER, {
    name: "Ignored retry name",
    joinPolicy: "open",
    requestId: "64444444-4444-4444-8444-444444444444",
  }, ORIGIN, new Date(now.getTime() + 10));
  assert.equal(repeatedCreate.deduplicated, true);
  assert.equal(repeatedCreate.league.id, created.league.id);
  assert.equal(repeatedCreate.invite.url, created.invite.url);

  const pending = await joinPrivateLeague(
    MEMBER,
    originalToken,
    "65555555-5555-4555-8555-555555555555",
    new Date(now.getTime() + 20),
  );
  assert.equal(pending.outcome, "pending");
  let detail = await getPrivateLeagueDetail(OWNER, created.league.id, "today", ORIGIN, now);
  const pendingMember = detail.members.find((member) => member.displayName === "League Member")!;
  assert.equal(detail.stats.pending, 1);
  assert.equal(detail.ranking.length, 1);

  await mutatePrivateLeagueMember(OWNER, created.league.id, pendingMember.id, {
    action: "approve",
    requestId: "66666666-6666-4666-8666-666666666666",
  }, new Date(now.getTime() + 30));
  await insertDaily(OWNER, "2026-07-18", 93, Date.parse("2026-07-18T09:00:00Z"));
  await insertDaily(MEMBER, "2026-07-18", 82, Date.parse("2026-07-18T10:00:00Z"));
  const memberPublication = await mutatePublicProfile(MEMBER, {
    action: "publish",
    requestId: "66777777-7777-4777-8777-777777777777",
    displayName: "League Member",
    consent: true,
  }, now);
  detail = await getPrivateLeagueDetail(OWNER, created.league.id, "today", ORIGIN, now);
  assert.deepEqual(detail.ranking.map((entry) => [entry.displayName, entry.points]), [
    ["League Owner", 93],
    ["League Member", 82],
  ]);
  assert.equal(detail.stats.completedToday, 2);
  assert.equal(
    detail.members.find((member) => member.displayName === "League Member")?.profileUrl,
    memberPublication.profileUrl,
  );
  assert.equal(detail.members.find((member) => member.isViewer)?.profileUrl, null);

  await database.updateRankingProfile(MEMBER, {
    display_name: "League Member",
    display_name_key: "league member",
    ranking_visible: false,
  });
  const memberDetail = await getPrivateLeagueDetail(MEMBER, created.league.id, "today", ORIGIN, now);
  assert.equal(memberDetail.league.viewer.status, "active");
  const publicProfile = await getPrivateLeaguePublicProfile(
    OWNER,
    created.league.id,
    pendingMember.id,
    now,
  );
  assert.equal(publicProfile.member.displayName, "League Member");
  assert.equal(publicProfile.stats.today, 82);
  assert.deepEqual(Object.keys(publicProfile.worldMap).sort(), [
    "geographyVersion", "playable", "progressPercent", "threshold", "total", "unlocked",
  ]);
  assert.doesNotMatch(JSON.stringify(publicProfile), /session_id|email|oauth|drawing|recovery/i);

  await mutatePrivateLeagueMember(OWNER, created.league.id, pendingMember.id, {
    action: "remove",
    requestId: "67777777-7777-4777-8777-777777777777",
  }, new Date(now.getTime() + 40));
  detail = await getPrivateLeagueDetail(OWNER, created.league.id, "today", ORIGIN, now);
  const former = detail.ranking.find((entry) => entry.displayName === "League Member")!;
  assert.equal(former.former, true);
  assert.equal(former.points, 82);
  assert.equal(
    detail.members.find((member) => member.displayName === "League Member")?.profileUrl,
    null,
  );
  await assert.rejects(
    () => getPrivateLeaguePublicProfile(OWNER, created.league.id, pendingMember.id, now),
    (error) => error instanceof PrivateLeagueServiceError && error.code === "PRIVATE_LEAGUE_PROFILE_NOT_FOUND",
  );

  const rotated = await rotatePrivateLeagueInvite(
    OWNER,
    created.league.id,
    "68888888-8888-4888-8888-888888888888",
    ORIGIN,
    new Date(now.getTime() + 50),
  );
  assert.ok(rotated.invite);
  assert.notEqual(rotated.invite?.url, created.invite.url);
  await assert.rejects(
    () => getPublicPrivateLeagueInvite(originalToken, now),
    (error) => error instanceof PrivateLeagueServiceError && error.code === "PRIVATE_LEAGUE_INVITE_NOT_FOUND",
  );

  await mutatePrivateLeague(OWNER, created.league.id, {
    action: "set-policy",
    joinPolicy: "open",
    requestId: "69999999-9999-4999-8999-999999999999",
  }, new Date(now.getTime() + 60));
  const thirdJoin = await joinPrivateLeague(
    THIRD,
    tokenFrom(rotated.invite!.url),
    "6aaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    new Date(now.getTime() + 70),
  );
  assert.equal(thirdJoin.outcome, "joined");

  const exported = await exportRecoveryAccount(OWNER, now);
  const exportedLeagues = exported.data.privateLeagues as Array<Record<string, unknown>>;
  assert.deepEqual(Object.keys(exportedLeagues[0]!).sort(), [
    "closedAt", "createdAt", "joinPolicy", "memberStatus", "name", "role", "status",
  ]);
  assert.doesNotMatch(JSON.stringify(exportedLeagues), /token|digest|session|memberId|leagueId/i);
  assert.deepEqual(await Promise.all([
    database.getGrowthProgress(OWNER),
    database.getGrowthProgress(MEMBER),
    database.getGrowthProgress(THIRD),
  ]), growthBefore);

  await deleteRecoveryAccount(OWNER);
  const thirdCenter = await getPrivateLeagueCenter(THIRD, now);
  assert.equal(thirdCenter.leagues[0]?.status, "closed");
  assert.equal(thirdCenter.leagues[0]?.viewer.status, "left");
});

test("an open Private League admits exactly 25 active members including the Owner", async () => {
  const now = new Date("2026-07-18T15:00:00.000Z");
  await connectedProfile(OWNER, "Capacity Owner", now);
  const created = await createPrivateLeague(OWNER, {
    name: "Twenty Five Club",
    joinPolicy: "open",
    requestId: crypto.randomUUID(),
  }, ORIGIN, now);
  const token = tokenFrom(created.invite.url);
  for (let index = 1; index <= 24; index += 1) {
    const sessionId = crypto.randomUUID();
    await connectedProfile(sessionId, `Player ${String(index).padStart(2, "0")}`, now);
    const joined = await joinPrivateLeague(
      sessionId,
      token,
      crypto.randomUUID(),
      new Date(now.getTime() + index),
    );
    assert.equal(joined.outcome, "joined");
  }
  const full = await getPublicPrivateLeagueInvite(token, now);
  assert.equal(full.invite.memberCount, 25);
  assert.equal(full.invite.status, "full");

  const overflow = crypto.randomUUID();
  await connectedProfile(overflow, "Overflow Player", now);
  await assert.rejects(
    () => joinPrivateLeague(overflow, token, crypto.randomUUID(), now),
    (error) => error instanceof PrivateLeagueServiceError && error.code === "PRIVATE_LEAGUE_FULL",
  );
  const center = await getPrivateLeagueCenter(OWNER, now);
  assert.equal(center.leagues[0]?.memberCount, 25);
});
