import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test, { after } from "node:test";

import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import { gradeForScore } from "@/lib/grades";
import { currentFlagModelProvenance } from "@/lib/flag-model";
import { fallbackShareText, resultCardFilename } from "@/lib/share-card";
import {
  GameServiceError,
  deleteSessionData,
  getDailyPuzzle,
  getPracticeHint,
  getPracticePuzzle,
  getStats,
  skipPracticePuzzle,
  submitResult,
} from "@/server/game-service";
import { InvalidDrawingError, SCORE_ALGORITHM_VERSION, scoreDrawing } from "@/server/scoring";
import {
  createResultShare,
  getPublicResultShare,
  ShareServiceError,
} from "@/server/share-service";
import {
  getDailyRanking,
  RankingServiceError,
  updateDailyRankingProfile,
} from "@/server/ranking-service";
import { irelandPngDataUrl, sampleDrawingTimeline, solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

const galleryVisibilityMigration = readFileSync(
  new URL("../supabase/migrations/202607180007_gallery_visibility_export.sql", import.meta.url),
  "utf8",
);

function sqlSection(source: string, start: string, end: string): string {
  const startIndex = source.indexOf(start);
  const endIndex = source.indexOf(end, startIndex + start.length);
  assert.ok(startIndex >= 0, `Missing SQL section: ${start}`);
  assert.ok(endIndex > startIndex, `Missing SQL section boundary: ${end}`);
  return source.slice(startIndex, endIndex);
}

after(() => {
  resetDatabaseForTests();
});

test("server scoring accepts an exact Ireland canvas and rejects malformed drawings", () => {
  const exact = scoreDrawing("ie", irelandPngDataUrl());
  assert.equal(exact.score, 100);
  assert.equal(exact.breakdown.version, "score-breakdown-v3");
  assert.equal(scoreDrawing("ie", solidPngDataUrl()).score, 38);
  assert.throws(() => scoreDrawing("ie", "data:image/png;base64,not-a-png"), InvalidDrawingError);
  assert.throws(
    () => scoreDrawing("ie", solidPngDataUrl(899, 540)),
    (error) => error instanceof InvalidDrawingError && /900 by 540/.test(error.message),
  );
});

test("grade bands and spoiler-safe share copy follow the versioned result rules", () => {
  assert.equal(gradeForScore(100), "S+");
  assert.equal(gradeForScore(95), "S");
  assert.equal(gradeForScore(90), "A+");
  assert.equal(gradeForScore(85), "A");
  assert.equal(gradeForScore(70), "B");
  assert.equal(gradeForScore(55), "C");
  assert.equal(gradeForScore(40), "D");
  assert.equal(gradeForScore(39), "F");

  const dailyCopy = fallbackShareText({
    mode: "daily",
    country: "Ireland",
    score: 88,
    grade: "A",
    streak: 4,
  });
  assert.doesNotMatch(dailyCopy, /Ireland/);
  assert.match(dailyCopy, /No spoilers/);

  const practiceCopy = fallbackShareText({
    mode: "practice",
    country: "Bosnia & Herzegovina",
    score: 72,
    grade: "B",
    streak: 0,
  });
  assert.match(practiceCopy, /Bosnia & Herzegovina/);
  assert.equal(
    resultCardFilename({ mode: "practice", country: "Bosnia & Herzegovina" }),
    "vexle-bosnia-herzegovina-result.png",
  );
});

test("daily submissions are server-scored, idempotent, restorable, and included in stats", async () => {
  const sessionId = "unit-test-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  await ensureSession(sessionId);
  const puzzle = await getDailyPuzzle(sessionId, now);
  assert.equal(puzzle.serverNow, now.toISOString());
  assert.equal(puzzle.puzzle.id, "daily:2026-07-16:ie");
  assert.equal(puzzle.completed, false);

  const input = {
    puzzleId: puzzle.puzzle.id,
    mode: "daily" as const,
    drawingDataUrl: solidPngDataUrl(),
    drawingTimeline: sampleDrawingTimeline(),
  };
  const first = await submitResult(sessionId, input, now);
  const duplicate = await submitResult(sessionId, input, now);
  assert.equal(first.result.score, 38);
  assert.equal(first.result.algorithmVersion, "spatial-colour-v4");
  assert.equal(first.result.scoreBreakdown?.version, "score-breakdown-v3");
  assert.equal(first.deduplicated, false);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.result.id, first.result.id);

  const restored = await getDailyPuzzle(sessionId, now);
  assert.equal(restored.completed, true);
  assert.equal(restored.result?.score, 38);
  assert.deepEqual(restored.result?.scoreBreakdown, first.result.scoreBreakdown);
  assert.deepEqual(restored.result?.drawingTimeline, sampleDrawingTimeline());
  assert.match(restored.result?.drawingDataUrl ?? "", /^data:image\/png;base64,/);
  assert.deepEqual(restored.stats, {
    today: 38,
    best: 38,
    streak: 1,
    playedDaily: 1,
    practiceCount: 0,
  });

  const practice = await submitResult(
    sessionId,
    { puzzleId: "practice:fr", mode: "practice", drawingDataUrl: solidPngDataUrl() },
    now,
  );
  assert.equal(practice.stats.practiceCount, 1);
  assert.equal(await deleteSessionData(sessionId), 2);
  await ensureSession(sessionId);
  assert.deepEqual(await getStats(sessionId, now), {
    today: null,
    best: 0,
    streak: 0,
    playedDaily: 0,
    practiceCount: 0,
  });
});

