import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

import { dailyFlagEntry } from "@/lib/flag-catalog";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { RECALL_RULES_VERSION, recallRank } from "@/lib/recall-mode";
import {
  confirmAccountMerge,
  createRecoveryProfile,
  deleteRecoveryAccount,
  exportRecoveryAccount,
  previewAccountMerge,
} from "@/server/account-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import {
  createPublicProfileReport,
  getPublicProfile,
  getPublicProfileOwnerState,
  getPublicProfileViewerState,
  mutatePublicProfile,
  PublicProfileServiceError,
} from "@/server/public-profile-service";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PUBLIC_PROFILE_SECRET =
  "test-only-public-profile-secret-with-more-than-32-characters";
process.env.VEXLE_SOCIAL_SAFETY_SECRET =
  "test-only-social-safety-secret-with-more-than-32-characters";

const OWNER = "a1111111-1111-4111-8111-111111111111";
const VIEWER = "a2222222-2222-4222-8222-222222222222";
const NOW = new Date("2026-07-19T08:00:00.000Z");

afterEach(() => resetDatabaseForTests());

async function connected(sessionId: string) {
  await ensureSession(sessionId);
  return createRecoveryProfile(sessionId, NOW);
}

async function publish(
  sessionId: string,
  requestId: string,
  displayName: string,
) {
  return mutatePublicProfile(sessionId, {
    action: "publish",
    requestId,
    displayName,
    consent: true,
  }, NOW);
}

async function entitlementState(sessionId: string) {
  const database = getDatabase();
  const [growth, grants, packProgress, archive, ranking] = await Promise.all([
    database.getGrowthProgress(sessionId),
    database.listAccessGrants(sessionId),
    database.listPackProgress(sessionId),
    database.listArchiveUnlocks(sessionId),
    database.getRankingProfile(sessionId),
  ]);
  return { growth, grants, packProgress, archive, ranking };
}

test("Public Profile publication is explicit, independent and idempotent", async () => {
  await ensureSession(OWNER);
  const disconnected = await getPublicProfileOwnerState(OWNER, NOW);
  assert.equal(disconnected.accountRequired, true);
  assert.equal(disconnected.enabled, false);

  await assert.rejects(
    () => mutatePublicProfile(OWNER, {
      action: "publish",
      requestId: "a3111111-1111-4111-8111-111111111111",
      displayName: "Profile Owner",
      consent: true,
    }, NOW),
    (error) => error instanceof PublicProfileServiceError &&
      error.code === "PUBLIC_PROFILE_ACCOUNT_REQUIRED",
  );

  await connected(OWNER);
  const before = await entitlementState(OWNER);
  await assert.rejects(
    () => mutatePublicProfile(OWNER, {
      action: "publish",
      requestId: "a3222222-2222-4222-8222-222222222222",
      displayName: "Profile Owner",
    }, NOW),
    (error) => error instanceof PublicProfileServiceError &&
      error.code === "PUBLIC_PROFILE_CONSENT_REQUIRED",
  );

  const requestId = "a3333333-3333-4333-8333-333333333333";
  const first = await publish(OWNER, requestId, "  Profile   Owner  ");
  assert.equal(first.displayName, "Profile Owner");
  assert.equal(first.enabled, true);
  assert.match(first.profileKey ?? "", /^[A-Za-z0-9_-]{22}$/);
  assert.match(first.profileUrl ?? "", /\/profile\/[A-Za-z0-9_-]{22}\/$/);
  assert.equal(first.deduplicated, false);

  const repeated = await publish(OWNER, requestId, "  Profile   Owner  ");
  assert.equal(repeated.profileKey, first.profileKey);
  assert.equal(repeated.revision, first.revision);
  assert.equal(repeated.deduplicated, true);
  await assert.rejects(
    () => publish(OWNER, requestId, "Changed Payload"),
    (error) => error instanceof PublicProfileServiceError &&
      error.code === "PUBLIC_PROFILE_REQUEST_CONFLICT",
  );

  const ranking = await getDatabase().getRankingProfile(OWNER);
  assert.equal(ranking.display_name, "Profile Owner");
  assert.equal(ranking.ranking_visible, false);
  assert.equal(ranking.recall_ranking_visible, false);
  const after = await entitlementState(OWNER);
  assert.deepEqual(
    { growth: after.growth, grants: after.grants, packProgress: after.packProgress, archive: after.archive },
    { growth: before.growth, grants: before.grants, packProgress: before.packProgress, archive: before.archive },
  );
  assert.deepEqual(after.ranking, {
    display_name: "Profile Owner",
    ranking_visible: false,
    recall_ranking_visible: false,
  });
});

