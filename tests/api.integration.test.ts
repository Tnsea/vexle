import assert from "node:assert/strict";
import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import test, { after, before } from "node:test";

import { buildTemplates, buildTemplateForPattern, getBuildTemplate, targetBuildColors } from "@/lib/build-mode";
import { findFlag } from "@/lib/flag-catalog";

import type {
  CreateRecallShareResponse,
  CreateResultShareResponse,
  BuildRunResponse,
  ArchiveBuildStateResponse,
  BuildStatsHistoryResponse,
  BuildStatsResponse,
  DailyRankingProfileResponse,
  DailyRankingResponse,
  DeleteDataResponse,
  PracticeHintResponse,
  PublicResultShareResponse,
  PublicRecallShareResponse,
  PuzzleResponse,
  RecallRankingProfileResponse,
  RecallRankingResponse,
  RecallRunResponse,
  RecallStateResponse,
  RecallAnalysisResponse,
  RecallStatsResponse,
  ResultResponse,
  GrowthStateResponse,
  PackDetailResponse,
  PackListResponse,
  StatsResponse,
  ArchiveListResponse,
  ArchiveUnlockResponse,
  AccountSessionResponse,
  AccountStateResponse,
  CreateRecoveryAccountResponse,
  AccountMergePreviewResponse,
  AccountMergeResponse,
  AccountExportResponse,
  DeleteAccountResponse,
  PasswordAccountResponse,
  GalleryResponse,
  RevokeAccountDeviceResponse,
  RotateRecoveryCodeResponse,
  TrainingGoalResponse,
  CreateDrawChallengeResponse,
  DrawChallengeCancelResponse,
  DrawChallengeViewResponse,
  DrawChallengeEntryResponse,
  DrawChallengeHistoryResponse,
  ActiveLiveEventResponse,
  LiveEventListResponse,
} from "@/types/api";
import { sampleDrawingTimeline, solidPngDataUrl } from "./helpers";

const projectDirectory = process.cwd();
const nextBuildDirectory = process.env.VEXLE_NEXT_DIST_DIR || ".next";
let serverProcess: ChildProcessWithoutNullStreams;
let baseUrl = "";

function deepObjectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) deepObjectKeys(item, keys);
    return keys;
  }
  if (value === null || typeof value !== "object") return keys;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    keys.add(key);
    deepObjectKeys(item, keys);
  }
  return keys;
}

function assertPrivateNoStore(response: Response) {
  assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(response.headers.get("vary") ?? "", /cookie/i);
}

async function availablePort() {
  return new Promise<number>((resolve, reject) => {
    const server = createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") return reject(new Error("No test port was allocated."));
      server.close(() => resolve(address.port));
    });
  });
}

async function waitForServer() {
  const deadline = Date.now() + 15_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${baseUrl}/api/v1/health`);
      if (response.ok) return;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("The Next.js test server did not become ready.");
}

before(async () => {
  assert.ok(
    existsSync(join(projectDirectory, nextBuildDirectory, "BUILD_ID")),
    "Run npm run build before API tests.",
  );
  const port = await availablePort();
  baseUrl = `http://127.0.0.1:${port}`;
  serverProcess = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "--hostname", "127.0.0.1", "--port", String(port)],
    {
      cwd: projectDirectory,
      env: {
        ...process.env,
        VEXLE_USE_MEMORY_DB: "1",
        VEXLE_SHARE_SECRET: "integration-test-share-secret-32-characters",
      },
      stdio: "pipe",
    },
  );
  await waitForServer();
});

after(() => {
  serverProcess?.kill("SIGTERM");
});

