import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import test, { afterEach, before } from "node:test";

import type {
  BountyClaimRequest,
  BountyClaimResponse,
  BountyTodayResponse,
  GalleryResponse,
  GrowthStateResponse,
  PackDetailResponse,
  PuzzleResponse,
  ResultResponse,
  StatsResponse,
} from "@/types/api";
import { flagPatternPngDataUrl, solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

// Next installs this global in its Node bootstrap. Direct route-handler tests
// provide the same primitive before loading next/headers.
const nextGlobal = globalThis as typeof globalThis & {
  AsyncLocalStorage?: typeof AsyncLocalStorage;
};
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const DRAWING = solidPngDataUrl();

type TodayRoute = typeof import("@/app/api/v1/bounties/today/route");
type ClaimRoute = typeof import("@/app/api/v1/bounties/[dateKey]/claim/route");
type ResultsRoute = typeof import("@/app/api/v1/results/route");
type DailyRoute = typeof import("@/app/api/v1/puzzles/daily/route");
type GrowthRoute = typeof import("@/app/api/v1/growth/route");
type GrowthClaimRoute = typeof import("@/app/api/v1/growth/claims/[claimId]/route");
type StatsRoute = typeof import("@/app/api/v1/stats/me/route");
type GalleryRoute = typeof import("@/app/api/v1/gallery/route");
type SharesRoute = typeof import("@/app/api/v1/shares/route");
type PackDetailRoute = typeof import("@/app/api/v1/packs/[slug]/route");

let todayRoute: TodayRoute;
let claimRoute: ClaimRoute;
let resultsRoute: ResultsRoute;
let dailyRoute: DailyRoute;
let growthRoute: GrowthRoute;
let growthClaimRoute: GrowthClaimRoute;
let statsRoute: StatsRoute;
let galleryRoute: GalleryRoute;
let sharesRoute: SharesRoute;
let packDetailRoute: PackDetailRoute;
let databaseModule: typeof import("@/server/db");
let bountyModule: typeof import("@/lib/bounties");
let bountyService: typeof import("@/server/bounty-service");
let flagCatalog: typeof import("@/lib/flag-catalog");
let packService: typeof import("@/server/pack-service");
let growthService: typeof import("@/server/growth-service");
let createRequestStore: (...args: unknown[]) => unknown;
let runWithWorkStore: <Value>(store: unknown, callback: () => Value) => Value;
let runWithRequestStore: <Value>(store: unknown, callback: () => Value) => Value;

function moduleExports<Exports>(loaded: unknown): Exports {
  const record = loaded as Record<string, unknown>;
  return (Object.keys(record).length === 1 && record.default
    ? record.default
    : loaded) as Exports;
}

before(async () => {
  const [
    loadedToday,
    loadedClaim,
    loadedResults,
    loadedDaily,
    loadedGrowth,
    loadedGrowthClaim,
    loadedStats,
    loadedGallery,
    loadedShares,
    loadedPackDetail,
    loadedDatabase,
    loadedBounties,
    loadedBountyService,
    loadedFlagCatalog,
    loadedPackService,
    loadedGrowthService,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/bounties/today/route"),
    import("@/app/api/v1/bounties/[dateKey]/claim/route"),
    import("@/app/api/v1/results/route"),
    import("@/app/api/v1/puzzles/daily/route"),
    import("@/app/api/v1/growth/route"),
    import("@/app/api/v1/growth/claims/[claimId]/route"),
    import("@/app/api/v1/stats/me/route"),
    import("@/app/api/v1/gallery/route"),
    import("@/app/api/v1/shares/route"),
    import("@/app/api/v1/packs/[slug]/route"),
    import("@/server/db"),
    import("@/lib/bounties"),
    import("@/server/bounty-service"),
    import("@/lib/flag-catalog"),
    import("@/server/pack-service"),
    import("@/server/growth-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);

  todayRoute = moduleExports<TodayRoute>(loadedToday);
  claimRoute = moduleExports<ClaimRoute>(loadedClaim);
  resultsRoute = moduleExports<ResultsRoute>(loadedResults);
  dailyRoute = moduleExports<DailyRoute>(loadedDaily);
  growthRoute = moduleExports<GrowthRoute>(loadedGrowth);
  growthClaimRoute = moduleExports<GrowthClaimRoute>(loadedGrowthClaim);
  statsRoute = moduleExports<StatsRoute>(loadedStats);
  galleryRoute = moduleExports<GalleryRoute>(loadedGallery);
  sharesRoute = moduleExports<SharesRoute>(loadedShares);
  packDetailRoute = moduleExports<PackDetailRoute>(loadedPackDetail);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  bountyModule = moduleExports<typeof import("@/lib/bounties")>(loadedBounties);
  bountyService = moduleExports<typeof import("@/server/bounty-service")>(loadedBountyService);
  flagCatalog = moduleExports<typeof import("@/lib/flag-catalog")>(loadedFlagCatalog);
  packService = moduleExports<typeof import("@/server/pack-service")>(loadedPackService);
  growthService = moduleExports<typeof import("@/server/growth-service")>(loadedGrowthService);

  const requestStoreModule = moduleExports<{
    createRequestStoreForAPI: (...args: unknown[]) => unknown;
  }>(loadedRequestStore);
  const workStorageModule = moduleExports<{
    workAsyncStorage: {
      run: <Value>(store: unknown, callback: () => Value) => Value;
    };
  }>(loadedWorkStorage);
  const workUnitStorageModule = moduleExports<{
    workUnitAsyncStorage: {
      run: <Value>(store: unknown, callback: () => Value) => Value;
    };
  }>(loadedWorkUnitStorage);
  createRequestStore = requestStoreModule.createRequestStoreForAPI;
  runWithWorkStore = workStorageModule.workAsyncStorage.run.bind(
    workStorageModule.workAsyncStorage,
  );
  runWithRequestStore = workUnitStorageModule.workUnitAsyncStorage.run.bind(
    workUnitStorageModule.workUnitAsyncStorage,
  );
});

afterEach(() => {
  databaseModule.resetDatabaseForTests();
});

interface ScopedResponse {
  response: Response;
  setCookies: string[];
}

async function inRequestScope(
  request: Request,
  handler: () => Response | Promise<Response>,
): Promise<ScopedResponse> {
  const url = new URL(request.url);
  const setCookies: string[] = [];
  const requestStore = createRequestStore(
    { headers: Object.fromEntries(request.headers.entries()) },
    { pathname: url.pathname, search: url.search },
    [],
    (cookies: string[]) => setCookies.push(...cookies),
    {},
  );
  const response = await runWithWorkStore(
    { route: url.pathname, isStaticGeneration: false },
    () => runWithRequestStore(requestStore, handler),
  );
  return { response, setCookies };
}

function requestHeaders(
  cookie?: string,
  options: { json?: boolean; origin?: string | null } = {},
) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  if (options.json) headers.set("content-type", "application/json");
  if (options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  return headers;
}

function jsonRequest(
  path: string,
  body: unknown,
  cookie?: string,
  origin: string | null = ORIGIN,
) {
  return new Request(`${ORIGIN}${path}`, {
    method: "POST",
    headers: requestHeaders(cookie, { json: true, origin }),
    body: JSON.stringify(body),
  });
}

function assertPrivateMutation(response: Response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

async function errorCode(response: Response) {
  const body = await response.json() as { error: { code: string } };
  return body.error.code;
}

function cookieFromSetCookie(setCookie: string) {
  const match = /^vexle_session=([0-9a-f-]{36});/i.exec(setCookie);
  assert.ok(match, `Expected a Vexle session cookie, received: ${setCookie}`);
  return `vexle_session=${match[1]}`;
}

function sessionIdFromCookie(cookie: string) {
  const match = /^vexle_session=([0-9a-f-]{36})$/i.exec(cookie);
  assert.ok(match);
  return match[1];
}

async function openToday(cookie?: string) {
  const request = new Request(`${ORIGIN}/api/v1/bounties/today`, {
    headers: requestHeaders(cookie, { origin: null }),
  });
  const scoped = await inRequestScope(request, () => todayRoute.GET());
  assert.equal(scoped.response.status, 200);
  const resolvedCookie = cookie ?? cookieFromSetCookie(scoped.setCookies[0] ?? "");
  return {
    ...scoped,
    cookie: resolvedCookie,
    body: await scoped.response.json() as BountyTodayResponse,
  };
}

async function postResult(cookie: string | undefined, body: unknown, origin: string | null = ORIGIN) {
  const request = jsonRequest("/api/v1/results", body, cookie, origin);
  return inRequestScope(request, () => resultsRoute.POST(request));
}

async function postClaim(
  cookie: string | undefined,
  dateKey: string,
  body: unknown,
  origin: string | null = ORIGIN,
) {
  const request = jsonRequest(`/api/v1/bounties/${dateKey}/claim`, body, cookie, origin);
  return inRequestScope(request, () => claimRoute.POST(request, {
    params: Promise.resolve({ dateKey }),
  }));
}

async function postGrowthClaim(
  cookie: string | undefined,
  claimId: string,
  body: unknown,
  origin: string | null = ORIGIN,
) {
  const request = jsonRequest(`/api/v1/growth/claims/${claimId}`, body, cookie, origin);
  return inRequestScope(request, () => growthClaimRoute.POST(request, {
    params: Promise.resolve({ claimId }),
  }));
}

async function completeDaily(cookie: string) {
  const dailyRequest = new Request(`${ORIGIN}/api/v1/puzzles/daily`, {
    headers: requestHeaders(cookie, { origin: null }),
  });
  const dailyResponse = await inRequestScope(dailyRequest, () => dailyRoute.GET());
  assert.equal(dailyResponse.response.status, 200);
  const daily = await dailyResponse.response.json() as PuzzleResponse;
  const submitted = await postResult(cookie, {
    puzzleId: daily.puzzle.id,
    mode: "daily",
    drawingDataUrl: DRAWING,
    flagModelVersion: daily.puzzle.flagModelVersion,
    canonicalAssetHash: daily.puzzle.canonicalAssetHash,
  });
  assert.equal(submitted.response.status, 201);
  return submitted.response.json() as Promise<ResultResponse>;
}

async function getPrivateJson<ResponseBody>(
  path: string,
  cookie: string,
  handler: (request: Request) => Response | Promise<Response>,
) {
  const request = new Request(`${ORIGIN}${path}`, {
    headers: requestHeaders(cookie, { origin: null }),
  });
  const scoped = await inRequestScope(request, () => handler(request));
  assert.equal(scoped.response.status, 200);
  return scoped.response.json() as Promise<ResponseBody>;
}

async function insertExactBountyResult(
  sessionId: string,
  dateKey: string,
  targetIndex: number,
  score: number,
) {
  const board = bountyModule.publishDailyBountyBoard(dateKey);
  const target = board.targets[targetIndex];
  assert.ok(target);
  const resultKey = randomUUID();
  const now = Date.now();
  const row = await databaseModule.getDatabase().insertBountyResult({
    sessionId,
    resultKey,
    dateKey,
    targetKey: target.targetKey,
    now,
    result: {
      session_id: sessionId,
      puzzle_id: bountyService.bountyPuzzleId(board, target),
      date_key: dateKey,
      mode: "bounty",
      pack_key: null,
      pack_position: null,
      flag_code: target.flagCode,
      score,
      algorithm_version: target.algorithmVersion,
      flag_model_version: target.flagModelVersion,
      canonical_asset_hash: target.canonicalAssetHash,
      pack_content_version: null,
      score_breakdown: null,
      drawing_timeline: null,
      drawing_png_base64: DRAWING.split(",", 2)[1] ?? "",
      created_at: now,
    },
  });
  return { board, target, row, resultKey };
}

test("Growth read and claim routes are private, bounded, same-origin and idempotent", async () => {
  const opened = await openToday();
  const getRequest = new Request(`${ORIGIN}/api/v1/growth`, {
    headers: requestHeaders(opened.cookie, { origin: null }),
  });
  const loaded = await inRequestScope(getRequest, () => growthRoute.GET());
  assert.equal(loaded.response.status, 200);
  assertPrivateMutation(loaded.response);
  assert.equal(loaded.setCookies.length, 0);

  const claimId = randomUUID();
  const missingOrigin = await postGrowthClaim(
    opened.cookie,
    claimId,
    { packKey: "growth-nordic-crosses" },
    null,
  );
  assert.equal(missingOrigin.response.status, 403);
  assert.equal(await errorCode(missingOrigin.response), "SAME_ORIGIN_REQUIRED");
  assertPrivateMutation(missingOrigin.response);

  const crossOrigin = await postGrowthClaim(
    opened.cookie,
    claimId,
    { packKey: "growth-nordic-crosses" },
    "https://attacker.test",
  );
  assert.equal(crossOrigin.response.status, 403);
  assertPrivateMutation(crossOrigin.response);

  const strictBody = await postGrowthClaim(opened.cookie, claimId, {
    packKey: "growth-nordic-crosses",
    unexpected: true,
  });
  assert.equal(strictBody.response.status, 400);
  assert.equal(await errorCode(strictBody.response), "INVALID_REQUEST");
  assertPrivateMutation(strictBody.response);

  const invalidId = await postGrowthClaim(
    opened.cookie,
    "not-a-uuid",
    { packKey: "growth-nordic-crosses" },
  );
  assert.equal(invalidId.response.status, 404);
  assert.equal(await errorCode(invalidId.response), "GROWTH_CLAIM_NOT_FOUND");
  assertPrivateMutation(invalidId.response);

  const noSession = await postGrowthClaim(
    undefined,
    claimId,
    { packKey: "growth-nordic-crosses" },
  );
  assert.equal(noSession.response.status, 401);
  assert.equal(await errorCode(noSession.response), "SESSION_REQUIRED");
  assert.equal(noSession.setCookies.length, 0);
  assertPrivateMutation(noSession.response);

  const oversizedRequest = new Request(`${ORIGIN}/api/v1/growth/claims/${claimId}`, {
    method: "POST",
    headers: requestHeaders(opened.cookie, { json: true }),
    body: JSON.stringify({ packKey: "x".repeat(600) }),
  });
  const oversized = await inRequestScope(oversizedRequest, () => growthClaimRoute.POST(
    oversizedRequest,
    { params: Promise.resolve({ claimId }) },
  ));
  assert.equal(oversized.response.status, 413);
  assert.equal(await errorCode(oversized.response), "PAYLOAD_TOO_LARGE");
  assertPrivateMutation(oversized.response);

  const sessionId = sessionIdFromCookie(opened.cookie);
  const award = await growthService.processGrowthPlay(sessionId, {
    sourceKey: "growth-hub-route-fixture",
    sourceType: "practice_draw",
    mode: "practice",
    dateKey: "2026-07-18",
    requestedSteps: 1,
    reason: "counted",
    rollBasisPoints: 0,
    candidateKeys: [
      "growth-nordic-crosses",
      "growth-tricolour-studio",
      "growth-bands-borders",
    ],
  }, new Date("2026-07-18T12:00:00.000Z"));
  assert.ok(award.claim);
  const selected = award.claim.candidates[0];
  assert.ok(selected);

  const claimed = await postGrowthClaim(
    opened.cookie,
    award.claim.id,
    { packKey: selected.key },
  );
  assert.equal(claimed.response.status, 200);
  assertPrivateMutation(claimed.response);
  const claimedBody = await claimed.response.json() as GrowthStateResponse & {
    deduplicated: boolean;
    grant: { pack: { key: string } };
  };
  assert.equal(claimedBody.deduplicated, false);
  assert.equal(claimedBody.grant.pack.key, selected.key);

  const duplicate = await postGrowthClaim(
    opened.cookie,
    award.claim.id,
    { packKey: selected.key },
  );
  assert.equal(duplicate.response.status, 200);
  assertPrivateMutation(duplicate.response);
  assert.equal((await duplicate.response.json() as { deduplicated: boolean }).deduplicated, true);
});

test("private today/result routes enforce the frozen Bounty HTTP contract", async () => {
  const opened = await openToday();
  assertPrivateMutation(opened.response);
  assert.equal(opened.setCookies.length, 1);
  assert.equal(opened.body.board.dailyPrerequisite, "required");
  assert.deepEqual(opened.body.board.progress, { claimed: 0, total: 3 });
  assert.equal(opened.body.board.targets.length, 3);
  assert.equal(new Set(opened.body.board.targets.map((target) => target.targetKey)).size, 3);
  assert.equal(new Set(opened.body.board.targets.map((target) => target.flagCode)).size, 3);
  assert.equal(opened.body.board.targets.every((target) => target.threshold === 65), true);
  assert.doesNotMatch(
    JSON.stringify(opened.body),
    /"(?:sessionId|ownerId|boardId|result_id|drawingDataUrl|rollBasisPoints)"\s*:/,
  );

  const target = opened.body.board.targets[0];
  assert.ok(target);
  const flag = flagCatalog.findFlag(target.flagCode);
  assert.ok(flag);
  const validBody = {
    puzzleId: target.puzzle.id,
    mode: "bounty",
    drawingDataUrl: flagPatternPngDataUrl(flag.pattern),
    flagModelVersion: target.puzzle.flagModelVersion,
    canonicalAssetHash: target.puzzle.canonicalAssetHash,
    bounty: {
      dateKey: opened.body.board.dateKey,
      targetKey: target.targetKey,
      rulesVersion: opened.body.board.rulesVersion,
    },
  };

  const missingOrigin = await postResult(opened.cookie, validBody, null);
  assert.equal(missingOrigin.response.status, 403);
  assert.equal(await errorCode(missingOrigin.response), "SAME_ORIGIN_REQUIRED");
  assertPrivateMutation(missingOrigin.response);

  const crossOrigin = await postResult(opened.cookie, validBody, "https://attacker.test");
  assert.equal(crossOrigin.response.status, 403);
  assert.equal(await errorCode(crossOrigin.response), "SAME_ORIGIN_REQUIRED");

  const noSession = await postResult(undefined, validBody);
  assert.equal(noSession.response.status, 401);
  assert.equal(await errorCode(noSession.response), "SESSION_REQUIRED");

  for (const invalid of [
    { ...validBody, unexpected: true },
    { ...validBody, bounty: { ...validBody.bounty, unexpected: true } },
    { ...validBody, bounty: undefined },
    { ...validBody, canonicalAssetHash: undefined },
    { ...validBody, flagModelVersion: undefined },
    { ...validBody, flagModelVersion: undefined, canonicalAssetHash: undefined },
    { ...validBody, packContentVersion: "pack-content-v1" },
  ]) {
    const rejected = await postResult(opened.cookie, invalid);
    assert.equal(rejected.response.status, 400);
    assert.equal(await errorCode(rejected.response), "INVALID_BOUNTY_REQUEST");
    assertPrivateMutation(rejected.response);
  }

  const locked = await postResult(opened.cookie, validBody);
  assert.equal(locked.response.status, 409);
  assert.equal(await errorCode(locked.response), "DAILY_DRAW_REQUIRED");

  await completeDaily(opened.cookie);
  const ready = await openToday(opened.cookie);
  assert.equal(ready.body.board.dailyPrerequisite, "complete");
  assert.equal(ready.body.board.progress.claimed, 0);

  const growthBefore = await getPrivateJson<GrowthStateResponse>(
    "/api/v1/growth",
    opened.cookie,
    () => growthRoute.GET(),
  );
  const result = await postResult(opened.cookie, validBody);
  assert.equal(result.response.status, 201);
  assertPrivateMutation(result.response);
  const submitted = await result.response.json() as ResultResponse;
  assert.equal(submitted.result.mode, "bounty");
  assert.equal(submitted.result.id, 0, "private numeric result ids must not cross the API");
  assert.equal(submitted.result.score, 100);
  assert.equal(submitted.growthAward, null, "a result submission has zero base Growth");
  assert.equal(submitted.packProgress, null);
  assert.equal(submitted.bounty?.threshold, 65);
  assert.equal(submitted.bounty?.claimable, true);
  assert.match(submitted.bounty?.resultId ?? "", /^[0-9a-f-]{36}$/i);

  const afterResult = await openToday(opened.cookie);
  assert.equal(afterResult.body.board.progress.claimed, 0, "qualifying results need an explicit claim");
  assert.equal(afterResult.body.board.targets[0]?.bestScore, 100);
  assert.equal(
    afterResult.body.board.targets[0]?.claimableResultId,
    submitted.bounty?.resultId,
  );
  const growthAfter = await getPrivateJson<GrowthStateResponse>(
    "/api/v1/growth",
    opened.cookie,
    () => growthRoute.GET(),
  );
  assert.equal(growthAfter.progress.totalGrowthSteps, growthBefore.progress.totalGrowthSteps);
  assert.equal(growthAfter.progress.eligiblePlayCount, growthBefore.progress.eligiblePlayCount);
});

test("target claims are atomic at 64/65, idempotent, independent, and award +1/+1/+3", async () => {
  const opened = await openToday();
  await completeDaily(opened.cookie);
  const ready = await openToday(opened.cookie);
  const { dateKey } = ready.body.board;
  const sessionId = sessionIdFromCookie(opened.cookie);
  const growthBefore = await getPrivateJson<GrowthStateResponse>(
    "/api/v1/growth",
    opened.cookie,
    () => growthRoute.GET(),
  );

  const noSessionRequest: BountyClaimRequest = {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: ready.body.board.targets[0]!.targetKey,
    resultId: randomUUID(),
  };
  const noSession = await postClaim(undefined, dateKey, noSessionRequest);
  assert.equal(noSession.response.status, 401);
  assert.equal(await errorCode(noSession.response), "SESSION_REQUIRED");

  const crossOrigin = await postClaim(
    opened.cookie,
    dateKey,
    noSessionRequest,
    "https://attacker.test",
  );
  assert.equal(crossOrigin.response.status, 403);
  assert.equal(await errorCode(crossOrigin.response), "SAME_ORIGIN_REQUIRED");

  const malformed = await postClaim(opened.cookie, dateKey, {
    ...noSessionRequest,
    unexpected: true,
  });
  assert.equal(malformed.response.status, 400);
  assert.equal(await errorCode(malformed.response), "INVALID_BOUNTY_REQUEST");

  const low = await insertExactBountyResult(sessionId, dateKey, 0, 64);
  const lowClaim = await postClaim(opened.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: low.target.targetKey,
    resultId: low.resultKey,
  });
  assert.equal(lowClaim.response.status, 409);
  assert.equal(await errorCode(lowClaim.response), "BOUNTY_SCORE_TOO_LOW");
  assert.equal((await openToday(opened.cookie)).body.board.progress.claimed, 0);

  const exact = await insertExactBountyResult(sessionId, dateKey, 0, 65);
  const anotherFirst = await insertExactBountyResult(sessionId, dateKey, 0, 90);
  const outsider = await openToday();
  const stolen = await postClaim(outsider.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: exact.target.targetKey,
    resultId: exact.resultKey,
  });
  assert.equal(stolen.response.status, 409);
  assert.equal(await errorCode(stolen.response), "DAILY_DRAW_REQUIRED");

  await completeDaily(outsider.cookie);
  const stolenAfterDaily = await postClaim(outsider.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: exact.target.targetKey,
    resultId: exact.resultKey,
  });
  assert.equal(stolenAfterDaily.response.status, 409);
  assert.equal(await errorCode(stolenAfterDaily.response), "BOUNTY_RESULT_INELIGIBLE");

  const firstRequest: BountyClaimRequest = {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: exact.target.targetKey,
    resultId: exact.resultKey,
  };
  const concurrent = await Promise.all([
    postClaim(opened.cookie, dateKey, firstRequest),
    postClaim(opened.cookie, dateKey, firstRequest),
  ]);
  assert.deepEqual(concurrent.map(({ response }) => response.status), [200, 200]);
  concurrent.forEach(({ response }) => assertPrivateMutation(response));
  const concurrentBodies = await Promise.all(
    concurrent.map(({ response }) => response.json() as Promise<BountyClaimResponse>),
  );
  assert.deepEqual(
    concurrentBodies.map((body) => body.mutation.deduplicated).sort(),
    [false, true],
  );
  assert.equal(concurrentBodies[0]?.mutation.awardedSteps, 1);
  assert.equal(concurrentBodies[1]?.mutation.awardedSteps, 1);
  assert.equal(concurrentBodies[0]?.board.progress.claimed, 1);

  const second = await insertExactBountyResult(sessionId, dateKey, 1, 65);
  const idempotencyConflict = await postClaim(opened.cookie, dateKey, {
    action: "claim_target",
    requestId: firstRequest.requestId,
    targetKey: second.target.targetKey,
    resultId: second.resultKey,
  });
  assert.equal(idempotencyConflict.response.status, 409);
  assert.equal(await errorCode(idempotencyConflict.response), "IDEMPOTENCY_CONFLICT");

  const duplicateTarget = await postClaim(opened.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: anotherFirst.target.targetKey,
    resultId: anotherFirst.resultKey,
  });
  assert.equal(duplicateTarget.response.status, 409);
  assert.equal(await errorCode(duplicateTarget.response), "BOUNTY_TARGET_ALREADY_CLAIMED");

  const staleTabFlag = flagCatalog.findFlag(anotherFirst.target.flagCode);
  assert.ok(staleTabFlag);
  const staleTabResult = await postResult(opened.cookie, {
    puzzleId: bountyService.bountyPuzzleId(anotherFirst.board, anotherFirst.target),
    mode: "bounty",
    drawingDataUrl: flagPatternPngDataUrl(staleTabFlag.pattern),
    flagModelVersion: anotherFirst.target.flagModelVersion,
    canonicalAssetHash: anotherFirst.target.canonicalAssetHash,
    bounty: {
      dateKey,
      targetKey: anotherFirst.target.targetKey,
      rulesVersion: anotherFirst.board.rulesVersion,
    },
  });
  assert.equal(staleTabResult.response.status, 409);
  assert.equal(await errorCode(staleTabResult.response), "BOUNTY_TARGET_ALREADY_CLAIMED");

  const prematureReward = await postClaim(opened.cookie, dateKey, {
    action: "claim_reward",
    requestId: randomUUID(),
    selection: { kind: "all_owned" },
  });
  assert.equal(prematureReward.response.status, 409);
  assert.equal(await errorCode(prematureReward.response), "BOUNTY_REWARD_NOT_READY");

  const secondClaim = await postClaim(opened.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: second.target.targetKey,
    resultId: second.resultKey,
  });
  assert.equal(secondClaim.response.status, 200);
  const secondBody = await secondClaim.response.json() as BountyClaimResponse;
  assert.equal(secondBody.mutation.awardedSteps, 1);

  const third = await insertExactBountyResult(sessionId, dateKey, 2, 65);
  const thirdClaim = await postClaim(opened.cookie, dateKey, {
    action: "claim_target",
    requestId: randomUUID(),
    targetKey: third.target.targetKey,
    resultId: third.resultKey,
  });
  assert.equal(thirdClaim.response.status, 200);
  const thirdBody = await thirdClaim.response.json() as BountyClaimResponse;
  assert.equal(thirdBody.mutation.awardedSteps, 3);
  assert.equal(thirdBody.mutation.growthAward?.steps, 3);
  assert.equal(thirdBody.mutation.growthAward?.rollPercent, null);
  assert.doesNotMatch(
    JSON.stringify(thirdBody),
    /"(?:rollBasisPoints|ownerId|sessionId|boardId|requestDigest)"\s*:/,
  );
  assert.equal(thirdBody.board.progress.claimed, 3);
  assert.deepEqual(thirdBody.board.targets.map((target) => target.stepsAwarded), [1, 1, 3]);
  assert.equal(thirdBody.board.reward.status, "pending");

  const growthAfter = await getPrivateJson<GrowthStateResponse>(
    "/api/v1/growth",
    opened.cookie,
    () => growthRoute.GET(),
  );
  assert.equal(
    growthAfter.progress.totalGrowthSteps - growthBefore.progress.totalGrowthSteps,
    5,
  );
  assert.equal(
    growthAfter.progress.eligiblePlayCount - growthBefore.progress.eligiblePlayCount,
    3,
  );
  assert.equal(growthAfter.progress.practiceStepsToday, growthBefore.progress.practiceStepsToday);

  assert.ok(thirdBody.board.reward.status === "pending");
  const reset = new Date(thirdBody.board.endsAt);
  let selected = null as (typeof thirdBody.board.reward.choices)[number] | null;
  for (const choice of thirdBody.board.reward.choices) {
    const atReset = await packService.resolvePackAccess(sessionId, choice.key, reset);
    if (atReset.accessStatus === "locked") {
      selected = choice;
      break;
    }
  }
  assert.ok(selected, "Expected a non-Event Growth Pack choice for the temporary reward");
  const rewardRequest: BountyClaimRequest = {
    action: "claim_reward",
    requestId: randomUUID(),
    selection: { kind: "pack", packKey: selected.key },
  };
  const reward = await postClaim(opened.cookie, dateKey, rewardRequest);
  assert.equal(reward.response.status, 200);
  const rewardBody = await reward.response.json() as BountyClaimResponse;
  assert.equal(rewardBody.mutation.awardedSteps, null);
  assert.equal(rewardBody.mutation.growthAward, null);
  assert.equal(rewardBody.board.reward.status, "pack_granted");
  assert.ok(rewardBody.board.reward.status === "pack_granted");
  assert.equal(rewardBody.board.reward.pack.key, selected.key);
  assert.equal(rewardBody.board.reward.endsAt, thirdBody.board.endsAt);

  const rewardRetry = await postClaim(opened.cookie, dateKey, rewardRequest);
  assert.equal(rewardRetry.response.status, 200);
  assert.equal(
    (await rewardRetry.response.json() as BountyClaimResponse).mutation.deduplicated,
    true,
  );
  const rewardConflict = await postClaim(opened.cookie, dateKey, {
    ...rewardRequest,
    selection: { kind: "all_owned" },
  });
  assert.equal(rewardConflict.response.status, 409);
  assert.equal(await errorCode(rewardConflict.response), "IDEMPOTENCY_CONFLICT");

  const ownerPack = await getPrivateJson<PackDetailResponse>(
    `/api/v1/packs/${selected.slug}`,
    opened.cookie,
    (request) => packDetailRoute.GET(request, {
      params: Promise.resolve({ slug: selected.slug }),
    }),
  );
  assert.equal(ownerPack.pack.accessStatus, "bounty");
  assert.equal(ownerPack.pack.accessSource, "bounty");
  assert.equal(ownerPack.pack.accessEndsAt, thirdBody.board.endsAt);

  const outsiderPack = await getPrivateJson<PackDetailResponse>(
    `/api/v1/packs/${selected.slug}`,
    outsider.cookie,
    (request) => packDetailRoute.GET(request, {
      params: Promise.resolve({ slug: selected.slug }),
    }),
  );
  assert.equal(outsiderPack.pack.accessStatus, "locked");
  assert.equal(outsiderPack.pack.accessSource, null);

  const expiredPack = await packService.getPackDetail(sessionId, selected.slug, reset);
  assert.equal(expiredPack.pack.accessStatus, "locked");
  assert.equal(expiredPack.pack.accessSource, null);
  assert.equal(expiredPack.pack.accessEndsAt, null);

  const previousDate = new Date(Date.parse(`${dateKey}T00:00:00.000Z`) - 86_400_000)
    .toISOString()
    .slice(0, 10);
  const expiredClaim = await postClaim(opened.cookie, previousDate, firstRequest);
  assert.equal(expiredClaim.response.status, 410);
  assert.equal(await errorCode(expiredClaim.response), "BOUNTY_BOARD_EXPIRED");
});