test("expired daily puzzle identifiers are rejected", async () => {
  const sessionId = "expired-test-session";
  await ensureSession(sessionId);
  await assert.rejects(
    () =>
      submitResult(
        sessionId,
        { puzzleId: "daily:2026-07-15:be", mode: "daily", drawingDataUrl: solidPngDataUrl() },
        new Date("2026-07-16T12:00:00.000Z"),
      ),
    (error) => error instanceof GameServiceError && error.code === "PUZZLE_EXPIRED",
  );
});

test("legacy saved results keep their original score when no v2 breakdown exists", async () => {
  const sessionId = "legacy-score-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  await ensureSession(sessionId);
  await getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: "daily:2026-07-16:ie",
    date_key: "2026-07-16",
    mode: "daily",
    flag_code: "ie",
    score: 73,
    algorithm_version: "pixel-distance-v1",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: solidPngDataUrl().split(",")[1] ?? "",
    created_at: now.getTime(),
  });
  const restored = await getDailyPuzzle(sessionId, now);
  assert.equal(restored.result?.score, 73);
  assert.equal(restored.result?.algorithmVersion, "pixel-distance-v1");
  assert.equal(restored.result?.scoreBreakdown, null);
  assert.equal(restored.result?.drawingTimeline, null);
  await deleteSessionData(sessionId);
});

test("daily insights use peer results, preserve personal best, and return server reset time", async () => {
  const lowerSession = "daily-insights-lower-session";
  const higherSession = "daily-insights-higher-session";
  const now = new Date("2026-08-01T12:00:00.000Z");
  await ensureSession(lowerSession);
  await ensureSession(higherSession);
  await getDatabase().insertResult({
    session_id: lowerSession,
    puzzle_id: "daily:2026-07-31:be",
    date_key: "2026-07-31",
    mode: "daily",
    flag_code: "be",
    score: 90,
    algorithm_version: "test-fixture-v1",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: solidPngDataUrl().split(",")[1] ?? "",
    created_at: new Date("2026-07-31T12:00:00.000Z").getTime(),
  });

  const puzzle = await getDailyPuzzle(higherSession, now);
  const higher = await submitResult(
    higherSession,
    { puzzleId: puzzle.puzzle.id, mode: "daily", drawingDataUrl: irelandPngDataUrl() },
    now,
  );
  assert.equal(higher.result.score, 100);
  assert.equal(higher.dailyInsights?.percentile, null);

  const lower = await submitResult(
    lowerSession,
    { puzzleId: puzzle.puzzle.id, mode: "daily", drawingDataUrl: solidPngDataUrl() },
    now,
  );
  assert.equal(lower.result.score, 38);
  assert.equal(lower.dailyInsights?.percentile, 0);
  assert.equal(lower.dailyInsights?.comparisonCount, 1);
  assert.equal(lower.dailyInsights?.isPersonalBest, false);
  assert.equal(lower.dailyInsights?.personalBest, 90);
  assert.equal(lower.dailyInsights?.nextDailyAt, "2026-08-02T00:00:00.000Z");
  assert.equal(lower.dailyInsights?.calculatedAt, now.toISOString());

  const refreshedHigher = await getDailyPuzzle(higherSession, now);
  assert.equal(refreshedHigher.dailyInsights?.percentile, 100);
  assert.equal(refreshedHigher.dailyInsights?.comparisonCount, 1);
  assert.equal(refreshedHigher.dailyInsights?.isPersonalBest, true);

  await deleteSessionData(lowerSession);
  await deleteSessionData(higherSession);
});