test("HTTP public Events remain cookie-invariant and no-store but stay outside the core sitemap", async () => {
  const fetchEvents = (cookie?: string) => fetch(`${baseUrl}/api/v1/events`, {
    headers: cookie ? { cookie } : undefined,
  });
  const [plainResponse, cookieResponse, activeResponse] = await Promise.all([
    fetchEvents(),
    fetchEvents("visitor_preference=arbitrary"),
    fetch(`${baseUrl}/api/v1/events/active`, {
      headers: { cookie: "vexle_session=untrusted-arbitrary-value" },
    }),
  ]);

  for (const response of [plainResponse, cookieResponse, activeResponse]) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    assert.equal(response.headers.get("set-cookie"), null);
    assert.doesNotMatch(response.headers.get("vary") ?? "", /cookie/i);
  }

  const plain = (await plainResponse.json()) as LiveEventListResponse;
  const withCookie = (await cookieResponse.json()) as LiveEventListResponse;
  const active = (await activeResponse.json()) as ActiveLiveEventResponse;
  assert.deepEqual(withCookie.events, plain.events);
  assert.equal(plain.events.length, 3);
  assert.deepEqual(active.event, plain.events.find((event) => event.phase === "live") ?? null);
  assert.deepEqual(active.upcoming, plain.events.find((event) => event.phase === "upcoming") ?? null);
  assert.ok(Number.isFinite(Date.parse(plain.serverNow)));

  const forbiddenKeys = [
    "sessionId",
    "accountId",
    "grant",
    "progress",
    "claim",
    "resultId",
    "drawing",
    "timeline",
    "score",
    "sticker",
    "trophy",
  ];
  const publicKeys = deepObjectKeys(plain);
  for (const forbidden of forbiddenKeys) assert.equal(publicKeys.has(forbidden), false);

  const eventIndexResponse = await fetch(`${baseUrl}/events/`);
  assert.equal(eventIndexResponse.status, 200);
  const eventIndexHtml = await eventIndexResponse.text();
  assert.match(eventIndexHtml, /Live Events open a Growth Pack for a limited time/);
  assert.match(eventIndexHtml, /rel="canonical" href="https:\/\/vexle\.net\/events\/"/);
  assert.equal((eventIndexHtml.match(/<h1(?:\s|>)/g) ?? []).length, 1);
  if (plain.events.some((event) => event.phase === "live")) {
    assert.doesNotMatch(eventIndexHtml, />Open live Event</);
    assert.match(eventIndexHtml, /checking the server before showing a temporary play action/i);
  }

  for (const event of plain.events) {
    const detailResponse = await fetch(`${baseUrl}/events/${event.slug}/`);
    assert.equal(detailResponse.status, 200);
    const detailHtml = await detailResponse.text();
    assert.match(detailHtml, new RegExp(`rel="canonical" href="https:\\/\\/vexle\\.net\\/events\\/${event.slug}\\/"`));
    assert.match(detailHtml, new RegExp(event.title.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    assert.equal((detailHtml.match(/<h1(?:\s|>)/g) ?? []).length, 1);
    if (event.phase === "live") {
      assert.doesNotMatch(detailHtml, />Open live Event</);
      assert.match(detailHtml, /Checking Event status/);
    }
  }

  const sitemapResponse = await fetch(`${baseUrl}/sitemap.xml`);
  assert.equal(sitemapResponse.status, 200);
  const sitemap = await sitemapResponse.text();
  assert.doesNotMatch(sitemap, /https:\/\/vexle\.net\/events\//);
  assert.doesNotMatch(sitemap, /\/api\/v1\/events/);
});

test("HTTP API completes the anonymous daily, practice, CSRF, persistence, and deletion flow", async () => {
  const dailyResponse = await fetch(`${baseUrl}/api/v1/puzzles/daily`);
  assert.equal(dailyResponse.status, 200);
  assertPrivateNoStore(dailyResponse);
  assert.match(dailyResponse.headers.get("x-vexle-daily-duration") ?? "", /^\d+(?:\.\d)?$/);
  const setCookie = dailyResponse.headers.get("set-cookie") ?? "";
  const cookie = setCookie.split(";")[0];
  assert.match(setCookie, /HttpOnly/i);
  assert.match(setCookie, /SameSite=lax/i);
  const daily = (await dailyResponse.json()) as PuzzleResponse;
  assert.equal(daily.completed, false);
  assert.equal(daily.dailyInsights, null);
  assert.equal(daily.puzzle.algorithmVersion, "spatial-colour-v4");
  assert.equal(daily.puzzle.flagModelVersion, "flag-model-v6");
  assert.match(daily.puzzle.canonicalAssetHash, /^sha256:[0-9a-f]{64}$/);

  const lockedRecallResponse = await fetch(`${baseUrl}/api/v1/recall/daily`, {
    headers: { cookie },
  });
  assert.equal(lockedRecallResponse.status, 200);
  assertPrivateNoStore(lockedRecallResponse);
  const lockedRecall = (await lockedRecallResponse.json()) as RecallStateResponse;
  assert.equal(lockedRecall.dailyUnlocked, false);
  assert.equal(lockedRecall.dailyLockReason, "complete_daily_draw");
  assert.equal(lockedRecall.run, null);

  const publicRankingResponse = await fetch(`${baseUrl}/api/v1/rankings/daily`, {
    headers: { cookie },
  });
  assert.equal(publicRankingResponse.status, 200);
  assertPrivateNoStore(publicRankingResponse);
  assert.equal(publicRankingResponse.headers.get("referrer-policy"), "no-referrer");
  const publicRanking = (await publicRankingResponse.json()) as DailyRankingResponse;
  assert.equal(publicRanking.locked, false);
  assert.equal(publicRanking.viewer.visible, true);
  assert.match(publicRanking.nextDailyAt, /T00:00:00\.000Z$/);
  assert.equal(publicRanking.puzzle, null);
  assert.deepEqual(publicRanking.entries, []);

  const lockedRecallRankingResponse = await fetch(
    `${baseUrl}/api/v1/rankings/recall?period=today`,
    { headers: { cookie } },
  );
  assert.equal(lockedRecallRankingResponse.status, 200);
  assert.match(lockedRecallRankingResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(lockedRecallRankingResponse.headers.get("vary") ?? "", /cookie/i);
  const lockedRecallRanking = (await lockedRecallRankingResponse.json()) as RecallRankingResponse;
  assert.equal(lockedRecallRanking.locked, true);
  assert.equal(lockedRecallRanking.participantCount, 0);
  assert.equal(lockedRecallRanking.publicEntryCount, 0);
  assert.deepEqual(lockedRecallRanking.entries, []);
  assert.equal(lockedRecallRanking.viewer.completedToday, false);
  assert.equal(lockedRecallRanking.viewer.privatePosition, null);
  assert.equal(lockedRecallRanking.viewer.points, null);

  const earlyProfileResponse = await fetch(`${baseUrl}/api/v1/rankings/daily/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ displayName: "Browser Player", visible: true }),
  });
  assert.equal(earlyProfileResponse.status, 200);
  assertPrivateNoStore(earlyProfileResponse);

  const drawingDataUrl = solidPngDataUrl();
  const drawingTimeline = sampleDrawingTimeline();

  const invalidTimelineResponse = await fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: daily.puzzle.id,
      mode: "daily",
      drawingDataUrl,
      drawingTimeline: {
        ...drawingTimeline,
        events: [{ ...drawingTimeline.events[0], points: [{ x: 2, y: 0.5, atMs: 100 }] }],
      },
    }),
  });
  assert.equal(invalidTimelineResponse.status, 400);
  assertPrivateNoStore(invalidTimelineResponse);
  assert.equal((await invalidTimelineResponse.json()).error.code, "INVALID_DRAWING_TIMELINE");

  const staleModelResponse = await fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: daily.puzzle.id,
      mode: "daily",
      drawingDataUrl,
      drawingTimeline,
      flagModelVersion: daily.puzzle.flagModelVersion,
      canonicalAssetHash: `sha256:${"0".repeat(64)}`,
    }),
  });
  assert.equal(staleModelResponse.status, 409);
  assertPrivateNoStore(staleModelResponse);
  assert.equal((await staleModelResponse.json()).error.code, "PUZZLE_CONTENT_EXPIRED");

  const submit = async (
    puzzle: PuzzleResponse["puzzle"],
    mode: "daily" | "practice" | "pack",
  ) => {
    const response = await fetch(`${baseUrl}/api/v1/results`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({
        puzzleId: puzzle.id,
        mode,
        drawingDataUrl,
        drawingTimeline,
        flagModelVersion: puzzle.flagModelVersion,
        canonicalAssetHash: puzzle.canonicalAssetHash,
        ...(puzzle.packContentVersion
          ? { packContentVersion: puzzle.packContentVersion }
          : {}),
      }),
    });
    assert.equal(response.status, 201);
    assertPrivateNoStore(response);
    return (await response.json()) as ResultResponse;
  };

  const first = await submit(daily.puzzle, "daily");
  const duplicate = await submit(daily.puzzle, "daily");
  assert.equal(first.deduplicated, false);
  assert.equal(duplicate.deduplicated, true);
  assert.equal(duplicate.result.id, first.result.id);
  assert.equal(first.result.algorithmVersion, "spatial-colour-v4");
  assert.equal(first.result.scoreBreakdown?.version, "score-breakdown-v3");
  assert.equal(first.result.flagModelVersion, daily.puzzle.flagModelVersion);
  assert.equal(first.result.canonicalAssetHash, daily.puzzle.canonicalAssetHash);
  assert.deepEqual(first.result.drawingTimeline, drawingTimeline);
  assert.equal(
    first.result.scoreBreakdown?.components.reduce(
      (sum, component) => sum + component.weight,
      0,
    ),
    100,
  );
  assert.equal(first.dailyInsights?.percentile, null);
  assert.equal(first.dailyInsights?.comparisonCount, 0);
  assert.equal(first.dailyInsights?.isPersonalBest, true);
  assert.match(first.dailyInsights?.nextDailyAt ?? "", /T00:00:00\.000Z$/);
  assert.match(first.dailyInsights?.calculatedAt ?? "", /Z$/);
  assert.equal(first.growthAward?.steps, 2);
  assert.equal(first.growthAward?.counted, true);
  assert.equal(duplicate.growthAward?.deduplicated, true);

  const galleryResponse = await fetch(`${baseUrl}/api/v1/gallery?limit=1`, {
    headers: { cookie },
  });
  assert.equal(galleryResponse.status, 200);
  assert.match(galleryResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(galleryResponse.headers.get("vary") ?? "", /cookie/i);
  const gallery = (await galleryResponse.json()) as GalleryResponse;
  assert.equal(gallery.visibility, "visible");
  assert.deepEqual(gallery.visibilityCounts, { visible: 1, hidden: 0 });
  assert.equal(gallery.total, 1);
  assert.equal(gallery.items.length, 1);
  assert.equal(gallery.pagination.pageSize, 1);
  assert.equal(gallery.items[0]?.id, first.result.id);
  assert.match(gallery.items[0]?.thumbnailUrl ?? "", /\/thumbnail$/);

  const thumbnailResponse = await fetch(`${baseUrl}${gallery.items[0]?.thumbnailUrl}`, {
    headers: { cookie },
  });
  assert.equal(thumbnailResponse.status, 200);
  assert.match(thumbnailResponse.headers.get("content-type") ?? "", /^image\/webp/);
  assert.match(thumbnailResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.ok((await thumbnailResponse.arrayBuffer()).byteLength > 0);

  const privateThumbnailResponse = await fetch(`${baseUrl}${gallery.items[0]?.thumbnailUrl}`);
  assert.equal(privateThumbnailResponse.status, 404);
  const invalidGalleryCursor = await fetch(`${baseUrl}/api/v1/gallery?cursor=aaaaaaaaaaaaaaaaaaaa`, {
    headers: { cookie },
  });
  assert.equal(invalidGalleryCursor.status, 400);
  assert.equal((await invalidGalleryCursor.json()).error.code, "INVALID_GALLERY_CURSOR");

  const growthBeforeGalleryActions = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  const rejectedGalleryMutation = await fetch(
    `${baseUrl}/api/v1/gallery/items/${first.result.id}`,
    {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        cookie,
        origin: "https://attacker.example",
      },
      body: JSON.stringify({ hidden: true }),
    },
  );
  assert.equal(rejectedGalleryMutation.status, 403);
  assert.match(rejectedGalleryMutation.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(rejectedGalleryMutation.headers.get("vary") ?? "", /cookie/i);

  const invalidGalleryMutation = await fetch(
    `${baseUrl}/api/v1/gallery/items/${first.result.id}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({ hidden: true, deleteResult: true }),
    },
  );
  assert.equal(invalidGalleryMutation.status, 400);
  assert.equal((await invalidGalleryMutation.json()).error.code, "INVALID_GALLERY_VISIBILITY");

  const hiddenResponse = await fetch(`${baseUrl}/api/v1/gallery/items/${first.result.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ hidden: true }),
  });
  assert.equal(hiddenResponse.status, 200);
  assert.match(hiddenResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(hiddenResponse.headers.get("vary") ?? "", /cookie/i);
  const hiddenMutation = (await hiddenResponse.json()) as {
    resultId: number;
    hidden: boolean;
    hiddenAt: string | null;
  };
  assert.equal(hiddenMutation.resultId, first.result.id);
  assert.equal(hiddenMutation.hidden, true);
  assert.match(hiddenMutation.hiddenAt ?? "", /Z$/);

  const idempotentHiddenResponse = await fetch(
    `${baseUrl}/api/v1/gallery/items/${first.result.id}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({ hidden: true }),
    },
  );
  assert.equal(idempotentHiddenResponse.status, 200);
  const idempotentHidden = (await idempotentHiddenResponse.json()) as typeof hiddenMutation;
  assert.equal(idempotentHidden.hiddenAt, hiddenMutation.hiddenAt);

  const visibleAfterHide = (await fetch(`${baseUrl}/api/v1/gallery`, {
    headers: { cookie },
  }).then((response) => response.json())) as GalleryResponse;
  assert.equal(visibleAfterHide.total, 0);
  assert.deepEqual(visibleAfterHide.visibilityCounts, { visible: 0, hidden: 1 });
  const hiddenGalleryResponse = await fetch(`${baseUrl}/api/v1/gallery?visibility=hidden`, {
    headers: { cookie },
  });
  assert.equal(hiddenGalleryResponse.status, 200);
  assert.match(hiddenGalleryResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  const hiddenGallery = (await hiddenGalleryResponse.json()) as GalleryResponse;
  assert.equal(hiddenGallery.visibility, "hidden");
  assert.equal(hiddenGallery.total, 1);
  assert.equal(hiddenGallery.items[0]?.id, first.result.id);
  assert.equal(hiddenGallery.items[0]?.hiddenAt, hiddenMutation.hiddenAt);

  const outsiderGalleryMutation = await fetch(
    `${baseUrl}/api/v1/gallery/items/${first.result.id}`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json", origin: baseUrl },
      body: JSON.stringify({ hidden: false }),
    },
  );
  assert.equal(outsiderGalleryMutation.status, 404);
  assert.equal((await outsiderGalleryMutation.json()).error.code, "GALLERY_ITEM_NOT_FOUND");

  const rejectedGalleryExport = await fetch(`${baseUrl}/api/v1/gallery/export`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie,
      origin: "https://attacker.example",
    },
    body: JSON.stringify({ resultIds: [first.result.id] }),
  });
  assert.equal(rejectedGalleryExport.status, 403);
  const duplicateGalleryExport = await fetch(`${baseUrl}/api/v1/gallery/export`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ resultIds: [first.result.id, first.result.id] }),
  });
  assert.equal(duplicateGalleryExport.status, 400);
  assert.equal((await duplicateGalleryExport.json()).error.code, "INVALID_GALLERY_EXPORT");
  const outsiderGalleryExport = await fetch(`${baseUrl}/api/v1/gallery/export`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({ resultIds: [first.result.id] }),
  });
  assert.equal(outsiderGalleryExport.status, 404);
  assert.equal((await outsiderGalleryExport.json()).error.code, "GALLERY_EXPORT_NOT_FOUND");

  const galleryExport = await fetch(`${baseUrl}/api/v1/gallery/export`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ resultIds: [first.result.id] }),
  });
  assert.equal(galleryExport.status, 200);
  assert.match(galleryExport.headers.get("content-type") ?? "", /^application\/zip/);
  assert.match(galleryExport.headers.get("content-disposition") ?? "", /^attachment; filename="vexle-gallery-/);
  assert.equal(galleryExport.headers.get("x-content-type-options"), "nosniff");
  assert.match(galleryExport.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(galleryExport.headers.get("vary") ?? "", /cookie/i);
  const galleryArchive = Buffer.from(await galleryExport.arrayBuffer());
  assert.equal(galleryArchive.readUInt32LE(0), 0x0403_4b50);
  assert.ok(galleryArchive.includes(Buffer.from('"rulesVersion": "gallery-export-v1"')));
  assert.ok(galleryArchive.includes(Buffer.from('"hidden": true')));

  const restoreResponse = await fetch(`${baseUrl}/api/v1/gallery/items/${first.result.id}`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ hidden: false }),
  });
  assert.equal(restoreResponse.status, 200);
  assert.deepEqual(await restoreResponse.json(), {
    resultId: first.result.id,
    hidden: false,
    hiddenAt: null,
  });
  const visibleAfterRestore = (await fetch(`${baseUrl}/api/v1/gallery`, {
    headers: { cookie },
  }).then((response) => response.json())) as GalleryResponse;
  assert.equal(visibleAfterRestore.total, 1);
  assert.deepEqual(visibleAfterRestore.visibilityCounts, { visible: 1, hidden: 0 });
  const growthAfterGalleryActions = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  assert.deepEqual(growthAfterGalleryActions.progress, growthBeforeGalleryActions.progress);
  assert.deepEqual(growthAfterGalleryActions.pendingClaims, growthBeforeGalleryActions.pendingClaims);
  assert.deepEqual(growthAfterGalleryActions.accessGrants, growthBeforeGalleryActions.accessGrants);

  const rejectedRecallRun = await fetch(`${baseUrl}/api/v1/recall/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ mode: "daily" }),
  });
  assert.equal(rejectedRecallRun.status, 403);
  assertPrivateNoStore(rejectedRecallRun);

  const recallStateResponse = await fetch(`${baseUrl}/api/v1/recall/daily`, {
    headers: { cookie },
  });
  assertPrivateNoStore(recallStateResponse);
  const recallState = (await recallStateResponse.json()) as RecallStateResponse;
  assert.equal(recallState.dailyUnlocked, true);

  const createRecallResponse = await fetch(`${baseUrl}/api/v1/recall/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ mode: "daily" }),
  });
  assert.equal(createRecallResponse.status, 201);
  assertPrivateNoStore(createRecallResponse);
  let recall = (await createRecallResponse.json()) as RecallRunResponse;
  const recallRunId = recall.run.id;
  assert.equal(recall.run.mode, "daily");
  assert.equal(recall.run.rounds[0]?.flagModelVersion, daily.puzzle.flagModelVersion);
  assert.match(recall.run.rounds[0]?.canonicalAssetHash ?? "", /^sha256:[0-9a-f]{64}$/);
  assert.equal(recall.run.rounds[0]?.flashTarget?.flagCode.length, 2);
  assert.doesNotMatch(JSON.stringify(recall.run.rounds[0]), /country/i);

  for (let roundIndex = 1; roundIndex <= 3; roundIndex += 1) {
    const round = recall.run.rounds[roundIndex - 1];
    assert.ok(round?.flashTarget);
    assert.ok(round.flashEndsAt);
    const target = round.flashTarget;
    const waitMs = Math.max(0, Date.parse(round.flashEndsAt) - Date.now() + 850);
    await new Promise((resolve) => setTimeout(resolve, waitMs));

    const templateResponse = await fetch(
      `${baseUrl}/api/v1/recall/runs/${recallRunId}/rounds/${roundIndex}/template`,
      {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: baseUrl },
        body: JSON.stringify({ templateId: target.templateId }),
      },
    );
    assert.equal(templateResponse.status, 200);
    assertPrivateNoStore(templateResponse);

    const submitRecallResponse = await fetch(
      `${baseUrl}/api/v1/recall/runs/${recallRunId}/rounds/${roundIndex}/submit`,
      {
        method: "POST",
        headers: { "content-type": "application/json", cookie, origin: baseUrl },
        body: JSON.stringify({ colorsByRegion: target.colorsByRegion }),
      },
    );
    assert.equal(submitRecallResponse.status, 200);
    assertPrivateNoStore(submitRecallResponse);
    recall = (await submitRecallResponse.json()) as RecallRunResponse;
    assert.equal((recall.run.rounds[roundIndex - 1]?.result?.points ?? 0) > 0, true);
    assert.equal(Boolean(recall.run.rounds[roundIndex - 1]?.result?.country), true);

    if (roundIndex === 1) {
      const duplicateSubmit = await fetch(
        `${baseUrl}/api/v1/recall/runs/${recallRunId}/rounds/1/submit`,
        {
          method: "POST",
          headers: { "content-type": "application/json", cookie, origin: baseUrl },
          body: JSON.stringify({ colorsByRegion: target.colorsByRegion }),
        },
      );
      assertPrivateNoStore(duplicateSubmit);
      const duplicateRecall = (await duplicateSubmit.json()) as RecallRunResponse;
      assert.equal(duplicateRecall.deduplicated, true);
      assert.equal(duplicateRecall.run.rounds[0]?.result?.responseMs, recall.run.rounds[0]?.result?.responseMs);
    }

    if (roundIndex < 3) {
      const startNextResponse = await fetch(
        `${baseUrl}/api/v1/recall/runs/${recallRunId}/rounds/${roundIndex + 1}/start`,
        {
          method: "POST",
          headers: { "content-type": "application/json", cookie, origin: baseUrl },
          body: "{}",
        },
      );
      assert.equal(startNextResponse.status, 200);
      assertPrivateNoStore(startNextResponse);
      recall = (await startNextResponse.json()) as RecallRunResponse;
    }
  }

  assert.equal(recall.run.status, "completed");
  assert.equal(recall.run.totalPoints, 450);
  assert.equal(recall.run.streak, 1);
  assert.equal(recall.run.growthAward?.steps, 2);
  assert.equal(recall.growth.totalGrowthSteps, 4);

  const restoreRecallResponse = await fetch(
    `${baseUrl}/api/v1/recall/runs/${recallRunId}/result`,
    { headers: { cookie } },
  );
  assert.equal(restoreRecallResponse.status, 200);
  assertPrivateNoStore(restoreRecallResponse);
  const restoredRecall = (await restoreRecallResponse.json()) as RecallRunResponse;
  assert.equal(restoredRecall.run.totalPoints, 450);
  assert.equal(restoredRecall.run.rounds[0]?.flashTarget, null);

  const rejectedRecallShare = await fetch(`${baseUrl}/api/v1/recall/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ runId: recallRunId }),
  });
  assert.equal(rejectedRecallShare.status, 403);

  const growthBeforeRecallShare = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  const createdRecallShareResponse = await fetch(`${baseUrl}/api/v1/recall/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ runId: recallRunId }),
  });
  assert.equal(createdRecallShareResponse.status, 201);
  const createdRecallShare = (await createdRecallShareResponse.json()) as CreateRecallShareResponse;
  assert.match(createdRecallShare.share.url, /\/share\/recall\//);
  assert.equal(createdRecallShare.share.card.spoilerHidden, true);
  assert.equal(createdRecallShare.share.card.totalPoints, 450);
  assert.equal(createdRecallShare.share.card.rounds.length, 3);
  for (const round of createdRecallShare.share.card.rounds) {
    assert.equal(round.country, null);
    assert.equal(round.flagCode, null);
    assert.equal(round.flagModelVersion, null);
    assert.equal(round.canonicalAssetHash, null);
  }
  for (const round of recall.run.rounds) {
    const country = round.result?.country;
    if (country) assert.doesNotMatch(JSON.stringify(createdRecallShare), new RegExp(country, "i"));
  }

  const recallShareToken = new URL(createdRecallShare.share.url).pathname.split("/").at(-1) ?? "";
  const publicRecallShareResponse = await fetch(`${baseUrl}/api/v1/recall/shares/${recallShareToken}`);
  assert.equal(publicRecallShareResponse.status, 200);
  const publicRecallShare = (await publicRecallShareResponse.json()) as PublicRecallShareResponse;
  assert.equal(publicRecallShare.share.spoilerHidden, true);
  assert.equal(publicRecallShare.share.totalPoints, 450);
  assert.doesNotMatch(JSON.stringify(publicRecallShare), /session|runId|growth|archive|guarantee/i);

  const recallSharePageResponse = await fetch(createdRecallShare.share.url);
  assert.equal(recallSharePageResponse.status, 200);
  const recallSharePage = await recallSharePageResponse.text();
  assert.match(recallSharePage, /Three scores\. Zero spoilers\./);
  assert.match(recallSharePage, /noindex/i);

  const growthAfterRecallShare = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  assert.deepEqual(growthAfterRecallShare.progress, growthBeforeRecallShare.progress);
  assert.deepEqual(growthAfterRecallShare.pendingClaims, growthBeforeRecallShare.pendingClaims);
  assert.deepEqual(growthAfterRecallShare.accessGrants, growthBeforeRecallShare.accessGrants);

  const rejectedBuildResponse = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ mode: "daily", puzzleId: daily.puzzle.id }),
  });
  assert.equal(rejectedBuildResponse.status, 403);

  const createBuildResponse = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ mode: "daily", puzzleId: daily.puzzle.id }),
  });
  assert.equal(createBuildResponse.status, 201);
  let build = (await createBuildResponse.json()) as BuildRunResponse;
  assert.equal(build.run.answer, null);
  assert.equal(build.run.rulesVersion, "classic-build-v1");
  assert.equal(build.run.flagModelVersion, daily.puzzle.flagModelVersion);
  assert.match(build.run.canonicalAssetHash ?? "", /^sha256:[0-9a-f]{64}$/);
  const buildFlag = findFlag(daily.puzzle.flagCode);
  assert.ok(buildFlag);
  const targetTemplate = buildTemplateForPattern(buildFlag.pattern);
  const wrongTemplate = buildTemplates.find((template) => template.id !== targetTemplate) ?? buildTemplates[0];
  const wrongColors = Object.fromEntries(
    getBuildTemplate(wrongTemplate.id).regions.map((region) => [region.id, "#111111"]),
  );
  await new Promise((resolve) => setTimeout(resolve, 800));
  for (let attempt = 1; attempt <= 6; attempt += 1) {
    const attemptResponse = await fetch(`${baseUrl}/api/v1/build/runs/${build.run.id}/attempts`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({
        clientAttemptId: crypto.randomUUID(),
        templateId: wrongTemplate.id,
        colorsByRegion: wrongColors,
      }),
    });
    assert.equal(attemptResponse.status, 200);
    build = (await attemptResponse.json()) as BuildRunResponse;
    assert.equal(build.run.attemptsUsed, attempt);
    assert.equal(build.run.attempts.at(-1)?.feedback.length, wrongTemplate.regions.length);
    assert.equal(build.run.answer === null, attempt < 6);
  }
  assert.equal(build.run.status, "failed");
  assert.ok(build.run.answer);
  assert.equal(build.run.growthAward?.steps, 2);

  const growthStateResponse = await fetch(`${baseUrl}/api/v1/growth`, { headers: { cookie } });
  assert.equal(growthStateResponse.status, 200);
  const growthState = (await growthStateResponse.json()) as GrowthStateResponse;
  assert.equal(growthState.progress.totalGrowthSteps, 6);
  assert.equal(growthState.progress.starterPackGranted, true);
  assert.equal(
    growthState.accessGrants.some((grant) => grant.pack.key === "starter-world-basics"),
    true,
  );

  const packListResponse = await fetch(`${baseUrl}/api/v1/packs?q=world`, {
    headers: { cookie },
  });
  assert.equal(packListResponse.status, 200);
  const packList = (await packListResponse.json()) as PackListResponse;
  assert.ok(packList.packs.some((pack) => pack.slug === "flag-foundations"));
  assert.equal(
    packList.packs.find((pack) => pack.key === "starter-world-basics")?.accessStatus,
    "unlocked",
  );

  const lockedPackDrawResponse = await fetch(
    `${baseUrl}/api/v1/packs/growth-nordic-crosses/draw`,
    { headers: { cookie } },
  );
  assert.equal(lockedPackDrawResponse.status, 403);

  const packDetailResponse = await fetch(
    `${baseUrl}/api/v1/packs/starter-world-basics`,
    { headers: { cookie } },
  );
  assert.equal(packDetailResponse.status, 200);
  const packDetail = (await packDetailResponse.json()) as PackDetailResponse;
  assert.equal(packDetail.pack.accessStatus, "unlocked");
  assert.equal(packDetail.pack.progress.stickerCount, 0);

  const packPuzzleResponse = await fetch(
    `${baseUrl}/api/v1/packs/starter-world-basics/draw?position=1`,
    { headers: { cookie } },
  );
  assert.equal(packPuzzleResponse.status, 200);
  const packPuzzle = (await packPuzzleResponse.json()) as PuzzleResponse;
  assert.equal(packPuzzle.puzzle.mode, "pack");
  assert.equal(packPuzzle.puzzle.packKey, "starter-world-basics");
  assert.match(packPuzzle.puzzle.packContentVersion ?? "", /^pack-content-v[1-9][0-9]*$/);
  const packDraw = await submit(packPuzzle.puzzle, "pack");
  assert.equal(packDraw.result.packKey, "starter-world-basics");
  assert.equal(packDraw.result.packContentVersion, packPuzzle.puzzle.packContentVersion);
  assert.equal(packDraw.packProgress?.playedCount, 1);

  const packFlag = findFlag(packPuzzle.puzzle.flagCode);
  assert.ok(packFlag);
  const packBuildResponse = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      mode: "pack",
      puzzleId: packPuzzle.puzzle.id,
      clientRunId: crypto.randomUUID(),
    }),
  });
  assert.equal(packBuildResponse.status, 201);
  let packBuild = (await packBuildResponse.json()) as BuildRunResponse;
  assert.equal(packBuild.run.packContentVersion, packPuzzle.puzzle.packContentVersion);
  const packBuildAttemptResponse = await fetch(
    `${baseUrl}/api/v1/build/runs/${packBuild.run.id}/attempts`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({
        clientAttemptId: crypto.randomUUID(),
        templateId: buildTemplateForPattern(packFlag.pattern),
        colorsByRegion: targetBuildColors(packFlag.pattern),
      }),
    },
  );
  assert.equal(packBuildAttemptResponse.status, 200);
  packBuild = (await packBuildAttemptResponse.json()) as BuildRunResponse;
  assert.equal(packBuild.run.status, "won");
  assert.equal(packBuild.run.packProgress?.stickerCount, 1);

  const rejectedClaim = await fetch(
    `${baseUrl}/api/v1/growth/claims/00000000-0000-4000-8000-000000000000`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
      body: JSON.stringify({ packKey: "growth-nordic-crosses" }),
    },
  );
  assert.equal(rejectedClaim.status, 403);

  const rejectedProfileResponse = await fetch(`${baseUrl}/api/v1/rankings/daily/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ displayName: "Browser Player", visible: true }),
  });
  assert.equal(rejectedProfileResponse.status, 403);
  assertPrivateNoStore(rejectedProfileResponse);
  assert.equal(rejectedProfileResponse.headers.get("referrer-policy"), "no-referrer");

  const profileResponse = await fetch(`${baseUrl}/api/v1/rankings/daily/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ displayName: "Browser Player", visible: true }),
  });
  assert.equal(profileResponse.status, 200);
  assertPrivateNoStore(profileResponse);
  assert.equal(profileResponse.headers.get("referrer-policy"), "no-referrer");
  const profile = (await profileResponse.json()) as DailyRankingProfileResponse;
  assert.deepEqual(profile.profile, { displayName: "Browser Player", visible: true });

  const rankingResponse = await fetch(`${baseUrl}/api/v1/rankings/daily?period=today`, {
    headers: { cookie },
  });
  assert.equal(rankingResponse.status, 200);
  assertPrivateNoStore(rankingResponse);
  assert.equal(rankingResponse.headers.get("referrer-policy"), "no-referrer");
  const ranking = (await rankingResponse.json()) as DailyRankingResponse;
  assert.equal(ranking.locked, false);
  assert.equal(ranking.puzzle?.country, daily.puzzle.country);
  assert.equal(ranking.viewer.publicRank, 1);
  assert.equal(ranking.entries[0]?.displayName, "Browser Player");
  assert.match(ranking.nextDailyAt, /T00:00:00\.000Z$/);
  assert.doesNotMatch(JSON.stringify(ranking), /vexle_session|session_id/i);

  const unfinishedPublicResponse = await fetch(`${baseUrl}/api/v1/rankings/daily`);
  assert.equal(unfinishedPublicResponse.status, 200);
  assertPrivateNoStore(unfinishedPublicResponse);
  const unfinishedPublicRanking = (await unfinishedPublicResponse.json()) as DailyRankingResponse;
  assert.equal(unfinishedPublicRanking.locked, false);
  assert.equal(unfinishedPublicRanking.puzzle, null);
  assert.equal(unfinishedPublicRanking.viewer.completedToday, false);
  assert.equal(unfinishedPublicRanking.viewer.privatePosition, null);
  assert.equal(unfinishedPublicRanking.viewer.score, null);
  assert.equal(unfinishedPublicRanking.entries[0]?.displayName, "Browser Player");
  assert.equal(unfinishedPublicRanking.entries[0]?.points, first.result.score);

  const privateRecallRankingResponse = await fetch(
    `${baseUrl}/api/v1/rankings/recall?period=today`,
    { headers: { cookie } },
  );
  assert.equal(privateRecallRankingResponse.status, 200);
  assert.match(privateRecallRankingResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  const privateRecallRanking = (await privateRecallRankingResponse.json()) as RecallRankingResponse;
  assert.equal(privateRecallRanking.locked, false);
  assert.equal(privateRecallRanking.participantCount, 1);
  assert.equal(privateRecallRanking.publicEntryCount, 0);
  assert.deepEqual(privateRecallRanking.entries, []);
  assert.equal(privateRecallRanking.viewer.completedToday, true);
  assert.equal(privateRecallRanking.viewer.privatePosition, 1);
  assert.equal(privateRecallRanking.viewer.points, 450);
  assert.equal(privateRecallRanking.viewer.recallRank, "Photographic Memory");

  const rejectedRecallProfileResponse = await fetch(
    `${baseUrl}/api/v1/rankings/recall/profile`,
    {
      method: "PATCH",
      headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
      body: JSON.stringify({ displayName: "Browser Player", visible: true }),
    },
  );
  assert.equal(rejectedRecallProfileResponse.status, 403);

  const recallProfileResponse = await fetch(`${baseUrl}/api/v1/rankings/recall/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ displayName: "Browser Player", visible: true }),
  });
  assert.equal(recallProfileResponse.status, 200);
  assert.match(recallProfileResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  const recallProfile = (await recallProfileResponse.json()) as RecallRankingProfileResponse;
  assert.deepEqual(recallProfile.profile, { displayName: "Browser Player", visible: true });

  const publicRecallRankingResponse = await fetch(
    `${baseUrl}/api/v1/rankings/recall?period=today`,
    { headers: { cookie } },
  );
  assert.equal(publicRecallRankingResponse.status, 200);
  const publicRecallRanking = (await publicRecallRankingResponse.json()) as RecallRankingResponse;
  assert.equal(publicRecallRanking.locked, false);
  assert.equal(publicRecallRanking.publicEntryCount, 1);
  assert.equal(publicRecallRanking.viewer.publicRank, 1);
  assert.equal(publicRecallRanking.entries[0]?.displayName, "Browser Player");
  assert.equal(publicRecallRanking.entries[0]?.points, 450);
  assert.equal(publicRecallRanking.entries[0]?.recallRank, "Photographic Memory");
  const recallRankingKeys = deepObjectKeys(publicRecallRanking);
  for (const restrictedKey of [
    "sessionId",
    "session_id",
    "runId",
    "run_id",
    "roundId",
    "round_id",
    "answers",
    "responseMs",
    "totalResponseMs",
  ]) {
    assert.equal(recallRankingKeys.has(restrictedKey), false);
  }

  const leaveRecallRankingResponse = await fetch(`${baseUrl}/api/v1/rankings/recall/profile`, {
    method: "PATCH",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ visible: false }),
  });
  assert.equal(leaveRecallRankingResponse.status, 200);
  const leftRecallRanking = (await leaveRecallRankingResponse.json()) as RecallRankingProfileResponse;
  assert.deepEqual(leftRecallRanking.profile, { displayName: "Browser Player", visible: false });

  const privateAgainRecallRanking = (await fetch(
    `${baseUrl}/api/v1/rankings/recall?period=today`,
    { headers: { cookie } },
  ).then((response) => response.json())) as RecallRankingResponse;
  assert.equal(privateAgainRecallRanking.locked, false);
  assert.equal(privateAgainRecallRanking.viewer.privatePosition, 1);
  assert.equal(privateAgainRecallRanking.viewer.visible, false);
  assert.equal(privateAgainRecallRanking.publicEntryCount, 0);
  assert.deepEqual(privateAgainRecallRanking.entries, []);

  const drawRankingAfterRecallOptOut = (await fetch(
    `${baseUrl}/api/v1/rankings/daily?period=today`,
    { headers: { cookie } },
  ).then((response) => response.json())) as DailyRankingResponse;
  assert.equal(drawRankingAfterRecallOptOut.viewer.visible, true);
  assert.equal(drawRankingAfterRecallOptOut.viewer.publicRank, 1);
  assert.equal(drawRankingAfterRecallOptOut.entries[0]?.displayName, "Browser Player");

  const sevenDayRankingResponse = await fetch(`${baseUrl}/api/v1/rankings/daily?period=7-days`, {
    headers: { cookie },
  });
  assert.equal(sevenDayRankingResponse.status, 400);
  assertPrivateNoStore(sevenDayRankingResponse);
  assert.equal(sevenDayRankingResponse.headers.get("referrer-policy"), "no-referrer");

  const invalidRankingResponse = await fetch(`${baseUrl}/api/v1/rankings/daily?period=month`, {
    headers: { cookie },
  });
  assert.equal(invalidRankingResponse.status, 400);
  assertPrivateNoStore(invalidRankingResponse);
  assert.equal(invalidRankingResponse.headers.get("referrer-policy"), "no-referrer");

  const rejectedShare = await fetch(`${baseUrl}/api/v1/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ resultId: first.result.id }),
  });
  assert.equal(rejectedShare.status, 403);

  const createdShareResponse = await fetch(`${baseUrl}/api/v1/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ resultId: first.result.id }),
  });
  assert.equal(createdShareResponse.status, 201);
  const createdShare = (await createdShareResponse.json()) as CreateResultShareResponse;
  assert.match(createdShare.share.url, new RegExp(`^${baseUrl.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/share/`));
  const shareToken = new URL(createdShare.share.url).pathname.split("/").at(-1) ?? "";
  const publicShareResponse = await fetch(`${baseUrl}/api/v1/shares/${shareToken}`);
  assert.equal(publicShareResponse.status, 200);
  const publicShare = (await publicShareResponse.json()) as PublicResultShareResponse;
  assert.equal(publicShare.share.score, first.result.score);
  assert.equal(publicShare.share.mode, "daily");
  assert.doesNotMatch(JSON.stringify(publicShare), /drawingTimeline|drawing-timeline-v1/);

  const publicPageResponse = await fetch(createdShare.share.url);
  assert.equal(publicPageResponse.status, 200);
  assert.match(await publicPageResponse.text(), /noindex/i);

  const restored = (await fetch(`${baseUrl}/api/v1/puzzles/daily`, { headers: { cookie } }).then((response) =>
    response.json(),
  )) as PuzzleResponse;
  assert.equal(restored.completed, true);
  assert.match(restored.result?.drawingDataUrl ?? "", /^data:image\/png;base64,/);
  assert.deepEqual(restored.result?.scoreBreakdown, first.result.scoreBreakdown);
  assert.deepEqual(restored.result?.drawingTimeline, drawingTimeline);
  assert.equal(restored.dailyInsights?.personalBest, first.result.score);

  const practice = (await fetch(
    `${baseUrl}/api/v1/puzzles/practice?exclude=${daily.puzzle.flagCode}`,
    { headers: { cookie } },
  ).then((response) => response.json())) as PuzzleResponse;
  assert.notEqual(practice.puzzle.flagCode, daily.puzzle.flagCode);

  const hintResponse = await fetch(
    `${baseUrl}/api/v1/puzzles/practice/hint?puzzleId=${encodeURIComponent(practice.puzzle.id)}`,
    { headers: { cookie } },
  );
  assert.equal(hintResponse.status, 200);
  const hint = (await hintResponse.json()) as PracticeHintResponse;
  assert.equal(hint.puzzleId, practice.puzzle.id);
  assert.doesNotMatch(JSON.stringify(hint), /#[0-9a-f]{6}/i);

  const dailyHintResponse = await fetch(
    `${baseUrl}/api/v1/puzzles/practice/hint?puzzleId=${encodeURIComponent(daily.puzzle.id)}`,
    { headers: { cookie } },
  );
  assert.equal(dailyHintResponse.status, 400);

  const rejectedSkip = await fetch(`${baseUrl}/api/v1/puzzles/practice/skip`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ puzzleId: practice.puzzle.id }),
  });
  assert.equal(rejectedSkip.status, 403);

  const invalidSkip = await fetch(`${baseUrl}/api/v1/puzzles/practice/skip`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ puzzleId: daily.puzzle.id }),
  });
  assert.equal(invalidSkip.status, 400);

  const skipResponse = await fetch(`${baseUrl}/api/v1/puzzles/practice/skip`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ puzzleId: practice.puzzle.id }),
  });
  assert.equal(skipResponse.status, 200);
  const skippedTo = (await skipResponse.json()) as PuzzleResponse;
  assert.notEqual(skippedTo.puzzle.flagCode, practice.puzzle.flagCode);
  assert.equal(skippedTo.stats.practiceCount, 0);
  assert.equal(skippedTo.stats.streak, 1);

  await submit(skippedTo.puzzle, "practice");

  const growthBeforeStatsRead = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;

  const statsResponse = await fetch(`${baseUrl}/api/v1/stats/me`, { headers: { cookie } });
  assert.equal(statsResponse.status, 200);
  assert.match(statsResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.equal(statsResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(statsResponse.headers.get("vary") ?? "", /cookie/i);
  const stats = (await statsResponse.json()) as StatsResponse;
  assert.equal(stats.stats.playedDaily, 1);
  assert.equal(stats.stats.practiceCount, 1);
  assert.equal(stats.stats.streak, 1);
  assert.equal(stats.dashboard.activeMode, "all");
  assert.equal(stats.dashboard.overview.drawn, 3);
  assert.equal(stats.dashboard.recent30Days.length, 30);
  assert.equal(stats.dashboard.recent30Days.at(-1)?.plays, 3);
  assert.equal(stats.dashboard.longTerm.rulesVersion, "long-term-trends-v1");
  assert.equal(stats.dashboard.longTerm.family, "draw");
  assert.equal(stats.dashboard.longTerm.scope, "all");
  assert.equal(stats.dashboard.longTerm.months.length, 12);
  assert.deepEqual(
    stats.dashboard.modes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 3 },
      { key: "daily", count: 1 },
      { key: "practice", count: 1 },
      { key: "recall", count: 1 },
      { key: "build", count: 2 },
      { key: "packs", count: 1 },
      { key: "archive", count: 0 },
    ],
  );

  const recallStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=recall&recallMode=all`,
    { headers: { cookie } },
  );
  assert.equal(recallStatsResponse.status, 200);
  assert.match(recallStatsResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.equal(recallStatsResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(recallStatsResponse.headers.get("vary") ?? "", /cookie/i);
  const recallStats = (await recallStatsResponse.json()) as RecallStatsResponse;
  assert.equal(recallStats.dashboard.kind, "recall");
  assert.equal(recallStats.dashboard.activeMode, "recall");
  assert.equal(recallStats.dashboard.activeRecallMode, "all");
  assert.deepEqual(recallStats.dashboard.scoreScale, {
    min: 0,
    max: 450,
    unit: "points",
    rulesVersion: "recall-v1",
  });
  assert.equal(recallStats.dashboard.overview.completedRuns, 1);
  assert.equal(recallStats.dashboard.overview.bestPoints, 450);
  assert.equal(recallStats.dashboard.overview.averagePoints, 450);
  assert.equal(recallStats.dashboard.overview.bestRank, "Photographic Memory");
  assert.equal(recallStats.dashboard.longTerm.rulesVersion, "long-term-trends-v1");
  assert.equal(recallStats.dashboard.longTerm.family, "recall");
  assert.equal(recallStats.dashboard.longTerm.scope, "all");
  assert.equal(recallStats.dashboard.longTerm.months.length, 12);
  assert.deepEqual(
    recallStats.dashboard.recallModes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 1 },
      { key: "daily", count: 1 },
      { key: "practice", count: 0 },
      { key: "packs", count: 0 },
      { key: "archive", count: 0 },
    ],
  );
  const recallPointValues = [
    recallStats.dashboard.overview.bestPoints,
    recallStats.dashboard.overview.averagePoints,
    ...recallStats.dashboard.periods.map((period) => period.averagePoints),
    ...recallStats.dashboard.recent30Days.flatMap((day) => [day.bestPoints, day.averagePoints]),
    ...recallStats.dashboard.rankDistribution.flatMap((tier) => [tier.minimumPoints, tier.maximumPoints]),
  ].filter((value): value is number => value !== null);
  assert.ok(recallPointValues.every((value) => Number.isInteger(value) && value >= 0 && value <= 450));
  const recallStatsKeys = deepObjectKeys(recallStats);
  for (const restrictedKey of [
    "id",
    "sessionId",
    "session_id",
    "runId",
    "run_id",
    "roundId",
    "round_id",
    "country",
    "flagCode",
    "answers",
    "colorsByRegion",
    "responseMs",
    "totalResponseMs",
    "growth",
    "growthAward",
    "pendingClaims",
    "accessGrants",
    "reward",
  ]) {
    assert.equal(recallStatsKeys.has(restrictedKey), false);
  }

  const buildStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=build&buildMode=all`,
    { headers: { cookie } },
  );
  assert.equal(buildStatsResponse.status, 200);
  assert.match(buildStatsResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.equal(buildStatsResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(buildStatsResponse.headers.get("vary") ?? "", /cookie/i);
  const buildStats = (await buildStatsResponse.json()) as BuildStatsResponse;
  assert.equal(buildStats.dashboard.kind, "build");
  assert.equal(buildStats.dashboard.activeMode, "build");
  assert.equal(buildStats.dashboard.activeBuildMode, "all");
  assert.deepEqual(buildStats.dashboard.scoreScale, {
    attemptsMin: 1,
    attemptsMax: 6,
    scoreMin: 0,
    scoreMax: 100,
    rulesVersion: "classic-build-v1",
  });
  assert.equal(buildStats.dashboard.overview.completedRuns, 2);
  assert.equal(buildStats.dashboard.overview.wins, 1);
  assert.equal(buildStats.dashboard.overview.winRate, 50);
  assert.equal(buildStats.dashboard.overview.averageAttempts, 3.5);
  assert.equal(buildStats.dashboard.overview.firstTryWins, 1);
  assert.equal(buildStats.dashboard.longTerm.rulesVersion, "long-term-trends-v1");
  assert.equal(buildStats.dashboard.longTerm.family, "build");
  assert.equal(buildStats.dashboard.longTerm.scope, "all");
  assert.equal(buildStats.dashboard.longTerm.months.length, 12);
  assert.deepEqual(
    buildStats.dashboard.buildModes.map(({ key, count }) => ({ key, count })),
    [
      { key: "all", count: 2 },
      { key: "daily", count: 1 },
      { key: "practice", count: 0 },
      { key: "packs", count: 1 },
      { key: "archive", count: 0 },
    ],
  );
  assert.equal(
    buildStats.dashboard.attemptDistribution.reduce((sum, entry) => sum + entry.count, 0),
    2,
  );
  const buildStatsKeys = deepObjectKeys(buildStats);
  for (const restrictedKey of [
    "id",
    "sessionId",
    "session_id",
    "runId",
    "run_id",
    "country",
    "flagCode",
    "templateId",
    "colorsByRegion",
    "canonicalAssetHash",
    "growth",
    "growthAward",
    "accessGrants",
  ]) {
    assert.equal(buildStatsKeys.has(restrictedKey), false);
  }

  const buildHistoryResponse = await fetch(
    `${baseUrl}/api/v1/stats/build/history?mode=all&limit=8`,
    { headers: { cookie } },
  );
  assert.equal(buildHistoryResponse.status, 200);
  assert.match(buildHistoryResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(buildHistoryResponse.headers.get("vary") ?? "", /cookie/i);
  const buildHistory = (await buildHistoryResponse.json()) as BuildStatsHistoryResponse;
  assert.equal(buildHistory.history.length, 2);
  assert.equal(buildHistory.pagination.total, 2);
  assert.equal(buildHistory.pagination.nextCursor, null);
  assert.equal(buildHistory.history.some((item) => item.mode === "daily" && item.status === "failed"), true);
  assert.equal(buildHistory.history.some((item) => item.mode === "pack" && item.status === "won"), true);
  const historyKeys = deepObjectKeys(buildHistory);
  for (const restrictedKey of [
    "id",
    "sessionId",
    "session_id",
    "runId",
    "run_id",
    "templateId",
    "colorsByRegion",
    "canonicalAssetHash",
    "growth",
    "growthAward",
  ]) {
    assert.equal(historyKeys.has(restrictedKey), false);
  }
  const growthAfterBuildStats = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  assert.deepEqual(growthAfterBuildStats.progress, growthBeforeStatsRead.progress);
  assert.deepEqual(growthAfterBuildStats.accessGrants, growthBeforeStatsRead.accessGrants);

  const recallAnalysisResponse = await fetch(
    `${baseUrl}/api/v1/stats/recall/analysis?mode=all&limit=8`,
    { headers: { cookie } },
  );
  assert.equal(recallAnalysisResponse.status, 200);
  assert.match(recallAnalysisResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(recallAnalysisResponse.headers.get("vary") ?? "", /cookie/i);
  const recallAnalysis = (await recallAnalysisResponse.json()) as RecallAnalysisResponse;
  assert.equal(recallAnalysis.privacy, "private");
  assert.equal(recallAnalysis.activeRecallMode, "all");
  assert.equal(recallAnalysis.summary.analyzedRuns, 1);
  assert.equal(recallAnalysis.summary.analyzedRounds, 3);
  assert.equal(recallAnalysis.summary.excludedRuns, 0);
  assert.equal(recallAnalysis.history.length, 1);
  assert.equal(recallAnalysis.history[0]?.rounds.length, 3);
  assert.equal(Boolean(recallAnalysis.history[0]?.rounds[0]?.country), true);
  assert.equal(Number.isInteger(recallAnalysis.history[0]?.rounds[0]?.responseMs), true);
  assert.equal(recallAnalysis.pagination.nextCursor, null);
  const recallAnalysisKeys = deepObjectKeys(recallAnalysis);
  for (const restrictedKey of [
    "id",
    "runId",
    "run_id",
    "sessionId",
    "session_id",
    "selectedTemplateId",
    "selected_template_id",
    "templateChoices",
    "template_choices",
    "colorsByRegion",
    "colors_by_region",
    "flagModelVersion",
    "flag_model_version",
    "canonicalAssetHash",
    "canonical_asset_hash",
    "growth",
    "growthAward",
    "pendingClaims",
    "accessGrants",
    "archiveKeys",
  ]) {
    assert.equal(recallAnalysisKeys.has(restrictedKey), false);
  }
  assert.equal(JSON.stringify(recallAnalysis).includes(recallRunId), false);

  const isolatedRecallAnalysisResponse = await fetch(
    `${baseUrl}/api/v1/stats/recall/analysis?mode=all`,
  );
  assert.equal(isolatedRecallAnalysisResponse.status, 200);
  assert.equal(
    ((await isolatedRecallAnalysisResponse.json()) as RecallAnalysisResponse).summary.analyzedRuns,
    0,
  );

  const invalidRecallAnalysisFilters = await fetch(
    `${baseUrl}/api/v1/stats/recall/analysis?mode=legacy`,
    { headers: { cookie } },
  );
  assert.equal(invalidRecallAnalysisFilters.status, 400);
  assert.match(invalidRecallAnalysisFilters.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(invalidRecallAnalysisFilters.headers.get("vary") ?? "", /cookie/i);
  assert.equal(
    (await invalidRecallAnalysisFilters.json()).error.code,
    "INVALID_RECALL_ANALYSIS_FILTERS",
  );
  const invalidRecallAnalysisCursor = await fetch(
    `${baseUrl}/api/v1/stats/recall/analysis?mode=all&cursor=aaaaaaaaaaaaaaaaaaaa`,
    { headers: { cookie } },
  );
  assert.equal(invalidRecallAnalysisCursor.status, 400);
  assert.match(invalidRecallAnalysisCursor.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(invalidRecallAnalysisCursor.headers.get("vary") ?? "", /cookie/i);
  assert.equal(
    (await invalidRecallAnalysisCursor.json()).error.code,
    "INVALID_RECALL_ANALYSIS_CURSOR",
  );

  const invalidRecallStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=recall&recallMode=legacy`,
    { headers: { cookie } },
  );
  assert.equal(invalidRecallStatsResponse.status, 400);
  assert.equal((await invalidRecallStatsResponse.json()).error.code, "INVALID_RECALL_STATS_MODE");

  const inapplicableRecallStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=daily&recallMode=all`,
    { headers: { cookie } },
  );
  assert.equal(inapplicableRecallStatsResponse.status, 400);
  assert.equal(
    (await inapplicableRecallStatsResponse.json()).error.code,
    "RECALL_STATS_MODE_NOT_APPLICABLE",
  );

  const invalidBuildStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=build&buildMode=legacy`,
    { headers: { cookie } },
  );
  assert.equal(invalidBuildStatsResponse.status, 400);
  assert.match(invalidBuildStatsResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(invalidBuildStatsResponse.headers.get("vary") ?? "", /cookie/i);
  assert.equal((await invalidBuildStatsResponse.json()).error.code, "INVALID_BUILD_STATS_MODE");

  const inapplicableBuildStatsResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=daily&buildMode=all`,
    { headers: { cookie } },
  );
  assert.equal(inapplicableBuildStatsResponse.status, 400);
  assert.equal((await inapplicableBuildStatsResponse.json()).error.code, "BUILD_STATS_MODE_NOT_APPLICABLE");

  const conflictingStatsScopeResponse = await fetch(
    `${baseUrl}/api/v1/stats/me?mode=build&recallMode=all&buildMode=all`,
    { headers: { cookie } },
  );
  assert.equal(conflictingStatsScopeResponse.status, 400);
  assert.equal((await conflictingStatsScopeResponse.json()).error.code, "STATS_SCOPE_CONFLICT");

  const invalidBuildHistoryResponse = await fetch(
    `${baseUrl}/api/v1/stats/build/history?mode=legacy`,
    { headers: { cookie } },
  );
  assert.equal(invalidBuildHistoryResponse.status, 400);
  assert.match(invalidBuildHistoryResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(invalidBuildHistoryResponse.headers.get("vary") ?? "", /cookie/i);
  assert.equal((await invalidBuildHistoryResponse.json()).error.code, "INVALID_BUILD_STATS_FILTERS");

  const dailyStatsResponse = await fetch(`${baseUrl}/api/v1/stats/me?mode=daily`, {
    headers: { cookie },
  });
  assert.equal(dailyStatsResponse.status, 200);
  const dailyStats = (await dailyStatsResponse.json()) as StatsResponse;
  assert.equal(dailyStats.dashboard.activeMode, "daily");
  assert.equal(dailyStats.dashboard.overview.drawn, 1);

  const invalidStatsResponse = await fetch(`${baseUrl}/api/v1/stats/me?mode=invalid`, {
    headers: { cookie },
  });
  assert.equal(invalidStatsResponse.status, 400);

  const statsPageResponse = await fetch(`${baseUrl}/stats/`, { headers: { cookie } });
  assert.equal(statsPageResponse.status, 200);
  const statsPageHtml = await statsPageResponse.text();
  assert.match(statsPageHtml, /A clear record of what you remember/);
  assert.match(statsPageHtml, /noindex/i);

  const homeRankingResponse = await fetch(`${baseUrl}/`, { headers: { cookie } });
  assert.equal(homeRankingResponse.status, 200);
  const homeRankingHtml = await homeRankingResponse.text();
  assert.match(homeRankingHtml, /id="daily-ranking"/);
  assert.match(homeRankingHtml, /Today&#x27;s Top 100/);
  assert.equal((homeRankingHtml.match(/<h1(?:\s|>)/g) ?? []).length, 1);

  const legacyRankingPageResponse = await fetch(`${baseUrl}/rankings/daily`, {
    headers: { cookie },
    redirect: "manual",
  });
  assert.equal(legacyRankingPageResponse.status, 404);
  assertPrivateNoStore(legacyRankingPageResponse);
  assert.equal(legacyRankingPageResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(legacyRankingPageResponse.headers.get("x-robots-tag") ?? "", /noindex/i);
  assert.equal(legacyRankingPageResponse.headers.get("location"), null);

  const recallRankingPageResponse = await fetch(`${baseUrl}/rankings/recall/`, {
    headers: { cookie },
  });
  assert.equal(recallRankingPageResponse.status, 200);
  const recallRankingPageHtml = await recallRankingPageResponse.text();
  assert.match(recallRankingPageHtml, /Compare what memory kept/);
  assert.match(recallRankingPageHtml, /noindex/i);

  const packsPageResponse = await fetch(`${baseUrl}/packs/`, { headers: { cookie } });
  assert.equal(packsPageResponse.status, 200);
  const packsPageHtml = await packsPageResponse.text();
  assert.match(packsPageHtml, /Flag Packs turn practice into a collection/);
  assert.match(packsPageHtml, /rel="canonical" href="https:\/\/vexle\.net\/packs\/"/);

  const packPageResponse = await fetch(`${baseUrl}/packs/starter-world-basics/`, {
    headers: { cookie },
  });
  assert.equal(packPageResponse.status, 200);
  const packPageHtml = await packPageResponse.text();
  assert.match(packPageHtml, /World Basics/);
  assert.match(packPageHtml, /Draw, Recall and Build/);

  const archivePageResponse = await fetch(`${baseUrl}/archive/`, { headers: { cookie } });
  assert.equal(archivePageResponse.status, 200);
  const archivePageHtml = await archivePageResponse.text();
  assert.match(archivePageHtml, /Return to a Daily you missed/);
  assert.match(archivePageHtml, /Jump to the memory you want/);
  assert.match(archivePageHtml, /Unlocked country or date/);
  assert.match(archivePageHtml, /noindex/i);

  const archiveBeforeResponse = await fetch(`${baseUrl}/api/v1/archive`, {
    headers: { cookie },
  });
  assert.equal(archiveBeforeResponse.status, 200);
  assert.match(archiveBeforeResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(archiveBeforeResponse.headers.get("vary") ?? "", /cookie/i);
  assert.equal(archiveBeforeResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(archiveBeforeResponse.headers.get("x-robots-tag") ?? "", /noindex/i);
  const archiveBefore = (await archiveBeforeResponse.json()) as ArchiveListResponse;
  assert.ok(archiveBefore.archiveKeys >= 1);
  assert.equal(archiveBefore.rulesVersion, "archive-discovery-v1");
  assert.equal(archiveBefore.history.length, 30);
  assert.equal(archiveBefore.featured.length, 3);
  assert.ok(archiveBefore.pagination.nextCursor);
  assert.ok(archiveBefore.history.every((day) => day.country === null && day.flagCode === null));
  const invalidArchiveQuery = await fetch(`${baseUrl}/api/v1/archive?unknown=1`, {
    headers: { cookie },
  });
  assert.equal(invalidArchiveQuery.status, 400);
  assert.equal((await invalidArchiveQuery.json()).error.code, "INVALID_ARCHIVE_FILTERS");
  assert.equal(invalidArchiveQuery.headers.get("referrer-policy"), "no-referrer");
  const duplicateArchiveQuery = await fetch(`${baseUrl}/api/v1/archive?q=2026&q=2025`, {
    headers: { cookie },
  });
  assert.equal(duplicateArchiveQuery.status, 400);
  const tamperedArchiveCursor = `${archiveBefore.pagination.nextCursor!.slice(0, -1)}x`;
  const invalidArchiveCursor = await fetch(
    `${baseUrl}/api/v1/archive?cursor=${encodeURIComponent(tamperedArchiveCursor)}`,
    { headers: { cookie } },
  );
  assert.equal(invalidArchiveCursor.status, 400);
  assert.equal((await invalidArchiveCursor.json()).error.code, "INVALID_ARCHIVE_CURSOR");
  const historicalDate = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  const archiveRequestId = randomUUID();
  const rejectedArchiveUnlock = await fetch(`${baseUrl}/api/v1/archive/unlocks`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({ dateKey: historicalDate, requestId: archiveRequestId }),
  });
  assert.equal(rejectedArchiveUnlock.status, 403);

  const unlockArchive = async () => fetch(`${baseUrl}/api/v1/archive/unlocks`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ dateKey: historicalDate, requestId: archiveRequestId }),
  });
  const archiveUnlockResponse = await unlockArchive();
  assert.equal(archiveUnlockResponse.status, 201);
  const archiveUnlock = (await archiveUnlockResponse.json()) as ArchiveUnlockResponse;
  assert.equal(archiveUnlock.deduplicated, false);
  const staleArchivePage = await fetch(
    `${baseUrl}/api/v1/archive?cursor=${encodeURIComponent(archiveBefore.pagination.nextCursor!)}`,
    { headers: { cookie } },
  );
  assert.equal(staleArchivePage.status, 409);
  assert.equal((await staleArchivePage.json()).error.code, "ARCHIVE_CURSOR_STALE");
  const revealedArchiveSearch = (await fetch(
    `${baseUrl}/api/v1/archive?q=${encodeURIComponent(archiveUnlock.unlock.country ?? "")}`,
    { headers: { cookie } },
  ).then((response) => response.json())) as ArchiveListResponse;
  assert.equal(revealedArchiveSearch.filters.total, 1);
  assert.equal(revealedArchiveSearch.history[0]?.dateKey, historicalDate);
  assert.equal(revealedArchiveSearch.history[0]?.country, archiveUnlock.unlock.country);
  const archiveRetryResponse = await unlockArchive();
  assert.equal(archiveRetryResponse.status, 200);
  assert.equal(((await archiveRetryResponse.json()) as ArchiveUnlockResponse).deduplicated, true);

  const archivePuzzleResponse = await fetch(`${baseUrl}/api/v1/archive/${historicalDate}`, {
    headers: { cookie },
  });
  assert.equal(archivePuzzleResponse.status, 200);
  const archivePuzzle = (await archivePuzzleResponse.json()) as PuzzleResponse;
  assert.equal(archivePuzzle.puzzle.mode, "archive");
  const postArchive = async () => fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: archivePuzzle.puzzle.id,
      mode: "archive",
      drawingDataUrl,
      drawingTimeline,
    }),
  });
  const archiveResultResponse = await postArchive();
  assert.equal(archiveResultResponse.status, 201);
  const archiveResult = (await archiveResultResponse.json()) as ResultResponse;
  assert.equal(archiveResult.result.mode, "archive");
  assert.equal(archiveResult.result.dateKey, historicalDate);
  assert.equal(archiveResult.growthAward, null);
  assert.equal(archiveResult.dailyInsights, null);
  const completedArchiveSearch = (await fetch(
    `${baseUrl}/api/v1/archive?status=completed&q=${encodeURIComponent(archiveUnlock.unlock.country ?? "")}`,
    { headers: { cookie } },
  ).then((response) => response.json())) as ArchiveListResponse;
  assert.equal(completedArchiveSearch.filters.total, 1);
  assert.equal(completedArchiveSearch.history[0]?.status, "completed");
  const archiveDuplicateResponse = await postArchive();
  assert.equal(archiveDuplicateResponse.status, 201);
  assert.equal(((await archiveDuplicateResponse.json()) as ResultResponse).deduplicated, true);

  const growthBeforeArchiveBuild = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  const archiveBuildStateResponse = await fetch(
    `${baseUrl}/api/v1/build/archive/${historicalDate}`,
    { headers: { cookie } },
  );
  assert.equal(archiveBuildStateResponse.status, 200);
  assertPrivateNoStore(archiveBuildStateResponse);
  assert.equal(archiveBuildStateResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(archiveBuildStateResponse.headers.get("x-robots-tag") ?? "", /noindex/i);
  const archiveBuildState = (await archiveBuildStateResponse.json()) as ArchiveBuildStateResponse;
  assert.equal(archiveBuildState.run, null);
  assert.equal(archiveBuildState.dateKey, historicalDate);

  const rejectedArchiveBuild = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: "https://attacker.example" },
    body: JSON.stringify({
      mode: "archive",
      archiveDateKey: historicalDate,
      clientRunId: randomUUID(),
    }),
  });
  assert.equal(rejectedArchiveBuild.status, 403);

  const archiveBuildRequest = {
    mode: "archive",
    archiveDateKey: historicalDate,
    clientRunId: randomUUID(),
  } as const;
  const archiveBuildCreateResponse = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify(archiveBuildRequest),
  });
  assert.equal(archiveBuildCreateResponse.status, 201);
  const archiveBuildCreate = (await archiveBuildCreateResponse.json()) as BuildRunResponse;
  assert.equal(archiveBuildCreate.run.mode, "archive");
  assert.equal(archiveBuildCreate.run.dateKey, historicalDate);
  assert.equal(archiveBuildCreate.run.answer, null);

  const archiveBuildFlag = findFlag(archiveBuildState.puzzle.flagCode);
  assert.ok(archiveBuildFlag);
  const archiveBuildAttemptResponse = await fetch(
    `${baseUrl}/api/v1/build/runs/${archiveBuildCreate.run.id}/attempts`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({
        clientAttemptId: randomUUID(),
        templateId: buildTemplateForPattern(archiveBuildFlag.pattern),
        colorsByRegion: targetBuildColors(archiveBuildFlag.pattern),
      }),
    },
  );
  assert.equal(archiveBuildAttemptResponse.status, 200);
  const archiveBuildComplete = (await archiveBuildAttemptResponse.json()) as BuildRunResponse;
  assert.equal(archiveBuildComplete.run.status, "won");
  assert.equal(archiveBuildComplete.run.growthAward, null);
  assert.equal(archiveBuildComplete.run.packProgress, null);

  const archiveBuildRetryResponse = await fetch(`${baseUrl}/api/v1/build/runs`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ ...archiveBuildRequest, clientRunId: randomUUID() }),
  });
  assert.equal(archiveBuildRetryResponse.status, 200);
  assert.equal(
    ((await archiveBuildRetryResponse.json()) as BuildRunResponse).run.id,
    archiveBuildCreate.run.id,
  );
  const archiveBuildStats = (await fetch(
    `${baseUrl}/api/v1/stats/me?mode=build&buildMode=archive`,
    { headers: { cookie } },
  ).then((response) => response.json())) as BuildStatsResponse;
  assert.equal(archiveBuildStats.dashboard.overview.completedRuns, 1);
  assert.equal(archiveBuildStats.dashboard.activeBuildMode, "archive");
  const growthAfterArchiveBuild = (await fetch(`${baseUrl}/api/v1/growth`, {
    headers: { cookie },
  }).then((response) => response.json())) as GrowthStateResponse;
  assert.deepEqual(growthAfterArchiveBuild.progress, growthBeforeArchiveBuild.progress);
  assert.deepEqual(growthAfterArchiveBuild.pendingClaims, growthBeforeArchiveBuild.pendingClaims);
  assert.deepEqual(growthAfterArchiveBuild.accessGrants, growthBeforeArchiveBuild.accessGrants);

  const archiveAfterBuild = (await fetch(`${baseUrl}/api/v1/archive`, {
    headers: { cookie },
  }).then((response) => response.json())) as ArchiveListResponse;
  assert.equal(
    archiveAfterBuild.history.find((day) => day.dateKey === historicalDate)?.buildStatus,
    "completed",
  );

  const archiveStats = (await fetch(`${baseUrl}/api/v1/stats/me?mode=archive`, {
    headers: { cookie },
  }).then((response) => response.json())) as StatsResponse;
  assert.equal(archiveStats.dashboard.overview.drawn, 1);
  assert.equal(archiveStats.dashboard.overview.currentStreak, 1);

  const archiveShareResponse = await fetch(`${baseUrl}/api/v1/shares`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie, origin: baseUrl },
    body: JSON.stringify({ resultId: archiveResult.result.id }),
  });
  assert.equal(archiveShareResponse.status, 201);
  const archiveShare = (await archiveShareResponse.json()) as CreateResultShareResponse;
  assert.match(archiveShare.share.text, /Vexle Archive/);
  const archiveShareToken = new URL(archiveShare.share.url).pathname.split("/").filter(Boolean).at(-1);
  assert.ok(archiveShareToken);
  const archivePublic = (await fetch(`${baseUrl}/api/v1/shares/${archiveShareToken}`).then(
    (response) => response.json(),
  )) as PublicResultShareResponse;
  assert.equal(archivePublic.share.mode, "archive");
  assert.equal(archivePublic.share.spoilerHidden, false);

  const rejected = await fetch(`${baseUrl}/api/v1/data`, {
    method: "DELETE",
    headers: { cookie, origin: "https://attacker.example" },
  });
  assert.equal(rejected.status, 403);

  const deletionResponse = await fetch(`${baseUrl}/api/v1/data`, {
    method: "DELETE",
    headers: { cookie, origin: baseUrl },
  });
  assert.equal(deletionResponse.status, 200);
  const deletion = (await deletionResponse.json()) as DeleteDataResponse;
  assert.equal(deletion.deletedResults, 4);

  const clearedPack = (await fetch(`${baseUrl}/api/v1/packs/starter-world-basics`, {
    headers: { cookie },
  }).then((response) => response.json())) as PackDetailResponse;
  assert.equal(clearedPack.pack.accessStatus, "locked");
  assert.equal(clearedPack.pack.progress.playedCount, 0);
  assert.equal(clearedPack.pack.progress.stickerCount, 0);

  const clearedGrowth = (await fetch(`${baseUrl}/api/v1/growth`, { headers: { cookie } }).then(
    (response) => response.json(),
  )) as GrowthStateResponse;
  assert.equal(clearedGrowth.progress.totalGrowthSteps, 0);
  assert.deepEqual(clearedGrowth.pendingClaims, []);
  assert.deepEqual(clearedGrowth.accessGrants, []);

  const clearedArchive = (await fetch(`${baseUrl}/api/v1/archive`, { headers: { cookie } }).then(
    (response) => response.json(),
  )) as ArchiveListResponse;
  assert.equal(clearedArchive.archiveKeys, 0);
  assert.ok(clearedArchive.history.every((day) => day.status === "locked"));
});

test("HTTP API previews, confirms, exports, and deletes an optional recovery profile", async () => {
  const anonymousSessionResponse = await fetch(`${baseUrl}/api/v1/account/session`);
  assert.equal(anonymousSessionResponse.status, 200);
  assertPrivateNoStore(anonymousSessionResponse);
  assert.equal(anonymousSessionResponse.headers.get("referrer-policy"), "no-referrer");
  assert.equal(anonymousSessionResponse.headers.get("set-cookie"), null);
  assert.equal(((await anonymousSessionResponse.json()) as AccountSessionResponse).signedIn, false);

  const targetStateResponse = await fetch(`${baseUrl}/api/v1/account/me`);
  assert.equal(targetStateResponse.status, 200);
  const targetCookie = (targetStateResponse.headers.get("set-cookie") ?? "").split(";")[0];
  const targetInitial = (await targetStateResponse.json()) as AccountStateResponse;
  assert.equal(targetInitial.account, null);
  assert.equal(targetInitial.data.results.total, 0);

  const createProfileResponse = await fetch(`${baseUrl}/api/v1/account/recovery`, {
    method: "POST",
    headers: { cookie: targetCookie, origin: baseUrl },
  });
  assert.equal(createProfileResponse.status, 201);
  const created = (await createProfileResponse.json()) as CreateRecoveryAccountResponse;
  assert.match(created.recoveryCode, /^(?:[A-Z2-9]{4}-){5}[A-Z2-9]{4}$/);
  assert.equal(created.account?.oauthAvailable, false);
  assert.equal(created.account?.linkedDevices, 1);

  const connectedSessionResponse = await fetch(`${baseUrl}/api/v1/account/session`, {
    headers: { cookie: targetCookie },
  });
  assert.equal(connectedSessionResponse.status, 200);
  assertPrivateNoStore(connectedSessionResponse);
  assert.equal(((await connectedSessionResponse.json()) as AccountSessionResponse).signedIn, true);

  const rejectedGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: {
      "content-type": "application/json",
      cookie: targetCookie,
      origin: "https://attacker.example",
    },
    body: JSON.stringify({ family: "draw", scope: "all", targetActiveDays: 2 }),
  });
  assert.equal(rejectedGoalResponse.status, 403);
  assert.match(rejectedGoalResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(rejectedGoalResponse.headers.get("vary") ?? "", /cookie/i);

  const invalidGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: targetCookie, origin: baseUrl },
    body: JSON.stringify({ family: "recall", scope: "archive", targetActiveDays: 3 }),
  });
  assert.equal(invalidGoalResponse.status, 400);
  assert.equal((await invalidGoalResponse.json()).error.code, "INVALID_TRAINING_GOAL");

  for (const invalidBody of [
    { family: "draw", scope: "all", targetActiveDays: "3" },
    { family: "draw", scope: "all", targetActiveDays: 2.5 },
    { family: "draw", scope: "all", targetActiveDays: 8 },
    { family: "draw", scope: "all", targetActiveDays: 3, unexpected: true },
  ]) {
    const response = await fetch(`${baseUrl}/api/v1/stats/goals`, {
      method: "PUT",
      headers: { "content-type": "application/json", cookie: targetCookie, origin: baseUrl },
      body: JSON.stringify(invalidBody),
    });
    assert.equal(response.status, 400);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
    assert.match(response.headers.get("vary") ?? "", /cookie/i);
    assert.equal((await response.json()).error.code, "INVALID_TRAINING_GOAL");
  }


  const targetGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: targetCookie, origin: baseUrl },
    body: JSON.stringify({ family: "draw", scope: "all", targetActiveDays: 2 }),
  });
  assert.equal(targetGoalResponse.status, 200);
  assert.match(targetGoalResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(targetGoalResponse.headers.get("vary") ?? "", /cookie/i);
  assert.equal(((await targetGoalResponse.json()) as TrainingGoalResponse).goal?.targetActiveDays, 2);

  const sourcePuzzleResponse = await fetch(`${baseUrl}/api/v1/puzzles/practice`);
  const sourceCookie = (sourcePuzzleResponse.headers.get("set-cookie") ?? "").split(";")[0];
  const sourcePuzzle = (await sourcePuzzleResponse.json()) as PuzzleResponse;
  const sourceResultResponse = await fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: sourcePuzzle.puzzle.id,
      mode: "practice",
      drawingDataUrl: solidPngDataUrl(),
      drawingTimeline: sampleDrawingTimeline(),
    }),
  });
  assert.equal(sourceResultResponse.status, 201);

  const sourceDrawGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({ family: "draw", scope: "all", targetActiveDays: 5 }),
  });
  assert.equal(sourceDrawGoalResponse.status, 200);
  const sourceRecallGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({ family: "recall", scope: "practice", targetActiveDays: 3 }),
  });
  assert.equal(sourceRecallGoalResponse.status, 200);

  const rejectedPreview = await fetch(`${baseUrl}/api/v1/account/merge-preview`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: "https://attacker.example" },
    body: JSON.stringify({ recoveryCode: created.recoveryCode }),
  });
  assert.equal(rejectedPreview.status, 403);

  const previewResponse = await fetch(`${baseUrl}/api/v1/account/merge-preview`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({ recoveryCode: created.recoveryCode }),
  });
  assert.equal(previewResponse.status, 200);
  const preview = (await previewResponse.json()) as AccountMergePreviewResponse;
  assert.equal(preview.source.results.total, 1);
  assert.equal(preview.destination.results.total, 0);
  assert.equal(preview.combined.results.total, 1);
  assert.equal(preview.source.trainingGoals, 2);
  assert.equal(preview.destination.trainingGoals, 1);
  assert.equal(preview.combined.trainingGoals, 2);
  assert.equal(preview.conflicts.trainingGoals, 1);
  assert.equal(preview.rulesVersion, "account-merge-v2");
  assert.match(preview.rules.join(" "), /saved reward rolls are never run again/i);
  assert.match(preview.rules.join(" "), /weekly training goals keep the destination setting/i);

  const targetBeforeConfirm = (await fetch(`${baseUrl}/api/v1/account/me`, {
    headers: { cookie: targetCookie },
  }).then((response) => response.json())) as AccountStateResponse;
  assert.equal(targetBeforeConfirm.data.results.total, 0);

  const mergeResponse = await fetch(`${baseUrl}/api/v1/account/merge-anonymous`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({ mergeToken: preview.mergeToken }),
  });
  assert.equal(mergeResponse.status, 200);
  const merged = (await mergeResponse.json()) as AccountMergeResponse;
  assert.equal(merged.account?.linkedDevices, 2);
  assert.equal(merged.account?.devices.length, 2);
  assert.equal(merged.data.results.total, 1);
  assert.equal(merged.data.trainingGoals, 2);

  const mergedDrawGoalResponse = await fetch(
    `${baseUrl}/api/v1/stats/goals?family=draw&scope=all`,
    { headers: { cookie: sourceCookie } },
  );
  assert.equal(mergedDrawGoalResponse.status, 200);
  assert.match(mergedDrawGoalResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(mergedDrawGoalResponse.headers.get("vary") ?? "", /cookie/i);
  const mergedDrawGoal = (await mergedDrawGoalResponse.json()) as TrainingGoalResponse;
  assert.equal(mergedDrawGoal.goal?.targetActiveDays, 2);

  const inheritedRecallGoalResponse = await fetch(
    `${baseUrl}/api/v1/stats/goals?family=recall&scope=practice`,
    { headers: { cookie: sourceCookie } },
  );
  assert.equal(inheritedRecallGoalResponse.status, 200);
  assert.match(inheritedRecallGoalResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.match(inheritedRecallGoalResponse.headers.get("vary") ?? "", /cookie/i);
  const inheritedRecallGoal = (await inheritedRecallGoalResponse.json()) as TrainingGoalResponse;
  assert.equal(inheritedRecallGoal.goal?.targetActiveDays, 3);

  const buildGoalResponse = await fetch(`${baseUrl}/api/v1/stats/goals`, {
    method: "PUT",
    headers: { "content-type": "application/json", cookie: sourceCookie, origin: baseUrl },
    body: JSON.stringify({ family: "build", scope: "all", targetActiveDays: 4 }),
  });
  assert.equal(buildGoalResponse.status, 200);

  const drawStatsWithGoal = (await fetch(`${baseUrl}/api/v1/stats/me?mode=all`, {
    headers: { cookie: sourceCookie },
  }).then((response) => response.json())) as StatsResponse;
  assert.equal(drawStatsWithGoal.dashboard.weeklyGoal.targetActiveDays, 2);
  assert.equal(
    drawStatsWithGoal.dashboard.weeklyGoal.completedActiveDays,
    drawStatsWithGoal.dashboard.currentWeek.completedDays,
  );

  const recallStatsWithGoal = (await fetch(
    `${baseUrl}/api/v1/stats/me?mode=recall&recallMode=practice`,
    { headers: { cookie: sourceCookie } },
  ).then((response) => response.json())) as RecallStatsResponse;
  assert.equal(recallStatsWithGoal.dashboard.weeklyGoal.targetActiveDays, 3);
  assert.equal(
    recallStatsWithGoal.dashboard.weeklyGoal.completedActiveDays,
    recallStatsWithGoal.dashboard.currentWeek.completedDays,
  );

  const buildStatsWithGoal = (await fetch(
    `${baseUrl}/api/v1/stats/me?mode=build&buildMode=all`,
    { headers: { cookie: sourceCookie } },
  ).then((response) => response.json())) as BuildStatsResponse;
  assert.equal(buildStatsWithGoal.dashboard.weeklyGoal.targetActiveDays, 4);
  assert.equal(
    buildStatsWithGoal.dashboard.weeklyGoal.completedActiveDays,
    buildStatsWithGoal.dashboard.currentWeek.completedDays,
  );

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const response = await fetch(
      `${baseUrl}/api/v1/stats/goals?family=build&scope=all`,
      {
        method: "DELETE",
        headers: { cookie: sourceCookie, origin: baseUrl },
      },
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
    assert.match(response.headers.get("vary") ?? "", /cookie/i);
    assert.equal(((await response.json()) as TrainingGoalResponse).goal, null);
  }


  const primaryDevice = merged.account?.devices.find((device) => device.primary);
  const currentLinkedDevice = merged.account?.devices.find((device) => device.current);
  assert.ok(primaryDevice);
  assert.ok(currentLinkedDevice);
  assert.equal(currentLinkedDevice.primary, false);

  const pendingStateResponse = await fetch(`${baseUrl}/api/v1/account/me`);
  const pendingCookie = (pendingStateResponse.headers.get("set-cookie") ?? "").split(";")[0];
  const pendingPreviewResponse = await fetch(`${baseUrl}/api/v1/account/merge-preview`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: pendingCookie, origin: baseUrl },
    body: JSON.stringify({ recoveryCode: created.recoveryCode }),
  });
  assert.equal(pendingPreviewResponse.status, 200);
  const pendingPreview = (await pendingPreviewResponse.json()) as AccountMergePreviewResponse;

  const rejectedRotation = await fetch(`${baseUrl}/api/v1/account/recovery/rotate`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: targetCookie, origin: "https://attacker.example" },
    body: JSON.stringify({ confirmation: "ROTATE" }),
  });
  assert.equal(rejectedRotation.status, 403);
  const rotateResponse = await fetch(`${baseUrl}/api/v1/account/recovery/rotate`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: targetCookie, origin: baseUrl },
    body: JSON.stringify({ confirmation: "ROTATE" }),
  });
  assert.equal(rotateResponse.status, 200);
  const rotated = (await rotateResponse.json()) as RotateRecoveryCodeResponse;
  assert.notEqual(rotated.recoveryCode, created.recoveryCode);
  assert.equal(rotated.account?.linkedDevices, 2);

  const invalidatedMergeResponse = await fetch(`${baseUrl}/api/v1/account/merge-anonymous`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: pendingCookie, origin: baseUrl },
    body: JSON.stringify({ mergeToken: pendingPreview.mergeToken }),
  });
  assert.equal(invalidatedMergeResponse.status, 400);
  assert.equal((await invalidatedMergeResponse.json()).error.code, "MERGE_TOKEN_INVALID");
  const oldCodeResponse = await fetch(`${baseUrl}/api/v1/account/merge-preview`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: pendingCookie, origin: baseUrl },
    body: JSON.stringify({ recoveryCode: created.recoveryCode }),
  });
  assert.equal(oldCodeResponse.status, 404);

  const rejectPrimaryResponse = await fetch(`${baseUrl}/api/v1/account/devices/${primaryDevice.id}`, {
    method: "DELETE",
    headers: { cookie: sourceCookie, origin: baseUrl },
  });
  assert.equal(rejectPrimaryResponse.status, 409);
  const revokeCurrentResponse = await fetch(`${baseUrl}/api/v1/account/devices/${currentLinkedDevice.id}`, {
    method: "DELETE",
    headers: { cookie: sourceCookie, origin: baseUrl },
  });
  assert.equal(revokeCurrentResponse.status, 200);
  assert.match(revokeCurrentResponse.headers.get("set-cookie") ?? "", /Max-Age=0/i);
  const revokedCurrent = (await revokeCurrentResponse.json()) as RevokeAccountDeviceResponse;
  assert.equal(revokedCurrent.revoked.current, true);
  assert.equal(revokedCurrent.account, null);

  const targetAfterConfirm = (await fetch(`${baseUrl}/api/v1/account/me`, {
    headers: { cookie: targetCookie },
  }).then((response) => response.json())) as AccountStateResponse;
  assert.equal(targetAfterConfirm.data.results.total, 1);

  const blockedAnonymousDelete = await fetch(`${baseUrl}/api/v1/data`, {
    method: "DELETE",
    headers: { cookie: targetCookie, origin: baseUrl },
  });
  assert.equal(blockedAnonymousDelete.status, 409);

  const exportResponse = await fetch(`${baseUrl}/api/v1/account/export`, {
    method: "POST",
    headers: { cookie: targetCookie, origin: baseUrl },
  });
  assert.equal(exportResponse.status, 200);
  const exported = (await exportResponse.json()) as AccountExportResponse;
  assert.equal(exported.version, "account-export-v2");
  assert.equal(exported.summary.results.total, 1);
  assert.equal(exported.summary.trainingGoals, 2);
  assert.equal((exported.data.trainingGoals as unknown[]).length, 2);
  assert.doesNotMatch(JSON.stringify(exported), /recovery_code_hash|merge_token|session_id/i);

  const accountPageResponse = await fetch(`${baseUrl}/account/`, { headers: { cookie: targetCookie } });
  assert.equal(accountPageResponse.status, 200);
  const accountPage = await accountPageResponse.text();
  assert.match(accountPage, /Make your flags count/);
  assert.match(accountPage, /noindex/i);

  const deleteResponse = await fetch(`${baseUrl}/api/v1/account`, {
    method: "DELETE",
    headers: { cookie: targetCookie, origin: baseUrl },
  });
  assert.equal(deleteResponse.status, 200);
  const deleted = (await deleteResponse.json()) as DeleteAccountResponse;
  assert.equal(deleted.deletedResults, 1);
  assert.equal(deleted.deletedDevices, 1);

  const clearedTarget = (await fetch(`${baseUrl}/api/v1/account/me`, {
    headers: { cookie: targetCookie },
  }).then((response) => response.json())) as AccountStateResponse;
  assert.equal(clearedTarget.account, null);
  assert.equal(clearedTarget.data.results.total, 0);
  assert.equal(clearedTarget.data.trainingGoals, 0);

  const clearedSessionResponse = await fetch(`${baseUrl}/api/v1/account/session`, {
    headers: { cookie: targetCookie },
  });
  assert.equal(clearedSessionResponse.status, 200);
  assert.equal(((await clearedSessionResponse.json()) as AccountSessionResponse).signedIn, false);

  const clearedGoal = (await fetch(`${baseUrl}/api/v1/stats/goals?family=draw&scope=all`, {
    headers: { cookie: targetCookie },
  }).then((response) => response.json())) as TrainingGoalResponse;
  assert.equal(clearedGoal.goal, null);
});

test("HTTP password account registration, sign-out, and returning sign-in are private", async () => {
  const initialResponse = await fetch(`${baseUrl}/api/v1/account/me`);
  const initialCookie = (initialResponse.headers.get("set-cookie") ?? "").split(";")[0];
  assert.ok(initialCookie.startsWith("vexle_session="));

  const missingOrigin = await fetch(`${baseUrl}/api/v1/account/password/register`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: initialCookie },
    body: JSON.stringify({
      identifier: "http-player@example.com",
      password: "correct horse battery staple",
    }),
  });
  assert.equal(missingOrigin.status, 403);
  assertPrivateNoStore(missingOrigin);
  assert.equal(missingOrigin.headers.get("referrer-policy"), "no-referrer");

  const registeredResponse = await fetch(`${baseUrl}/api/v1/account/password/register`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: initialCookie, origin: baseUrl },
    body: JSON.stringify({
      identifier: "http-player@example.com",
      password: "correct horse battery staple",
    }),
  });
  assert.equal(registeredResponse.status, 201);
  assertPrivateNoStore(registeredResponse);
  assert.equal(registeredResponse.headers.get("referrer-policy"), "no-referrer");
  const registered = (await registeredResponse.json()) as PasswordAccountResponse;
  assert.equal(registered.account?.credential?.identifier, "http-player@example.com");
  assert.doesNotMatch(JSON.stringify(registered), /correct horse|scrypt-v1|password_hash/i);

  const logoutResponse = await fetch(`${baseUrl}/api/v1/account/password/logout`, {
    method: "POST",
    headers: { cookie: initialCookie, origin: baseUrl },
  });
  assert.equal(logoutResponse.status, 200);
  assertPrivateNoStore(logoutResponse);
  assert.match(logoutResponse.headers.get("set-cookie") ?? "", /vexle_session=;.*Max-Age=0/i);

  const returningResponse = await fetch(`${baseUrl}/api/v1/account/me`);
  const returningCookie = (returningResponse.headers.get("set-cookie") ?? "").split(";")[0];
  const rejectedLogin = await fetch(`${baseUrl}/api/v1/account/password/login`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: returningCookie, origin: baseUrl },
    body: JSON.stringify({ identifier: "http-player@example.com", password: "wrong password" }),
  });
  assert.equal(rejectedLogin.status, 401);
  assertPrivateNoStore(rejectedLogin);
  assert.equal((await rejectedLogin.json()).error.code, "INVALID_CREDENTIALS");

  const loginResponse = await fetch(`${baseUrl}/api/v1/account/password/login`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: returningCookie, origin: baseUrl },
    body: JSON.stringify({
      identifier: "HTTP-PLAYER@example.com",
      password: "correct horse battery staple",
    }),
  });
  assert.equal(loginResponse.status, 200);
  assertPrivateNoStore(loginResponse);
  const signedIn = (await loginResponse.json()) as PasswordAccountResponse;
  assert.equal(signedIn.passwordAccount.merged, true);
  assert.equal(signedIn.account?.credential?.identifier, "http-player@example.com");
  assert.equal(signedIn.account?.linkedDevices, 2);
});

test("HTTP OAuth account routes fail closed, require same origin, and keep Account private", async () => {
  for (const path of [
    "/api/v1/account/oauth/google",
    "/api/v1/account/oauth/github",
    "/api/v1/account/oauth/review",
    "/api/v1/account/oauth/confirm",
    "/api/v1/account/oauth/signout",
  ]) {
    const response = await fetch(`${baseUrl}${path}`, {
      redirect: "manual",
      ...(path.endsWith("confirm") || path.endsWith("signout")
        ? { method: "POST", headers: { "content-type": "application/json", origin: baseUrl }, body: "{}" }
        : {}),
    });
    assert.equal(response.status, 404, path);
    assertPrivateNoStore(response);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.equal(response.headers.get("set-cookie"), null);
  }

  const accountResponse = await fetch(`${baseUrl}/account/?oauth=review`);
  assert.equal(accountResponse.status, 200);
  assert.match(accountResponse.headers.get("cache-control") ?? "", /private, no-store/i);
  assert.equal(accountResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(accountResponse.headers.get("x-robots-tag") ?? "", /noindex/i);
  const accountHtml = await accountResponse.text();
  assert.match(accountHtml, /noindex/i);
  assert.doesNotMatch(accountHtml, /rel="canonical"/i);
  assert.doesNotMatch(accountHtml, /googletagmanager|vexle-google-analytics/i);
});

test("HTTP private Draw Challenge is same-origin, no-store, no-referrer, and participant-only", async () => {
  const creatorPuzzleResponse = await fetch(`${baseUrl}/api/v1/puzzles/practice?code=fr`);
  assert.equal(creatorPuzzleResponse.status, 200);
  const creatorCookie = (creatorPuzzleResponse.headers.get("set-cookie") ?? "").split(";")[0];
  const creatorPuzzle = (await creatorPuzzleResponse.json()) as PuzzleResponse;
  const sourceResponse = await fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creatorCookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: creatorPuzzle.puzzle.id,
      mode: "practice",
      drawingDataUrl: solidPngDataUrl(),
      drawingTimeline: sampleDrawingTimeline(),
      flagModelVersion: creatorPuzzle.puzzle.flagModelVersion,
      canonicalAssetHash: creatorPuzzle.puzzle.canonicalAssetHash,
    }),
  });
  assert.equal(sourceResponse.status, 201);
  const source = (await sourceResponse.json()) as ResultResponse;

  const blockedCreate = await fetch(`${baseUrl}/api/v1/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creatorCookie },
    body: JSON.stringify({ resultId: source.result.id, requestId: randomUUID() }),
  });
  assert.equal(blockedCreate.status, 403);
  assertPrivateNoStore(blockedCreate);
  assert.equal(blockedCreate.headers.get("referrer-policy"), "no-referrer");

  const requestId = randomUUID();
  const createResponse = await fetch(`${baseUrl}/api/v1/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creatorCookie, origin: baseUrl },
    body: JSON.stringify({ resultId: source.result.id, requestId }),
  });
  assert.equal(createResponse.status, 201);
  assertPrivateNoStore(createResponse);
  assert.equal(createResponse.headers.get("referrer-policy"), "no-referrer");
  const created = (await createResponse.json()) as CreateDrawChallengeResponse;
  const challengeUrl = new URL(created.challenge.url);
  const token = challengeUrl.pathname.split("/").filter(Boolean).at(-1)!;
  assert.equal(challengeUrl.origin, baseUrl);
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  const retryCreateResponse = await fetch(`${baseUrl}/api/v1/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creatorCookie, origin: baseUrl },
    body: JSON.stringify({ resultId: source.result.id, requestId }),
  });
  assert.equal(retryCreateResponse.status, 201);
  const retried = (await retryCreateResponse.json()) as CreateDrawChallengeResponse;
  assert.equal(retried.challenge.url, created.challenge.url);
  assert.equal(retried.challenge.deduplicated, true);

  const opponentOpenResponse = await fetch(`${baseUrl}/api/v1/challenges/${token}`);
  assert.equal(opponentOpenResponse.status, 200);
  assertPrivateNoStore(opponentOpenResponse);
  assert.equal(opponentOpenResponse.headers.get("referrer-policy"), "no-referrer");
  assert.equal(opponentOpenResponse.headers.get("set-cookie"), null);
  const opponentOpen = (await opponentOpenResponse.json()) as DrawChallengeViewResponse;
  assert.equal(opponentOpen.challenge.state, "open");
  const serializedOpen = JSON.stringify(opponentOpen);
  assert.equal(serializedOpen.includes("drawingDataUrl"), false);
  assert.equal(serializedOpen.includes("grade"), false);

  const acceptResponse = await fetch(`${baseUrl}/api/v1/challenges/${token}/accept`, {
    method: "POST",
    headers: { "content-type": "application/json", origin: baseUrl },
    body: JSON.stringify({}),
  });
  assert.equal(acceptResponse.status, 200);
  assertPrivateNoStore(acceptResponse);
  const opponentCookie = (acceptResponse.headers.get("set-cookie") ?? "").split(";")[0];
  assert.match(
    opponentCookie,
    /^vexle_session=/,
    `Successful first acceptance must establish its participant cookie. Headers: ${JSON.stringify(Object.fromEntries(acceptResponse.headers.entries()))}; body: ${await acceptResponse.clone().text()}`,
  );
  const accepted = (await acceptResponse.json()) as DrawChallengeViewResponse;
  assert.equal(accepted.challenge.state, "accepted");
  assert.equal(accepted.challenge.action, "draw_challenge");
  assert.ok(accepted.challenge.puzzle);
  assert.doesNotMatch(JSON.stringify(accepted), /[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}/i);

  const entryResponse = await fetch(`${baseUrl}/api/v1/challenges/${token}/entries`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: opponentCookie, origin: baseUrl },
    body: JSON.stringify({
      kind: "draw_challenge",
      submissionRequestId: randomUUID(),
      puzzleId: accepted.challenge.puzzle!.puzzle.id,
      drawingDataUrl: solidPngDataUrl(),
      drawingTimeline: sampleDrawingTimeline(),
      flagModelVersion: accepted.challenge.puzzle!.puzzle.flagModelVersion,
      canonicalAssetHash: accepted.challenge.puzzle!.puzzle.canonicalAssetHash,
    }),
  });
  assert.equal(entryResponse.status, 201);
  assertPrivateNoStore(entryResponse);
  assert.equal(entryResponse.headers.get("referrer-policy"), "no-referrer");
  const completed = (await entryResponse.json()) as DrawChallengeEntryResponse;
  assert.equal(completed.challenge.state, "completed");
  assert.ok(completed.challenge.comparison);

  const outsiderResponse = await fetch(`${baseUrl}/api/v1/challenges/${token}`);
  assert.equal(outsiderResponse.status, 200);
  const outsider = (await outsiderResponse.json()) as DrawChallengeViewResponse;
  assert.equal(outsider.challenge.state, "completed");
  assert.equal(outsider.challenge.comparison, null);

  const challengePageResponse = await fetch(`${baseUrl}/challenge/${token}`);
  assert.equal(challengePageResponse.status, 200);
  assert.equal(challengePageResponse.headers.get("referrer-policy"), "no-referrer");
  assert.match(challengePageResponse.headers.get("x-robots-tag") ?? "", /noindex/i);
  const challengePage = await challengePageResponse.text();
  assert.match(challengePage, /noindex/i);
  assert.doesNotMatch(challengePage, /rel="canonical"/i);

  const opponentStats = (await fetch(`${baseUrl}/api/v1/stats/me`, {
    headers: { cookie: opponentCookie },
  }).then((response) => response.json())) as StatsResponse;
  assert.equal(opponentStats.stats.practiceCount, 0);
  assert.equal(opponentStats.stats.best, 0);
});