test("Bounty attempts remain absent from Stats, Gallery, sharing, and expired result writes", async () => {
  const opened = await openToday();
  await completeDaily(opened.cookie);
  const ready = await openToday(opened.cookie);
  const sessionId = sessionIdFromCookie(opened.cookie);
  const baselineStats = await getPrivateJson<StatsResponse>(
    "/api/v1/stats/me?mode=all",
    opened.cookie,
    (request) => statsRoute.GET(request),
  );
  const baselineGallery = await getPrivateJson<GalleryResponse>(
    "/api/v1/gallery?limit=24",
    opened.cookie,
    (request) => galleryRoute.GET(request),
  );

  const bounty = await insertExactBountyResult(
    sessionId,
    ready.body.board.dateKey,
    0,
    99,
  );
  const afterStats = await getPrivateJson<StatsResponse>(
    "/api/v1/stats/me?mode=all",
    opened.cookie,
    (request) => statsRoute.GET(request),
  );
  assert.deepEqual(afterStats.stats, baselineStats.stats);
  assert.deepEqual(afterStats.dashboard.overview, baselineStats.dashboard.overview);
  assert.deepEqual(afterStats.dashboard.periods, baselineStats.dashboard.periods);
  assert.deepEqual(afterStats.dashboard.modes, baselineStats.dashboard.modes);

  const afterGallery = await getPrivateJson<GalleryResponse>(
    "/api/v1/gallery?limit=24",
    opened.cookie,
    (request) => galleryRoute.GET(request),
  );
  assert.equal(afterGallery.total, baselineGallery.total);
  assert.deepEqual(
    afterGallery.items.map((item) => item.id),
    baselineGallery.items.map((item) => item.id),
  );
  assert.equal(afterGallery.items.some((item) => item.mode === "bounty"), false);
  assert.equal(afterGallery.filters.modes.includes("bounty"), false);

  const shareRequest = jsonRequest("/api/v1/shares", { resultId: bounty.row.id }, opened.cookie);
  const share = await inRequestScope(shareRequest, () => sharesRoute.POST(shareRequest));
  assert.equal(share.response.status, 404);
  assert.equal(await errorCode(share.response), "RESULT_NOT_FOUND");

  const previousDate = new Date(
    Date.parse(`${ready.body.board.dateKey}T00:00:00.000Z`) - 86_400_000,
  ).toISOString().slice(0, 10);
  const previousBoard = bountyModule.publishDailyBountyBoard(previousDate);
  const previousTarget = previousBoard.targets[0];
  assert.ok(previousTarget);
  const previousFlag = flagCatalog.findFlag(previousTarget.flagCode);
  assert.ok(previousFlag);
  const expired = await postResult(opened.cookie, {
    puzzleId: bountyService.bountyPuzzleId(previousBoard, previousTarget),
    mode: "bounty",
    drawingDataUrl: flagPatternPngDataUrl(previousFlag.pattern),
    flagModelVersion: previousTarget.flagModelVersion,
    canonicalAssetHash: previousTarget.canonicalAssetHash,
    bounty: {
      dateKey: previousDate,
      targetKey: previousTarget.targetKey,
      rulesVersion: previousBoard.rulesVersion,
    },
  });
  assert.equal(expired.response.status, 410);
  assert.equal(await errorCode(expired.response), "BOUNTY_BOARD_EXPIRED");
  assert.equal(
    (await databaseModule.getDatabase().listBountyResults(sessionId, (
      await databaseModule.getDatabase().findBountyBoard(ready.body.board.dateKey)
    )!.board.id)).length,
    1,
    "expired submissions must not write a second Bounty result",
  );
});