test("practice hints are spoiler-safe and skip leaves results and stats unchanged", async () => {
  const sessionId = "practice-skip-test-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  await ensureSession(sessionId);
  const requested = await getPracticePuzzle(sessionId, undefined, "jp");
  assert.equal(requested.puzzle.id, "practice:jp");
  assert.equal(requested.puzzle.country, "Japan");
  const greece = await getPracticePuzzle(sessionId, undefined, "gr");
  assert.equal(greece.puzzle.id, "practice:gr");
  assert.equal(greece.puzzle.country, "Greece");
  assert.equal(greece.puzzle.flagModelVersion, "flag-model-v6");
  const current = await getPracticePuzzle(sessionId);
  assert.notEqual(current.puzzle.flagCode, "gr");
  const hint = getPracticeHint(current.puzzle.id);
  assert.equal(hint.puzzleId, current.puzzle.id);
  assert.ok(hint.hint.colorCount >= 2);
  assert.doesNotMatch(JSON.stringify(hint), /#[0-9a-f]{6}/i);
  assert.doesNotMatch(JSON.stringify(hint), new RegExp(current.puzzle.country, "i"));

  const before = await getStats(sessionId, now);
  const next = await skipPracticePuzzle(sessionId, current.puzzle.id);
  assert.notEqual(next.puzzle.flagCode, current.puzzle.flagCode);
  assert.notEqual(next.puzzle.flagCode, "gr");
  assert.deepEqual(await getStats(sessionId, now), before);

  await assert.rejects(
    () => skipPracticePuzzle(sessionId, "daily:2026-07-16:ie"),
    (error) => error instanceof GameServiceError && error.code === "INVALID_PUZZLE",
  );
});

test("signed result shares verify ownership, expire safely, and hide active daily spoilers", async () => {
  const sessionId = "share-owner-session";
  const otherSessionId = "share-other-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  await ensureSession(sessionId);
  await ensureSession(otherSessionId);
  const puzzle = await getDailyPuzzle(sessionId, now);
  const submitted = await submitResult(
    sessionId,
    { puzzleId: puzzle.puzzle.id, mode: "daily", drawingDataUrl: solidPngDataUrl() },
    now,
  );

  const created = await createResultShare(
    sessionId,
    submitted.result.id,
    "https://vexle.test/api/v1/shares",
    now,
  );
  assert.match(created.share.url, /^https:\/\/vexle\.test\/share\//);
  assert.doesNotMatch(created.share.text, /Ireland/);
  const token = new URL(created.share.url).pathname.split("/").at(-1) ?? "";

  const activePreview = await getPublicResultShare(token, now);
  assert.equal(activePreview.share.spoilerHidden, true);
  assert.equal(activePreview.share.country, null);
  assert.equal(activePreview.share.drawingDataUrl, null);
  assert.equal(activePreview.share.grade, "F");

  const revealedPreview = await getPublicResultShare(token, new Date("2026-07-17T00:00:01.000Z"));
  assert.equal(revealedPreview.share.spoilerHidden, false);
  assert.equal(revealedPreview.share.country, "Ireland");
  assert.match(revealedPreview.share.drawingDataUrl ?? "", /^data:image\/png;base64,/);

  await assert.rejects(
    () =>
      createResultShare(
        otherSessionId,
        submitted.result.id,
        "https://vexle.test/api/v1/shares",
        now,
      ),
    (error) => error instanceof ShareServiceError && error.code === "RESULT_NOT_FOUND",
  );

  await assert.rejects(
    () => getPublicResultShare(`${token}tampered`, now),
    (error) => error instanceof ShareServiceError && error.code === "SHARE_NOT_FOUND",
  );
});

test("Daily ranking profiles are public by default, unique, and never expose session identifiers", async () => {
  resetDatabaseForTests();
  const viewerSession = "ranking-viewer-session";
  const peerSession = "ranking-peer-session";
  const now = new Date("2026-07-16T12:00:00.000Z");
  await ensureSession(viewerSession);
  await ensureSession(peerSession);
  const drawing = solidPngDataUrl().split(",")[1] ?? "";
  const provenance = currentFlagModelProvenance("ie");
  await getDatabase().insertResult({
    session_id: viewerSession,
    puzzle_id: "daily:2026-07-16:ie",
    date_key: "2026-07-16",
    mode: "daily",
    flag_code: "ie",
    score: 72,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: drawing,
    created_at: Date.parse("2026-07-16T10:00:00.000Z"),
  });
  await getDatabase().insertResult({
    session_id: peerSession,
    puzzle_id: "daily:2026-07-16:ie",
    date_key: "2026-07-16",
    mode: "daily",
    flag_code: "ie",
    score: 88,
    algorithm_version: SCORE_ALGORITHM_VERSION,
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: drawing,
    created_at: Date.parse("2026-07-16T09:00:00.000Z"),
  });

  const defaultBoard = await getDailyRanking(viewerSession, now);
  assert.equal(defaultBoard.locked, false);
  assert.deepEqual(defaultBoard.entries.map((entry) => entry.displayName), ["Player 001", "Player 002"]);
  assert.equal(defaultBoard.viewer.privatePosition, 2);
  assert.doesNotMatch(JSON.stringify(defaultBoard), /ranking-(?:viewer|peer)-session/);

  await updateDailyRankingProfile(viewerSession, { displayName: "", visible: true }, now);
  await updateDailyRankingProfile(peerSession, { displayName: "", visible: true }, now);
  await updateDailyRankingProfile(viewerSession, { displayName: "Map Maker", visible: true }, now);
  await updateDailyRankingProfile(peerSession, { displayName: "Flag Fan", visible: true }, now);
  const publicBoard = await getDailyRanking(viewerSession, now);
  assert.deepEqual(publicBoard.entries.map((entry) => entry.displayName), ["Flag Fan", "Map Maker"]);
  assert.equal(publicBoard.viewer.publicRank, 2);
  assert.doesNotMatch(JSON.stringify(publicBoard), /ranking-(?:viewer|peer)-session/);

  await assert.rejects(
    () => updateDailyRankingProfile(viewerSession, { displayName: "Flag Fan", visible: true }, now),
    (error) => error instanceof RankingServiceError && error.code === "DISPLAY_NAME_TAKEN",
  );
  await assert.rejects(
    () => updateDailyRankingProfile(viewerSession, { displayName: "Vexle Official", visible: true }, now),
    (error) => error instanceof RankingServiceError && error.code === "DISPLAY_NAME_RESERVED",
  );

  await updateDailyRankingProfile(viewerSession, { displayName: "Map Maker", visible: false }, now);
  const leftBoard = await getDailyRanking(viewerSession, now);
  assert.equal(leftBoard.entries.some((entry) => entry.displayName === "Map Maker"), false);
  assert.equal(leftBoard.viewer.visible, false);
  await deleteSessionData(viewerSession);
  await deleteSessionData(peerSession);
});

test("Gallery migration keeps the legacy read RPC visible-only and binds v2 pages to visibility revisions", () => {
  const migration = galleryVisibilityMigration;
  const v2 = sqlSection(
    migration,
    "create or replace function public.get_gallery_page_v2(",
    "create or replace function public.get_gallery_page(\n",
  );
  const legacyWrapper = sqlSection(
    migration,
    "create or replace function public.get_gallery_page(\n",
    "create or replace function public.set_gallery_item_visibility_v1(",
  );

  assert.match(
    migration,
    /alter function public\.get_gallery_page\([\s\S]*?\) rename to get_gallery_page_legacy_v1;/i,
  );
  assert.match(legacyWrapper, /language sql\s+stable\s+security definer/i);
  assert.match(
    legacyWrapper,
    /select public\.get_gallery_page_v2\(\s*p_session_id,\s*'visible',\s*null,/i,
  );
  assert.doesNotMatch(legacyWrapper, /'hidden'/i);

  assert.match(v2, /p_visibility text default 'visible'/i);
  assert.match(v2, /p_expected_revision bigint default null/i);
  assert.match(
    v2,
    /if p_visibility is null or p_visibility not in \('visible', 'hidden'\) then\s+raise exception 'INVALID_GALLERY_VISIBILITY';/i,
  );
  assert.match(
    v2,
    /select session_row\.gallery_revision\s+into v_revision[\s\S]*where session_row\.id = v_owner_session_id;/i,
  );
  assert.match(
    v2,
    /p_expected_revision is not null and p_expected_revision <> v_revision[\s\S]*raise exception 'STALE_GALLERY_CURSOR';/i,
  );
  assert.match(v2, /'revision', v_revision/i);

  const rankedAt = v2.indexOf("ranked as (");
  const latestAt = v2.indexOf("latest as (");
  const visibilityAt = v2.indexOf("visibility_rows as (");
  assert.ok(rankedAt >= 0 && latestAt > rankedAt && visibilityAt > latestAt);
  assert.match(v2, /from ranked\s+where recency = 1/i);
  assert.match(
    v2,
    /p_visibility = 'visible' and gallery_hidden_at is null[\s\S]*p_visibility = 'hidden' and gallery_hidden_at is not null/i,
  );
  assert.match(v2, /'visible_count',[\s\S]*gallery_hidden_at is null/i);
  assert.match(v2, /'hidden_count',[\s\S]*gallery_hidden_at is not null/i);
});

test("Gallery migration keeps visibility and export RPCs private and service-role-only", () => {
  const compact = galleryVisibilityMigration.replace(/\s+/g, " ");

  assert.match(compact, /revoke all on table public\.results from public, anon, authenticated;/i);
  for (const internalSignature of [
    "public.bump_gallery_revision_v1()",
    "public.lock_gallery_owner_v1(uuid)",
    "public.get_gallery_page_legacy_v1( uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer )",
  ]) {
    assert.ok(
      compact.includes(
        `revoke all on function ${internalSignature} from public, anon, authenticated, service_role;`,
      ),
      `${internalSignature} must remain unavailable even to the service role`,
    );
  }

  for (const publicSignature of [
    "public.get_gallery_page( uuid, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer )",
    "public.get_gallery_page_v2( uuid, text, bigint, text, text, text, integer, integer, date, date, bigint, bigint, bigint, integer )",
    "public.set_gallery_item_visibility_v1(uuid, bigint, boolean, bigint)",
    "public.get_gallery_export_rows_v1(uuid, bigint[], bigint)",
  ]) {
    assert.ok(
      compact.includes(
        `revoke all on function ${publicSignature} from public, anon, authenticated;`,
      ),
      `${publicSignature} must revoke browser-accessible roles`,
    );
    assert.ok(
      compact.includes(`grant execute on function ${publicSignature} to service_role;`),
      `${publicSignature} must grant only the service role`,
    );
  }

  assert.doesNotMatch(
    compact,
    /grant execute on function public\.(?:get_gallery_page|get_gallery_page_v2|set_gallery_item_visibility_v1|get_gallery_export_rows_v1)\([^;]*\) to (?:public|anon|authenticated);/i,
  );
});

test("Gallery migration validates canonical ownership and all export byte limits before returning any PNG", () => {
  const ownerLock = sqlSection(
    galleryVisibilityMigration,
    "create or replace function public.lock_gallery_owner_v1(",
    "alter function public.get_gallery_page(",
  );
  const mutation = sqlSection(
    galleryVisibilityMigration,
    "create or replace function public.set_gallery_item_visibility_v1(",
    "create or replace function public.get_gallery_export_rows_v1(",
  );
  const exported = sqlSection(
    galleryVisibilityMigration,
    "create or replace function public.get_gallery_export_rows_v1(",
    "comment on column public.results.gallery_hidden_at",
  );

  assert.match(
    ownerLock,
    /v_owner_session_id := public\.resolve_account_session\(p_session_id\)[\s\S]*where session_row\.id in \(p_session_id, v_owner_session_id\)\s+order by session_row\.id\s+for update/i,
  );
  assert.match(
    ownerLock,
    /v_locked_session_count <> v_expected_session_count[\s\S]*v_confirmed_owner_session_id := public\.resolve_account_session\(p_session_id\)[\s\S]*v_confirmed_owner_session_id is distinct from v_owner_session_id/i,
  );
  assert.match(mutation, /v_owner_session_id := public\.lock_gallery_owner_v1\(p_session_id\)/i);
  assert.match(
    mutation,
    /where result_row\.id = p_result_id\s+and result_row\.session_id = v_owner_session_id[\s\S]*if not found then\s+raise exception 'GALLERY_ITEM_NOT_FOUND';/i,
  );

  assert.match(exported, /v_owner_session_id uuid := public\.resolve_account_session\(p_session_id\)/i);
  assert.match(exported, /v_requested < 1 or v_requested > 24/i);
  assert.match(exported, /result_id is null or result_id < 1/i);
  assert.match(exported, /count\(distinct result_id\)[\s\S]*<> v_requested/i);
  assert.match(
    exported,
    /sum\(octet_length\(decode\(result_row\.drawing_png_base64, 'base64'\)\)\)/i,
  );
  assert.match(
    exported,
    /max\(octet_length\(decode\(result_row\.drawing_png_base64, 'base64'\)\)\)/i,
  );
  assert.match(
    exported,
    /where result_row\.session_id = v_owner_session_id\s+and result_row\.id = any\(p_result_ids\)/i,
  );
  assert.match(exported, /if v_found <> v_requested then\s+raise exception 'GALLERY_EXPORT_NOT_FOUND';/i);
  assert.match(
    exported,
    /if v_max_item_bytes > 3145728 or v_total_bytes > v_limit then\s+raise exception 'GALLERY_EXPORT_TOO_LARGE';/i,
  );
  assert.match(exported, /v_limit bigint := least\(coalesce\(p_max_total_bytes, 0\), 50331648\)/i);
  assert.match(
    exported,
    /from unnest\(p_result_ids\) with ordinality[\s\S]*join public\.results result_row[\s\S]*result_row\.session_id = v_owner_session_id/i,
  );

  const completenessCheckAt = exported.indexOf("if v_found <> v_requested then");
  const byteCheckAt = exported.indexOf("if v_max_item_bytes > 3145728");
  const responseAt = exported.indexOf("return jsonb_build_object(");
  assert.ok(
    completenessCheckAt >= 0 &&
      byteCheckAt > completenessCheckAt &&
      responseAt > byteCheckAt,
    "ownership completeness and byte limits must pass before any base64 response is built",
  );
});

test("Gallery migration relies on the migration runner transaction", () => {
  assert.doesNotMatch(galleryVisibilityMigration, /^\s*(?:begin|commit)\s*;/gim);
});