test("public projection is aggregate-only and rotate, unpublish and republish close the right keys", async () => {
  await connected(OWNER);
  const published = await publish(
    OWNER,
    "a4111111-1111-4111-8111-111111111111",
    "Aggregate Player",
  );
  const firstKey = published.profileKey!;
  const projection = await getPublicProfile(firstKey, NOW);
  assert.deepEqual(Object.keys(projection).sort(), [
    "collection",
    "displayName",
    "draw",
    "equippedSticker",
    "generatedAt",
    "map",
    "recall",
    "rulesVersion",
    "trophies",
  ]);
  assert.equal(projection.displayName, "Aggregate Player");
  assert.equal(projection.draw.scoreScale, 100);
  assert.equal(projection.recall.scoreScale, 450);
  assert.equal(projection.map.editorialEntities, 247);
  assert.doesNotMatch(
    JSON.stringify(projection),
    /session|owner|email|drawing|gallery|friend|league|party|reward|probability|guarantee|report/i,
  );

  const renamed = await mutatePublicProfile(OWNER, {
    action: "update_name",
    requestId: "a4222222-2222-4222-8222-222222222222",
    displayName: "Renamed Player",
  }, new Date(NOW.getTime() + 1));
  assert.equal(renamed.profileKey, firstKey);
  assert.equal((await getPublicProfile(firstKey, NOW)).displayName, "Renamed Player");

  const unpublished = await mutatePublicProfile(OWNER, {
    action: "unpublish",
    requestId: "a4333333-3333-4333-8333-333333333333",
  }, new Date(NOW.getTime() + 2));
  assert.equal(unpublished.enabled, false);
  await assert.rejects(
    () => getPublicProfile(firstKey, NOW),
    (error) => error instanceof PublicProfileServiceError && error.code === "PUBLIC_PROFILE_NOT_FOUND",
  );

  const republished = await publish(
    OWNER,
    "a4444444-4444-4444-8444-444444444444",
    "Renamed Player",
  );
  assert.equal(republished.profileKey, firstKey);
  const rotated = await mutatePublicProfile(OWNER, {
    action: "rotate",
    requestId: "a4555555-5555-4555-8555-555555555555",
  }, new Date(NOW.getTime() + 3));
  assert.notEqual(rotated.profileKey, firstKey);
  await assert.rejects(() => getPublicProfile(firstKey, NOW), PublicProfileServiceError);
  assert.equal((await getPublicProfile(rotated.profileKey!, NOW)).displayName, "Renamed Player");
});

test("public aggregates strictly exclude unverifiable Draw and Recall storage", async () => {
  await connected(OWNER);
  const published = await publish(
    OWNER,
    "a4666666-6666-4666-8666-666666666666",
    "Verified Player",
  );
  const database = getDatabase();
  const dateKey = "2026-07-19";
  const dailyFlag = dailyFlagEntry(dateKey);
  const dailyProvenance = currentFlagModelProvenance(dailyFlag.code);
  const franceProvenance = currentFlagModelProvenance("fr");
  await database.insertResult({
    session_id: OWNER,
    puzzle_id: `daily:${dateKey}:${dailyFlag.code}`,
    date_key: dateKey,
    mode: "daily",
    flag_code: dailyFlag.code,
    score: 71,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: dailyProvenance.flagModelVersion,
    canonical_asset_hash: dailyProvenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_png_base64: Buffer.from("valid-daily").toString("base64"),
    created_at: Date.parse("2026-07-19T09:00:00.000Z"),
  });
  const corruptDate = "2026-07-18";
  await database.insertResult({
    session_id: OWNER,
    puzzle_id: `daily:${corruptDate}:${dailyFlagEntry(corruptDate).code}`,
    date_key: corruptDate,
    mode: "daily",
    flag_code: dailyFlagEntry(corruptDate).code,
    score: 100,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: null,
    canonical_asset_hash: null,
    score_breakdown: null,
    drawing_png_base64: Buffer.from("unverifiable-daily").toString("base64"),
    created_at: Date.parse("2026-07-18T09:00:00.000Z"),
  });
  await database.insertResult({
    session_id: OWNER,
    puzzle_id: "practice:fr:verified",
    date_key: null,
    mode: "practice",
    flag_code: "fr",
    score: 90,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: franceProvenance.flagModelVersion,
    canonical_asset_hash: franceProvenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_png_base64: Buffer.from("valid-map").toString("base64"),
    created_at: Date.parse("2026-07-19T10:00:00.000Z"),
  });
  await database.insertResult({
    session_id: OWNER,
    puzzle_id: "practice:de:unverifiable",
    date_key: null,
    mode: "practice",
    flag_code: "de",
    score: 99,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: null,
    canonical_asset_hash: null,
    score_breakdown: null,
    drawing_png_base64: Buffer.from("unverifiable-map").toString("base64"),
    created_at: Date.parse("2026-07-19T11:00:00.000Z"),
  });
  await database.insertRecallRun({
    id: "a4777777-7777-4777-8777-777777777777",
    session_id: OWNER,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_content_version: null,
    rules_version: RECALL_RULES_VERSION,
    status: "completed",
    current_round: 3,
    total_points: 450,
    rank: recallRank(450),
    streak: 0,
    growth_steps_awarded: 0,
    growth_reason: null,
    growth_processed_at: null,
    created_at: Date.parse("2026-07-19T08:00:00.000Z"),
    updated_at: Date.parse("2026-07-19T08:05:00.000Z"),
    completed_at: Date.parse("2026-07-19T08:05:00.000Z"),
  }, []);

  const projection = await getPublicProfile(published.profileKey!, NOW);
  assert.equal(projection.draw.completedDaily, 1);
  assert.equal(projection.draw.bestScore, 71);
  assert.equal(projection.map.lit, 1);
  assert.equal(projection.recall.completedRuns, 0);
  assert.equal(projection.recall.bestPoints, null);
});

