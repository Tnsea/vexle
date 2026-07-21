import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { dailyFlagEntry } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { createRecoveryProfile } from "@/server/account-service";
import { getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  acceptFriendInvite,
  createOrRotateFriendInvite,
  getFriendInviteCenter,
} from "@/server/friend-invite-service";
import { mutatePublicProfile } from "@/server/public-profile-service";
import { getDailyRanking } from "@/server/ranking-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PUBLIC_PROFILE_SECRET =
  "test-only-public-profile-secret-with-more-than-32-characters";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";
process.env.VEXLE_SOCIAL_SAFETY_SECRET =
  "test-only-social-safety-secret-with-more-than-32-characters";

const VIEWER = "c1111111-1111-4111-8111-111111111111";
const PEER = "c2222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-07-19T12:00:00.000Z");
const ORIGIN = "https://vexle.test";

afterEach(() => resetDatabaseForTests());

async function connectedRankingProfile(sessionId: string, name: string) {
  const database = getDatabase();
  await database.ensureSession(sessionId, NOW.getTime());
  await createRecoveryProfile(sessionId, NOW);
  await database.updateRankingProfile(sessionId, {
    display_name: name,
    display_name_key: name.toLocaleLowerCase("en-US"),
    ranking_visible: true,
  });
}

async function insertDaily(sessionId: string, score: number, createdAt: number) {
  const dateKey = NOW.toISOString().slice(0, 10);
  const flag = dailyFlagEntry(dateKey);
  const provenance = currentFlagModelProvenance(flag.code);
  await getDatabase().insertResult({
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
    drawing_png_base64: Buffer.from(`drawing:${sessionId}`).toString("base64"),
    created_at: createdAt,
  });
}

test("published Profile links flow into unlocked Daily ranking and unblocked Friend projections only", async () => {
  await connectedRankingProfile(VIEWER, "Ranking Viewer");
  await connectedRankingProfile(PEER, "Ranking Peer");
  await insertDaily(PEER, 94, Date.parse("2026-07-19T09:00:00.000Z"));
  await insertDaily(VIEWER, 82, Date.parse("2026-07-19T10:00:00.000Z"));
  const publication = await mutatePublicProfile(PEER, {
    action: "publish",
    requestId: "c3111111-1111-4111-8111-111111111111",
    displayName: "Ranking Peer",
    consent: true,
  }, NOW);

  let ranking = await getDailyRanking(VIEWER, NOW);
  assert.equal(ranking.locked, false);
  assert.equal(
    ranking.entries.find((entry) => entry.displayName === "Ranking Peer")?.profileUrl,
    publication.profileUrl,
  );
  assert.doesNotMatch(JSON.stringify(ranking), new RegExp(PEER, "i"));

  const invite = await createOrRotateFriendInvite(
    VIEWER,
    "c3222222-2222-4222-8222-222222222222",
    "create",
    ORIGIN,
    NOW,
  );
  const token = new URL(invite.invite!.url).pathname.split("/").filter(Boolean).at(-1)!;
  await acceptFriendInvite(
    token,
    PEER,
    "c3333333-3333-4333-8333-333333333333",
    NOW,
  );
  let friend = await getFriendInviteCenter(VIEWER, ORIGIN, NOW);
  assert.equal(friend.connections[0]?.profileUrl, publication.profileUrl);

  await mutatePublicProfile(PEER, {
    action: "unpublish",
    requestId: "c3444444-4444-4444-8444-444444444444",
  }, NOW);
  ranking = await getDailyRanking(VIEWER, NOW);
  assert.equal(
    ranking.entries.find((entry) => entry.displayName === "Ranking Peer")?.profileUrl,
    null,
  );
  friend = await getFriendInviteCenter(VIEWER, ORIGIN, NOW);
  assert.equal(friend.connections[0]?.profileUrl, null);
});