test("HTTP private Draw Rematch is participant-locked, concurrent-idempotent, and requires two fresh entries", async () => {
  function assertChallengeJsonPrivacy(response: Response) {
    assertPrivateNoStore(response);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  }

  async function practiceSession(code: string) {
    const response = await fetch(`${baseUrl}/api/v1/puzzles/practice?code=${code}`);
    assert.equal(response.status, 200);
    const cookie = (response.headers.get("set-cookie") ?? "").split(";")[0];
    assert.match(cookie, /^vexle_session=/);
    return {
      cookie,
      puzzle: (await response.json()) as PuzzleResponse,
    };
  }

  async function postChallengeEntry(
    token: string,
    cookie: string,
    puzzle: PuzzleResponse,
    colour: readonly [number, number, number],
  ) {
    return fetch(`${baseUrl}/api/v1/challenges/${token}/entries`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie, origin: baseUrl },
      body: JSON.stringify({
        kind: "draw_challenge",
        submissionRequestId: randomUUID(),
        puzzleId: puzzle.puzzle.id,
        drawingDataUrl: solidPngDataUrl(900, 540, ...colour),
        drawingTimeline: sampleDrawingTimeline(),
        flagModelVersion: puzzle.puzzle.flagModelVersion,
        canonicalAssetHash: puzzle.puzzle.canonicalAssetHash,
      }),
    });
  }

  const creator = await practiceSession("fr");
  const opponent = await practiceSession("de");
  const outsider = await practiceSession("it");

  const sourceResponse = await fetch(`${baseUrl}/api/v1/results`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
    body: JSON.stringify({
      puzzleId: creator.puzzle.puzzle.id,
      mode: "practice",
      drawingDataUrl: solidPngDataUrl(900, 540, 245, 245, 245),
      drawingTimeline: sampleDrawingTimeline(),
      flagModelVersion: creator.puzzle.puzzle.flagModelVersion,
      canonicalAssetHash: creator.puzzle.puzzle.canonicalAssetHash,
    }),
  });
  assert.equal(sourceResponse.status, 201);
  const source = (await sourceResponse.json()) as ResultResponse;

  const parentCreateResponse = await fetch(`${baseUrl}/api/v1/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
    body: JSON.stringify({ resultId: source.result.id, requestId: randomUUID() }),
  });
  assert.equal(parentCreateResponse.status, 201);
  const parentCreated = (await parentCreateResponse.json()) as CreateDrawChallengeResponse;
  const parentToken = new URL(parentCreated.challenge.url).pathname.split("/").filter(Boolean).at(-1)!;

  const parentAcceptResponse = await fetch(`${baseUrl}/api/v1/challenges/${parentToken}/accept`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: opponent.cookie, origin: baseUrl },
    body: "{}",
  });
  assert.equal(parentAcceptResponse.status, 200);
  const parentAccepted = (await parentAcceptResponse.json()) as DrawChallengeViewResponse;
  assert.equal(parentAccepted.challenge.state, "accepted");
  assert.ok(parentAccepted.challenge.state === "accepted" && parentAccepted.challenge.puzzle);

  const parentEntryResponse = await postChallengeEntry(
    parentToken,
    opponent.cookie,
    parentAccepted.challenge.puzzle,
    [232, 232, 232],
  );
  assert.equal(parentEntryResponse.status, 201);
  const parentCompleted = (await parentEntryResponse.json()) as DrawChallengeEntryResponse;
  assert.equal(parentCompleted.challenge.state, "completed");
  assert.ok(parentCompleted.challenge.state === "completed" && parentCompleted.challenge.comparison);

  const parentBeforeResponse = await fetch(`${baseUrl}/api/v1/challenges/${parentToken}`, {
    headers: { cookie: creator.cookie },
  });
  assert.equal(parentBeforeResponse.status, 200);
  const parentBefore = (await parentBeforeResponse.json()) as DrawChallengeViewResponse;
  assert.equal(parentBefore.challenge.state, "completed");
  assert.ok(parentBefore.challenge.state === "completed" && parentBefore.challenge.comparison);
  const parentComparisonBefore = parentBefore.challenge.comparison;

  const incompleteParentResponse = await fetch(`${baseUrl}/api/v1/challenges`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
    body: JSON.stringify({ resultId: source.result.id, requestId: randomUUID() }),
  });
  assert.equal(incompleteParentResponse.status, 201);
  const incompleteParent = (await incompleteParentResponse.json()) as CreateDrawChallengeResponse;
  const incompleteToken = new URL(incompleteParent.challenge.url).pathname.split("/").filter(Boolean).at(-1)!;
  const incompleteRematchResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${incompleteToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(incompleteRematchResponse.status, 409);
  assertChallengeJsonPrivacy(incompleteRematchResponse);
  assert.equal((await incompleteRematchResponse.json()).error.code, "REMATCH_PARENT_INCOMPLETE");

  const crossOriginResponse = await fetch(`${baseUrl}/api/v1/challenges/${parentToken}/rematches`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: creator.cookie,
      origin: "https://attacker.example",
    },
    body: JSON.stringify({ requestId: randomUUID() }),
  });
  assert.equal(crossOriginResponse.status, 403);
  assertChallengeJsonPrivacy(crossOriginResponse);

  const missingSessionResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${parentToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseUrl },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(missingSessionResponse.status, 404);
  assertChallengeJsonPrivacy(missingSessionResponse);
  assert.equal(missingSessionResponse.headers.get("set-cookie"), null);

  const invalidRequestResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${parentToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: "not-a-uuid" }),
    },
  );
  assert.equal(invalidRequestResponse.status, 400);
  assertChallengeJsonPrivacy(invalidRequestResponse);
  assert.equal((await invalidRequestResponse.json()).error.code, "INVALID_REQUEST");

  const unknownFieldResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${parentToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: randomUUID(), parentId: "client-must-not-select-this" }),
    },
  );
  assert.equal(unknownFieldResponse.status, 400);
  assertChallengeJsonPrivacy(unknownFieldResponse);
  assert.equal((await unknownFieldResponse.json()).error.code, "INVALID_REQUEST");

  const outsiderCreateResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${parentToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie: outsider.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(outsiderCreateResponse.status, 404);
  assertChallengeJsonPrivacy(outsiderCreateResponse);
  assert.equal((await outsiderCreateResponse.json()).error.code, "CHALLENGE_NOT_FOUND");

  const creatorRequestId = randomUUID();
  const opponentRequestId = randomUUID();
  const [creatorRematchResponse, opponentRematchResponse] = await Promise.all([
    fetch(`${baseUrl}/api/v1/challenges/${parentToken}/rematches`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: creatorRequestId }),
    }),
    fetch(`${baseUrl}/api/v1/challenges/${parentToken}/rematches`, {
      method: "POST",
      headers: { "content-type": "application/json", cookie: opponent.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: opponentRequestId }),
    }),
  ]);
  assert.equal(creatorRematchResponse.status, 201);
  assert.equal(opponentRematchResponse.status, 201);
  assertChallengeJsonPrivacy(creatorRematchResponse);
  assertChallengeJsonPrivacy(opponentRematchResponse);
  const creatorRematch = (await creatorRematchResponse.json()) as CreateDrawChallengeResponse;
  const opponentRematch = (await opponentRematchResponse.json()) as CreateDrawChallengeResponse;
  assert.equal(creatorRematch.challenge.kind, "rematch");
  assert.equal(opponentRematch.challenge.url, creatorRematch.challenge.url);
  assert.deepEqual(
    [creatorRematch.challenge.deduplicated, opponentRematch.challenge.deduplicated].sort(),
    [false, true],
  );
  const childUrl = new URL(creatorRematch.challenge.url);
  const childToken = childUrl.pathname.split("/").filter(Boolean).at(-1)!;
  assert.notEqual(childToken, parentToken);

  const sameRequestResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${parentToken}/rematches`,
    {
      method: "POST",
      headers: { "content-type": "application/json", cookie: creator.cookie, origin: baseUrl },
      body: JSON.stringify({ requestId: creatorRequestId }),
    },
  );
  assert.equal(sameRequestResponse.status, 201);
  assertChallengeJsonPrivacy(sameRequestResponse);
  const sameRequest = (await sameRequestResponse.json()) as CreateDrawChallengeResponse;
  assert.equal(sameRequest.challenge.url, creatorRematch.challenge.url);
  assert.equal(sameRequest.challenge.deduplicated, true);

  const noCookieChildResponse = await fetch(`${baseUrl}/api/v1/challenges/${childToken}`);
  assert.equal(noCookieChildResponse.status, 200);
  assertChallengeJsonPrivacy(noCookieChildResponse);
  assert.equal(noCookieChildResponse.headers.get("set-cookie"), null);
  const noCookieChild = (await noCookieChildResponse.json()) as DrawChallengeViewResponse;
  assert.equal(noCookieChild.challenge.kind, "rematch");
  assert.equal(noCookieChild.challenge.viewerRole, "guest");
  assert.equal(noCookieChild.challenge.state, "accepted");
  assert.ok(noCookieChild.challenge.state === "accepted");
  assert.equal(noCookieChild.challenge.action, "claimed");
  const outsiderProjectionKeys = deepObjectKeys(noCookieChild);
  for (const key of [
    "prompt",
    "sourceMode",
    "comparison",
    "drawingDataUrl",
    "score",
    "grade",
    "referenceDataUrl",
    "flagCode",
  ]) {
    assert.equal(outsiderProjectionKeys.has(key), false, `Outsider Rematch projection leaked ${key}.`);
  }

  const outsiderChildResponse = await fetch(`${baseUrl}/api/v1/challenges/${childToken}`, {
    headers: { cookie: outsider.cookie },
  });
  assert.equal(outsiderChildResponse.status, 200);
  assertChallengeJsonPrivacy(outsiderChildResponse);
  const outsiderChild = (await outsiderChildResponse.json()) as DrawChallengeViewResponse;
  assert.equal(outsiderChild.challenge.viewerRole, "guest");
  assert.equal(outsiderChild.challenge.state, "accepted");
  assert.ok(outsiderChild.challenge.state === "accepted");
  assert.equal(outsiderChild.challenge.action, "claimed");
  const sessionOutsiderKeys = deepObjectKeys(outsiderChild);
  assert.equal(sessionOutsiderKeys.has("prompt"), false);
  assert.equal(sessionOutsiderKeys.has("sourceMode"), false);

  const outsiderAcceptResponse = await fetch(`${baseUrl}/api/v1/challenges/${childToken}/accept`, {
    method: "POST",
    headers: { "content-type": "application/json", cookie: outsider.cookie, origin: baseUrl },
    body: "{}",
  });
  assert.equal(outsiderAcceptResponse.status, 404);
  assertChallengeJsonPrivacy(outsiderAcceptResponse);

  const participantCookies = [creator.cookie, opponent.cookie] as const;
  const participantViewResponses = await Promise.all(
    participantCookies.map((cookie) => fetch(`${baseUrl}/api/v1/challenges/${childToken}`, {
      headers: { cookie },
    })),
  );
  for (const response of participantViewResponses) {
    assert.equal(response.status, 200);
    assertChallengeJsonPrivacy(response);
  }
  const participantViews = await Promise.all(
    participantViewResponses.map((response) => response.json() as Promise<DrawChallengeViewResponse>),
  );
  const childCreatorIndex = participantViews.findIndex(
    ({ challenge }) => challenge.viewerRole === "creator" && challenge.state === "accepted",
  );
  const intendedOpponentIndex = participantViews.findIndex(
    ({ challenge }) => challenge.viewerRole === "opponent" && challenge.state === "open",
  );
  assert.notEqual(childCreatorIndex, -1);
  assert.notEqual(intendedOpponentIndex, -1);
  const childCreatorCookie = participantCookies[childCreatorIndex]!;
  const intendedOpponentCookie = participantCookies[intendedOpponentIndex]!;
  const childCreatorView = participantViews[childCreatorIndex]!.challenge;
  assert.ok(childCreatorView.state === "accepted" && childCreatorView.puzzle);
  assert.equal(childCreatorView.puzzle.puzzle.mode, "challenge");

  const acceptIntendedResponse = await fetch(`${baseUrl}/api/v1/challenges/${childToken}/accept`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      cookie: intendedOpponentCookie,
      origin: baseUrl,
    },
    body: "{}",
  });
  assert.equal(acceptIntendedResponse.status, 200);
  assertChallengeJsonPrivacy(acceptIntendedResponse);
  const intendedAccepted = (await acceptIntendedResponse.json()) as DrawChallengeViewResponse;
  assert.equal(intendedAccepted.challenge.state, "accepted");
  assert.ok(intendedAccepted.challenge.state === "accepted" && intendedAccepted.challenge.puzzle);
  assert.equal(intendedAccepted.challenge.viewerRole, "opponent");
  assert.equal(intendedAccepted.challenge.action, "draw_challenge");
  assert.equal(intendedAccepted.challenge.puzzle.puzzle.mode, "challenge");

  const statsBeforeFreshEntries = await Promise.all(
    participantCookies.map((cookie) => fetch(`${baseUrl}/api/v1/stats/me`, {
      headers: { cookie },
    }).then((response) => response.json() as Promise<StatsResponse>)),
  );
  await new Promise((resolve) => setTimeout(resolve, 800));

  const creatorFreshResponse = await postChallengeEntry(
    childToken,
    childCreatorCookie,
    childCreatorView.puzzle,
    [250, 250, 250],
  );
  assert.equal(creatorFreshResponse.status, 201);
  assertChallengeJsonPrivacy(creatorFreshResponse);
  const creatorFresh = (await creatorFreshResponse.json()) as DrawChallengeEntryResponse;
  assert.equal(creatorFresh.challenge.state, "accepted");
  assert.ok(creatorFresh.challenge.state === "accepted");
  assert.equal(creatorFresh.challenge.action, "wait_for_opponent");
  assert.equal(creatorFresh.challenge.waitingFor, "submission");
  assert.equal(deepObjectKeys(creatorFresh).has("comparison"), false);

  const opponentFreshResponse = await postChallengeEntry(
    childToken,
    intendedOpponentCookie,
    intendedAccepted.challenge.puzzle,
    [224, 224, 224],
  );
  assert.equal(opponentFreshResponse.status, 201);
  assertChallengeJsonPrivacy(opponentFreshResponse);
  const rematchCompleted = (await opponentFreshResponse.json()) as DrawChallengeEntryResponse;
  assert.equal(rematchCompleted.challenge.state, "completed");
  assert.ok(rematchCompleted.challenge.state === "completed" && rematchCompleted.challenge.comparison);
  assert.equal(rematchCompleted.challenge.kind, "rematch");

  const statsAfterFreshEntries = await Promise.all(
    participantCookies.map((cookie) => fetch(`${baseUrl}/api/v1/stats/me`, {
      headers: { cookie },
    }).then((response) => response.json() as Promise<StatsResponse>)),
  );
  assert.deepEqual(
    statsAfterFreshEntries.map(({ stats }) => stats.practiceCount),
    statsBeforeFreshEntries.map(({ stats }) => stats.practiceCount),
  );

  const parentAfterResponse = await fetch(`${baseUrl}/api/v1/challenges/${parentToken}`, {
    headers: { cookie: creator.cookie },
  });
  assert.equal(parentAfterResponse.status, 200);
  const parentAfter = (await parentAfterResponse.json()) as DrawChallengeViewResponse;
  assert.equal(parentAfter.challenge.state, "completed");
  assert.ok(parentAfter.challenge.state === "completed");
  assert.deepEqual(parentAfter.challenge.comparison, parentComparisonBefore);

  const shellResponses = await Promise.all([
    fetch(`${baseUrl}/challenge/${childToken}`),
    fetch(`${baseUrl}/challenge/${childToken}`, { headers: { cookie: childCreatorCookie } }),
    fetch(`${baseUrl}/challenge/${childToken}`, { headers: { cookie: intendedOpponentCookie } }),
    fetch(`${baseUrl}/challenge/${childToken}`, { headers: { cookie: outsider.cookie } }),
  ]);
  const shellBodies: string[] = [];
  for (const response of shellResponses) {
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control") ?? "", /private, no-store/i);
    assert.equal(response.headers.get("referrer-policy"), "no-referrer");
    assert.match(response.headers.get("x-robots-tag") ?? "", /noindex/i);
    assert.doesNotMatch(response.headers.get("vary") ?? "", /cookie/i);
    assert.equal(response.headers.get("set-cookie"), null);
    const body = await response.text();
    assert.match(body, /noindex/i);
    assert.doesNotMatch(body, /rel="canonical"/i);
    shellBodies.push(body);
  }
  assert.equal(new Set(shellBodies).size, 1);

  const nextCreateResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${childToken}/rematches`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: childCreatorCookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(nextCreateResponse.status, 201);
  assertChallengeJsonPrivacy(nextCreateResponse);
  const nextCreated = (await nextCreateResponse.json()) as CreateDrawChallengeResponse;
  const nextToken = new URL(nextCreated.challenge.url).pathname.split("/").filter(Boolean).at(-1)!;

  const missingHistoryResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/history`,
  );
  assert.equal(missingHistoryResponse.status, 404);
  assertChallengeJsonPrivacy(missingHistoryResponse);
  assert.equal(missingHistoryResponse.headers.get("set-cookie"), null);
  assert.equal((await missingHistoryResponse.json()).error.code, "CHALLENGE_NOT_FOUND");

  const outsiderHistoryResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/history`,
    { headers: { cookie: outsider.cookie } },
  );
  assert.equal(outsiderHistoryResponse.status, 404);
  assertChallengeJsonPrivacy(outsiderHistoryResponse);
  assert.equal((await outsiderHistoryResponse.json()).error.code, "CHALLENGE_NOT_FOUND");

  for (const cookie of participantCookies) {
    const historyResponse = await fetch(
      `${baseUrl}/api/v1/challenges/${nextToken}/history`,
      { headers: { cookie } },
    );
    assert.equal(historyResponse.status, 200);
    assertChallengeJsonPrivacy(historyResponse);
    assert.equal(historyResponse.headers.get("set-cookie"), null);
    const history = (await historyResponse.json()) as DrawChallengeHistoryResponse;
    assert.equal(history.history.currentRound, 3);
    assert.equal(history.history.currentAttempt, 1);
    assert.equal(history.history.roundCount, 3);
    assert.equal(history.history.attemptCount, 3);
    assert.equal(history.history.canCancel, true);
    assert.deepEqual(history.history.items.map(({ round, attempt }) => [round, attempt]), [
      [1, 1],
      [2, 1],
      [3, 1],
    ]);
    assert.equal(history.history.items.filter(({ state }) => state === "completed").length, 2);
    assert.equal(history.history.items.at(-1)?.current, true);
    assert.equal(history.history.items.at(-1)?.state, "open");
    assert.ok(history.history.items.every(({ url }) => url.startsWith("/challenge/")));
    const historyKeys = deepObjectKeys(history);
    for (const forbidden of [
      "drawingDataUrl",
      "referenceDataUrl",
      "grade",
      "growthAward",
      "tokenHash",
      "requestId",
    ]) {
      assert.equal(historyKeys.has(forbidden), false, `History leaked ${forbidden}.`);
    }
  }

  const missingCancelSessionResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/cancel`,
    {
      method: "POST",
      headers: { "content-type": "application/json", origin: baseUrl },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(missingCancelSessionResponse.status, 404);
  assertChallengeJsonPrivacy(missingCancelSessionResponse);
  assert.equal(missingCancelSessionResponse.headers.get("set-cookie"), null);
  assert.equal((await missingCancelSessionResponse.json()).error.code, "CHALLENGE_NOT_FOUND");

  const outsiderCancelResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: outsider.cookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(outsiderCancelResponse.status, 404);
  assertChallengeJsonPrivacy(outsiderCancelResponse);
  assert.equal(outsiderCancelResponse.headers.get("set-cookie"), null);
  assert.equal((await outsiderCancelResponse.json()).error.code, "CHALLENGE_NOT_FOUND");
  const stillOpenHistory = (await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/history`,
    { headers: { cookie: childCreatorCookie } },
  ).then((response) => response.json())) as DrawChallengeHistoryResponse;
  assert.equal(stillOpenHistory.history.canCancel, true);
  assert.equal(stillOpenHistory.history.items.at(-1)?.state, "open");

  const crossOriginCancelResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: intendedOpponentCookie,
        origin: "https://attacker.example",
      },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(crossOriginCancelResponse.status, 403);
  assertChallengeJsonPrivacy(crossOriginCancelResponse);

  const invalidCancelResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: intendedOpponentCookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId: "not-a-uuid", extra: true }),
    },
  );
  assert.equal(invalidCancelResponse.status, 400);
  assertChallengeJsonPrivacy(invalidCancelResponse);
  assert.equal((await invalidCancelResponse.json()).error.code, "INVALID_REQUEST");

  const cancelRequestId = randomUUID();
  const cancelNext = async (requestId: string) => fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: intendedOpponentCookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId }),
    },
  );
  const cancelResponse = await cancelNext(cancelRequestId);
  assert.equal(cancelResponse.status, 200);
  assertChallengeJsonPrivacy(cancelResponse);
  const cancelled = (await cancelResponse.json()) as DrawChallengeCancelResponse;
  assert.equal(cancelled.deduplicated, false);
  assert.equal(cancelled.challenge.state, "cancelled");
  assert.equal(cancelled.challenge.reason, "participant");

  const sameCancelResponse = await cancelNext(cancelRequestId);
  assert.equal(sameCancelResponse.status, 200);
  const sameCancelled = (await sameCancelResponse.json()) as DrawChallengeCancelResponse;
  assert.equal(sameCancelled.deduplicated, true);
  assert.equal(sameCancelled.challenge.state, "cancelled");
  assert.equal(sameCancelled.challenge.reason, "participant");

  const terminalCancelResponse = await cancelNext(randomUUID());
  assert.equal(terminalCancelResponse.status, 200);
  const terminalCancelled = (await terminalCancelResponse.json()) as DrawChallengeCancelResponse;
  assert.equal(terminalCancelled.deduplicated, true);
  assert.equal(terminalCancelled.challenge.state, "cancelled");
  assert.equal(terminalCancelled.challenge.reason, "participant");

  const crossChallengeRequestResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${incompleteToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: creator.cookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId: cancelRequestId }),
    },
  );
  assert.equal(crossChallengeRequestResponse.status, 409);
  assertChallengeJsonPrivacy(crossChallengeRequestResponse);
  assert.equal((await crossChallengeRequestResponse.json()).error.code, "REQUEST_ID_CONFLICT");

  const completedCancelResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${childToken}/cancel`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie: childCreatorCookie,
        origin: baseUrl,
      },
      body: JSON.stringify({ requestId: randomUUID() }),
    },
  );
  assert.equal(completedCancelResponse.status, 409);
  assertChallengeJsonPrivacy(completedCancelResponse);
  assert.equal((await completedCancelResponse.json()).error.code, "CHALLENGE_NOT_CANCELLABLE");

  const cancelledHistoryResponse = await fetch(
    `${baseUrl}/api/v1/challenges/${nextToken}/history`,
    { headers: { cookie: intendedOpponentCookie } },
  );
  assert.equal(cancelledHistoryResponse.status, 200);
  assertChallengeJsonPrivacy(cancelledHistoryResponse);
  const cancelledHistory = (await cancelledHistoryResponse.json()) as DrawChallengeHistoryResponse;
  assert.equal(cancelledHistory.history.canCancel, false);
  assert.equal(cancelledHistory.history.items.at(-1)?.state, "cancelled");
  assert.equal(cancelledHistory.history.items.at(-1)?.progress, "ended");
});