test("viewer safety is private, owner-safe and uses the existing report pipeline without rewards", async () => {
  await connected(OWNER);
  await connected(VIEWER);
  const published = await publish(
    OWNER,
    "a5111111-1111-4111-8111-111111111111",
    "Reportable Player",
  );
  const profileKey = published.profileKey!;

  const anonymous = await getPublicProfileViewerState(null, profileKey, NOW);
  assert.equal(anonymous.accountRequired, true);
  assert.equal(anonymous.safetySubjectKey, null);
  const owner = await getPublicProfileViewerState(OWNER, profileKey, NOW);
  assert.equal(owner.isOwner, true);
  assert.equal(owner.reportAvailable, false);
  const viewer = await getPublicProfileViewerState(VIEWER, profileKey, NOW);
  assert.equal(viewer.reportAvailable, true);
  assert.match(viewer.safetySubjectKey ?? "", /^[A-Za-z0-9_-]{43}$/);

  const before = await entitlementState(VIEWER);
  const report = await createPublicProfileReport(VIEWER, profileKey, {
    safetySubjectKey: viewer.safetySubjectKey!,
    reason: "spam",
    note: "Profile appears to be promotional spam.",
    requestId: "a5222222-2222-4222-8222-222222222222",
  }, NOW);
  assert.equal(report.received, true);
  assert.equal(report.deduplicated, false);
  assert.deepEqual(await entitlementState(VIEWER), before);
  await assert.rejects(
    () => createPublicProfileReport(OWNER, profileKey, {
      safetySubjectKey: viewer.safetySubjectKey!,
      reason: "other",
      requestId: "a5333333-3333-4333-8333-333333333333",
    }, NOW),
    (error) => error instanceof PublicProfileServiceError && error.code === "PUBLIC_PROFILE_NOT_FOUND",
  );
});

test("publication follows account export, anonymous-data merge and full deletion", async () => {
  const source = "a6111111-1111-4111-8111-111111111111";
  const target = "a6222222-2222-4222-8222-222222222222";
  await ensureSession(source);
  const targetRecovery = await connected(target);
  const targetPublication = await publish(
    target,
    "a6333333-3333-4333-8333-333333333333",
    "Portable Player",
  );

  const preview = await previewAccountMerge(source, targetRecovery.recoveryCode, NOW);
  await confirmAccountMerge(source, preview.mergeToken, NOW);
  const moved = await getDatabase().getPublicProfileByOwner(target);
  assert.equal(moved?.profile.public_key, targetPublication.profileKey);
  assert.equal((await getPublicProfile(targetPublication.profileKey!, NOW)).displayName, "Portable Player");

  const exported = await exportRecoveryAccount(source, NOW);
  const publication = exported.data.profilePublication as Record<string, unknown>;
  assert.equal(publication.publicKey, targetPublication.profileKey);
  assert.match(String(publication.publicUrl), /\/profile\/[A-Za-z0-9_-]{22}\/$/);
  assert.equal(publication.enabled, true);
  assert.equal(typeof publication.revision, "number");
  assert.doesNotMatch(JSON.stringify(publication), /viewer|report|subject|session/i);

  await deleteRecoveryAccount(source);
  await assert.rejects(
    () => getPublicProfile(targetPublication.profileKey!, NOW),
    (error) => error instanceof PublicProfileServiceError && error.code === "PUBLIC_PROFILE_NOT_FOUND",
  );
  assert.equal(await getDatabase().getPublicProfileByOwner(target), undefined);
});

test("removing the shared Display Name automatically unpublishes the Profile", async () => {
  const owner = "a7111111-1111-4111-8111-111111111111";
  await connected(owner);
  const publication = await publish(
    owner,
    "a7333333-3333-4333-8333-333333333333",
    "Temporary Name",
  );
  await getDatabase().updateRankingProfile(owner, {
    display_name: null,
    display_name_key: null,
    ranking_visible: false,
  });
  await assert.rejects(
    () => getPublicProfile(publication.profileKey!, NOW),
    (error) => error instanceof PublicProfileServiceError && error.code === "PUBLIC_PROFILE_NOT_FOUND",
  );
  const state = await getPublicProfileOwnerState(owner, NOW);
  assert.equal(state.enabled, false);
  assert.equal(state.displayName, null);
});
