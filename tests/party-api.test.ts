import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PARTY_SECRET =
  "test-only-party-api-secret-with-more-than-thirty-two-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";

type CreateRoute = typeof import("@/app/api/v1/party/lobbies/route");
type JoinCodeRoute = typeof import("@/app/api/v1/party/lobbies/join/route");
type PreviewRoute = typeof import("@/app/api/v1/party/invites/[token]/route");
type LobbyRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/route");
type EventsRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/events/route");
type VoteRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/rounds/[roundId]/votes/route");
type RecapRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/recap/route");
type RecapConsentRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/recap/consent/route");
type RecapPublicationRoute = typeof import("@/app/api/v1/party/lobbies/[lobbyId]/recap/publication/route");
type PublicRecapRoute = typeof import("@/app/api/v1/party/recaps/[token]/route");

let createRoute: CreateRoute;
let joinCodeRoute: JoinCodeRoute;
let previewRoute: PreviewRoute;
let lobbyRoute: LobbyRoute;
let eventsRoute: EventsRoute;
let voteRoute: VoteRoute;
let recapRoute: RecapRoute;
let recapConsentRoute: RecapConsentRoute;
let recapPublicationRoute: RecapPublicationRoute;
let publicRecapRoute: PublicRecapRoute;
let databaseModule: typeof import("@/server/db");
let createRequestStore: (...args: unknown[]) => unknown;
let runWithWorkStore: <Value>(store: unknown, callback: () => Value) => Value;
let runWithRequestStore: <Value>(store: unknown, callback: () => Value) => Value;

function moduleExports<Exports>(loaded: unknown): Exports {
  const record = loaded as Record<string, unknown>;
  return (Object.keys(record).length === 1 && record.default ? record.default : loaded) as Exports;
}

before(async () => {
  const [
    loadedCreate,
    loadedJoinCode,
    loadedPreview,
    loadedLobby,
    loadedEvents,
    loadedVote,
    loadedRecap,
    loadedRecapConsent,
    loadedRecapPublication,
    loadedPublicRecap,
    loadedDatabase,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/party/lobbies/route"),
    import("@/app/api/v1/party/lobbies/join/route"),
    import("@/app/api/v1/party/invites/[token]/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/events/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/rounds/[roundId]/votes/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/recap/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/recap/consent/route"),
    import("@/app/api/v1/party/lobbies/[lobbyId]/recap/publication/route"),
    import("@/app/api/v1/party/recaps/[token]/route"),
    import("@/server/db"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  createRoute = moduleExports<CreateRoute>(loadedCreate);
  joinCodeRoute = moduleExports<JoinCodeRoute>(loadedJoinCode);
  previewRoute = moduleExports<PreviewRoute>(loadedPreview);
  lobbyRoute = moduleExports<LobbyRoute>(loadedLobby);
  eventsRoute = moduleExports<EventsRoute>(loadedEvents);
  voteRoute = moduleExports<VoteRoute>(loadedVote);
  recapRoute = moduleExports<RecapRoute>(loadedRecap);
  recapConsentRoute = moduleExports<RecapConsentRoute>(loadedRecapConsent);
  recapPublicationRoute = moduleExports<RecapPublicationRoute>(loadedRecapPublication);
  publicRecapRoute = moduleExports<PublicRecapRoute>(loadedPublicRecap);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  createRequestStore = moduleExports<{ createRequestStoreForAPI: (...args: unknown[]) => unknown }>(loadedRequestStore).createRequestStoreForAPI;
  const workStorage = moduleExports<{ workAsyncStorage: { run: typeof runWithWorkStore } }>(loadedWorkStorage).workAsyncStorage;
  runWithWorkStore = workStorage.run.bind(workStorage);
  const workUnitStorage = moduleExports<{ workUnitAsyncStorage: { run: typeof runWithRequestStore } }>(loadedWorkUnitStorage).workUnitAsyncStorage;
  runWithRequestStore = workUnitStorage.run.bind(workUnitStorage);
});

afterEach(() => databaseModule.resetDatabaseForTests());

async function scoped(request: Request, handler: () => Response | Promise<Response>) {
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

function request(path: string, options: {
  method?: "GET" | "POST" | "PATCH" | "PUT";
  cookie?: string;
  origin?: string | null;
  contentType?: string;
  body?: string;
} = {}) {
  const method = options.method ?? "GET";
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (method !== "GET" && options.origin !== null) headers.set("origin", options.origin ?? ORIGIN);
  if (options.contentType) headers.set("content-type", options.contentType);
  return new Request(`${ORIGIN}${path}`, { method, headers, body: options.body });
}

function jsonRequest(
  path: string,
  method: "POST" | "PATCH" | "PUT",
  body: unknown,
  options: { cookie?: string; origin?: string | null } = {},
) {
  return request(path, {
    method,
    cookie: options.cookie,
    origin: options.origin,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function cookieFromSetCookie(value: string) {
  const match = /^vexle_session=([0-9a-f-]{36});/i.exec(value);
  assert.ok(match, `Expected a Vexle session cookie, received: ${value}`);
  return `vexle_session=${match[1]}`;
}

function assertPrivate(response: Response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive, nosnippet");
}

async function errorCode(response: Response) {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

test("Party routes create sessions only on explicit create/join and keep previews capability-safe", async () => {
  const missingOriginRequest = jsonRequest(
    "/api/v1/party/lobbies",
    "POST",
    { displayName: "API Host", requestId: "a1111111-1111-4111-8111-111111111111" },
    { origin: null },
  );
  const missingOrigin = await scoped(missingOriginRequest, () => createRoute.POST(missingOriginRequest));
  assert.equal(missingOrigin.response.status, 403);
  assert.deepEqual(missingOrigin.setCookies, []);

  const strictRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "API Host",
    requestId: "a1111111-1111-4111-8111-111111111111",
    referral: "forbidden",
  });
  const strict = await scoped(strictRequest, () => createRoute.POST(strictRequest));
  assert.equal(strict.response.status, 400);
  assert.equal(await errorCode(strict.response), "INVALID_REQUEST");
  assert.deepEqual(strict.setCookies, []);

  const createRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "API Host",
    requestId: "a1111111-1111-4111-8111-111111111111",
  });
  const created = await scoped(createRequest, () => createRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assertPrivate(created.response);
  assert.equal(created.setCookies.length, 1);
  const hostCookie = cookieFromSetCookie(created.setCookies[0]!);
  const createdBody = (await created.response.json()) as {
    lobby: { id: string };
    capability: { inviteUrl: string; roomCode: string };
  };
  const token = new URL(createdBody.capability.inviteUrl).pathname.split("/").filter(Boolean).at(-1)!;

  const previewRequest = request(`/api/v1/party/invites/${token}`, {
    cookie: "vexle_session=b2222222-2222-4222-8222-222222222222",
  });
  const preview = await scoped(previewRequest, () => previewRoute.GET(
    previewRequest,
    { params: Promise.resolve({ token }) },
  ));
  assert.equal(preview.response.status, 200);
  assert.equal(preview.response.headers.get("cache-control"), "no-store");
  assert.equal(preview.response.headers.get("vary"), null);
  assert.equal(preview.response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(preview.response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive, nosnippet");
  assert.deepEqual(preview.setCookies, []);
  const previewText = await preview.response.text();
  assert.doesNotMatch(previewText, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(previewText, /lobbyId|playerId|session|digest/i);

  const anonymousStateRequest = request(`/api/v1/party/lobbies/${createdBody.lobby.id}`);
  const anonymousState = await scoped(anonymousStateRequest, () => lobbyRoute.GET(
    anonymousStateRequest,
    { params: Promise.resolve({ lobbyId: createdBody.lobby.id }) },
  ));
  assert.equal(anonymousState.response.status, 404);
  assert.deepEqual(anonymousState.setCookies, []);

  const joinRequest = jsonRequest("/api/v1/party/lobbies/join", "POST", {
    roomCode: createdBody.capability.roomCode,
    displayName: "API Guest",
    requestId: "a3333333-3333-4333-8333-333333333333",
  });
  const joined = await scoped(joinRequest, () => joinCodeRoute.POST(joinRequest));
  assert.equal(joined.response.status, 200);
  assertPrivate(joined.response);
  assert.equal(joined.setCookies.length, 1);

  const hostStateRequest = request(`/api/v1/party/lobbies/${createdBody.lobby.id}`, { cookie: hostCookie });
  const hostState = await scoped(hostStateRequest, () => lobbyRoute.GET(
    hostStateRequest,
    { params: Promise.resolve({ lobbyId: createdBody.lobby.id }) },
  ));
  assert.equal(hostState.response.status, 200);
  assertPrivate(hostState.response);
  assert.deepEqual(hostState.setCookies, []);
});

test("Party Recall create and Host configuration bodies are strict and privately projected", async () => {
  const invalidDrawRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Strict Host",
    requestId: "a3111111-1111-4111-8111-111111111111",
    mode: "draw",
    recallDifficulty: "hard",
  });
  const invalidDraw = await scoped(invalidDrawRequest, () => createRoute.POST(invalidDrawRequest));
  assert.equal(invalidDraw.response.status, 400);
  assert.equal(await errorCode(invalidDraw.response), "INVALID_REQUEST");
  assert.deepEqual(invalidDraw.setCookies, []);

  const createRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Recall API Host",
    requestId: "a3222222-2222-4222-8222-222222222222",
    mode: "recall",
    recallDifficulty: "hard",
  });
  const created = await scoped(createRequest, () => createRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assertPrivate(created.response);
  const cookie = cookieFromSetCookie(created.setCookies[0]!);
  const body = (await created.response.json()) as {
    rulesVersion: string;
    lobby: { id: string; mode: string; recallDifficulty: string | null };
    capability: { inviteUrl: string };
  };
  assert.equal(body.rulesVersion, "party-recall-v1");
  assert.deepEqual(
    { mode: body.lobby.mode, recallDifficulty: body.lobby.recallDifficulty },
    { mode: "recall", recallDifficulty: "hard" },
  );

  const token = new URL(body.capability.inviteUrl).pathname.split("/").filter(Boolean).at(-1)!;
  const previewRequest = request(`/api/v1/party/invites/${token}`);
  const preview = await scoped(previewRequest, () => previewRoute.GET(
    previewRequest,
    { params: Promise.resolve({ token }) },
  ));
  const previewBody = (await preview.response.json()) as {
    invite: { mode: string; recallDifficulty: string | null };
  };
  assert.deepEqual(previewBody.invite, {
    status: "available",
    hostDisplayName: "Recall API Host",
    playerCount: 1,
    maxPlayers: 6,
    mode: "Recall Battle",
    recallDifficulty: "hard",
    poolTitle: "Classics",
    poolFlagCount: 16,
  });
  assert.deepEqual(preview.setCookies, []);

  const invalidConfigurationRequest = jsonRequest(
    `/api/v1/party/lobbies/${body.lobby.id}`,
    "PATCH",
    {
      action: "configure",
      mode: "draw",
      recallDifficulty: "easy",
      requestId: "a3333333-3333-4333-8333-333333333334",
    },
    { cookie },
  );
  const invalidConfiguration = await scoped(invalidConfigurationRequest, () => lobbyRoute.PATCH(
    invalidConfigurationRequest,
    { params: Promise.resolve({ lobbyId: body.lobby.id }) },
  ));
  assert.equal(invalidConfiguration.response.status, 400);
  assert.equal(await errorCode(invalidConfiguration.response), "INVALID_REQUEST");

  const configureRequest = jsonRequest(
    `/api/v1/party/lobbies/${body.lobby.id}`,
    "PATCH",
    {
      action: "configure",
      mode: "recall",
      recallDifficulty: "medium",
      requestId: "a3444444-4444-4444-8444-444444444444",
    },
    { cookie },
  );
  const configured = await scoped(configureRequest, () => lobbyRoute.PATCH(
    configureRequest,
    { params: Promise.resolve({ lobbyId: body.lobby.id }) },
  ));
  assert.equal(configured.response.status, 200);
  assertPrivate(configured.response);
  const configuredBody = (await configured.response.json()) as {
    lobby: { mode: string; recallDifficulty: string | null };
    players: Array<{ ready: boolean }>;
  };
  assert.equal(configuredBody.lobby.mode, "recall");
  assert.equal(configuredBody.lobby.recallDifficulty, "medium");
  assert.equal(configuredBody.players.every((player) => !player.ready), true);
});

test("Party Flag Pool IDs stay strict and return only viewer-safe summaries", async () => {
  const invalidPoolRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Pool API Host",
    requestId: "a3555555-5555-4555-8555-555555555555",
    poolId: "pack:../private",
  });
  const invalidPool = await scoped(invalidPoolRequest, () => createRoute.POST(invalidPoolRequest));
  assert.equal(invalidPool.response.status, 400);
  assert.equal(await errorCode(invalidPool.response), "INVALID_REQUEST");
  assert.deepEqual(invalidPool.setCookies, []);

  const createRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Pool API Host",
    requestId: "a3666666-6666-4666-8666-666666666666",
    poolId: "world",
  });
  const created = await scoped(createRequest, () => createRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assertPrivate(created.response);
  const cookie = cookieFromSetCookie(created.setCookies[0]!);
  const body = (await created.response.json()) as {
    lobby: { id: string; pool: { id: string; title: string; flagCount: number } };
    viewer: { poolOptions: Array<{ id: string }> };
  };
  assert.equal(body.lobby.pool.id, "world");
  assert.equal(body.lobby.pool.title, "Whole World");
  assert.equal(body.lobby.pool.flagCount > 16, true);
  const optionIds = body.viewer.poolOptions.map((pool) => pool.id);
  assert.equal(optionIds.includes("classics"), true);
  assert.equal(optionIds.includes("world"), true);
  assert.equal(optionIds.some((id) => id.startsWith("pack:")), false);
  const privateText = JSON.stringify(body);
  assert.doesNotMatch(privateText, /pool_flag_codes|poolFlagCodes|pool_digest|poolDigest/i);

  const misplacedPoolRequest = jsonRequest(
    `/api/v1/party/lobbies/${body.lobby.id}`,
    "PATCH",
    {
      action: "ready",
      ready: true,
      poolId: "classics",
      requestId: "a3777777-7777-4777-8777-777777777777",
    },
    { cookie },
  );
  const misplacedPool = await scoped(misplacedPoolRequest, () => lobbyRoute.PATCH(
    misplacedPoolRequest,
    { params: Promise.resolve({ lobbyId: body.lobby.id }) },
  ));
  assert.equal(misplacedPool.response.status, 400);
  assert.equal(await errorCode(misplacedPool.response), "INVALID_REQUEST");

  const unavailablePoolRequest = jsonRequest(
    `/api/v1/party/lobbies/${body.lobby.id}`,
    "PATCH",
    {
      action: "configure",
      mode: "draw",
      poolId: "pack:growth-circle-focus",
      requestId: "a3888888-8888-4888-8888-888888888888",
    },
    { cookie },
  );
  const unavailablePool = await scoped(unavailablePoolRequest, () => lobbyRoute.PATCH(
    unavailablePoolRequest,
    { params: Promise.resolve({ lobbyId: body.lobby.id }) },
  ));
  assert.equal(unavailablePool.response.status, 409);
  assert.equal(await errorCode(unavailablePool.response), "PARTY_POOL_UNAVAILABLE");
  assertPrivate(unavailablePool.response);
});

test("Party Spy create, preview and vote bodies keep exact capacity and strict private boundaries", async () => {
  const invalidCreateRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Spy API Host",
    requestId: "b1111111-1111-4111-8111-111111111111",
    mode: "spy",
    recallDifficulty: "easy",
  });
  const invalidCreate = await scoped(invalidCreateRequest, () =>
    createRoute.POST(invalidCreateRequest),
  );
  assert.equal(invalidCreate.response.status, 400);
  assert.equal(await errorCode(invalidCreate.response), "INVALID_REQUEST");
  assertPrivate(invalidCreate.response);

  const createRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Spy API Host",
    requestId: "b1222222-2222-4222-8222-222222222222",
    mode: "spy",
  });
  const created = await scoped(createRequest, () => createRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assertPrivate(created.response);
  const cookie = cookieFromSetCookie(created.setCookies[0]!);
  const body = (await created.response.json()) as {
    rulesVersion: string;
    lobby: { id: string; mode: string; maxPlayers: number; maxRounds: number };
    capability: { inviteUrl: string };
  };
  assert.equal(body.rulesVersion, "party-spy-v1");
  assert.deepEqual(
    {
      mode: body.lobby.mode,
      maxPlayers: body.lobby.maxPlayers,
      maxRounds: body.lobby.maxRounds,
    },
    { mode: "spy", maxPlayers: 4, maxRounds: 4 },
  );

  const token = new URL(body.capability.inviteUrl).pathname.split("/").filter(Boolean).at(-1)!;
  const previewRequest = request(`/api/v1/party/invites/${token}`);
  const preview = await scoped(previewRequest, () => previewRoute.GET(
    previewRequest,
    { params: Promise.resolve({ token }) },
  ));
  const previewBody = (await preview.response.json()) as {
    rulesVersion: string;
    invite: Record<string, unknown>;
  };
  assert.equal(previewBody.rulesVersion, "party-spy-v1");
  assert.deepEqual(previewBody.invite, {
    status: "available",
    hostDisplayName: "Spy API Host",
    playerCount: 1,
    maxPlayers: 4,
    mode: "Spy",
    recallDifficulty: null,
    poolTitle: "Classics",
    poolFlagCount: 16,
  });
  assert.deepEqual(preview.setCookies, []);

  const lobbyId = body.lobby.id;
  const roundId = "b1333333-3333-4333-8333-333333333333";
  const targetPlayerId = "b1444444-4444-4444-8444-444444444444";
  const requestId = "b1555555-5555-4555-8555-555555555555";
  const foreignRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/rounds/${roundId}/votes`,
    "POST",
    { targetPlayerId, requestId },
    { cookie, origin: "https://attacker.test" },
  );
  const foreign = await scoped(foreignRequest, () => voteRoute.POST(
    foreignRequest,
    { params: Promise.resolve({ lobbyId, roundId }) },
  ));
  assert.equal(foreign.response.status, 403);
  assertPrivate(foreign.response);

  const nonJsonRequest = request(
    `/api/v1/party/lobbies/${lobbyId}/rounds/${roundId}/votes`,
    { method: "POST", cookie, body: JSON.stringify({ targetPlayerId, requestId }) },
  );
  const nonJson = await scoped(nonJsonRequest, () => voteRoute.POST(
    nonJsonRequest,
    { params: Promise.resolve({ lobbyId, roundId }) },
  ));
  assert.equal(nonJson.response.status, 415);
  assert.equal(await errorCode(nonJson.response), "JSON_REQUIRED");

  const strictRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/rounds/${roundId}/votes`,
    "POST",
    { targetPlayerId, requestId, voteCount: 99 },
    { cookie },
  );
  const strict = await scoped(strictRequest, () => voteRoute.POST(
    strictRequest,
    { params: Promise.resolve({ lobbyId, roundId }) },
  ));
  assert.equal(strict.response.status, 400);
  assert.equal(await errorCode(strict.response), "INVALID_REQUEST");

  const largeRequest = request(
    `/api/v1/party/lobbies/${lobbyId}/rounds/${roundId}/votes`,
    {
      method: "POST",
      cookie,
      contentType: "application/json",
      body: JSON.stringify({ targetPlayerId, requestId, padding: "x".repeat(600) }),
    },
  );
  const large = await scoped(largeRequest, () => voteRoute.POST(
    largeRequest,
    { params: Promise.resolve({ lobbyId, roundId }) },
  ));
  assert.equal(large.response.status, 413);
  assert.equal(await errorCode(large.response), "PAYLOAD_TOO_LARGE");
  assertPrivate(large.response);
});

test("Party private mutations enforce origin/content type and SSE resumes in sequence", async () => {
  const createRequest = jsonRequest("/api/v1/party/lobbies", "POST", {
    displayName: "Stream Host",
    requestId: "a4444444-4444-4444-8444-444444444444",
  });
  const created = await scoped(createRequest, () => createRoute.POST(createRequest));
  const cookie = cookieFromSetCookie(created.setCookies[0]!);
  const body = (await created.response.json()) as { lobby: { id: string } };
  const lobbyId = body.lobby.id;

  const foreignRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}`,
    "PATCH",
    { action: "ready", ready: true, requestId: "a5555555-5555-4555-8555-555555555555" },
    { cookie, origin: "https://attacker.test" },
  );
  const foreign = await scoped(foreignRequest, () => lobbyRoute.PATCH(
    foreignRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(foreign.response.status, 403);
  assertPrivate(foreign.response);

  const noJsonRequest = request(`/api/v1/party/lobbies/${lobbyId}`, {
    method: "PATCH",
    cookie,
    body: JSON.stringify({ action: "heartbeat", requestId: "a6666666-6666-4666-8666-666666666666" }),
  });
  const noJson = await scoped(noJsonRequest, () => lobbyRoute.PATCH(
    noJsonRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(noJson.response.status, 415);
  assert.equal(await errorCode(noJson.response), "JSON_REQUIRED");

  const readyRequest = jsonRequest(`/api/v1/party/lobbies/${lobbyId}`, "PATCH", {
    action: "ready",
    ready: true,
    requestId: "a7777777-7777-4777-8777-777777777777",
  }, { cookie });
  const ready = await scoped(readyRequest, () => lobbyRoute.PATCH(
    readyRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(ready.response.status, 200);
  assertPrivate(ready.response);

  const eventsRequest = request(`/api/v1/party/lobbies/${lobbyId}/events?after=0`, { cookie });
  const events = await scoped(eventsRequest, () => eventsRoute.GET(
    eventsRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(events.response.status, 200);
  assert.equal(events.response.headers.get("content-type"), "text/event-stream; charset=utf-8");
  assert.equal(events.response.headers.get("cache-control"), "private, no-store, no-transform");
  assert.equal(events.response.headers.get("vary"), "Cookie");
  const stream = await events.response.text();
  assert.match(stream, /^retry: 3000/m);
  assert.match(stream, /: keepalive/);
  assert.match(stream, /id: 1\nevent: lobby\.state/);
  assert.match(stream, /event: lobby\.player\.ready/);
  assert.ok(stream.indexOf("id: 1") < stream.indexOf("id: 2"));

  const resumedRequest = request(`/api/v1/party/lobbies/${lobbyId}/events?after=1`, { cookie });
  const resumed = await scoped(resumedRequest, () => eventsRoute.GET(
    resumedRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  const resumedText = await resumed.response.text();
  assert.doesNotMatch(resumedText, /id: 1\n/);
  assert.match(resumedText, /id: 2\n/);
});

test("Party Recap routes preserve private mutation and cookie-invariant public boundaries", async () => {
  const lobbyId = "c1111111-1111-4111-8111-111111111111";

  const privateRequest = request(`/api/v1/party/lobbies/${lobbyId}/recap`);
  const privateRecap = await scoped(privateRequest, () => recapRoute.GET(
    privateRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(privateRecap.response.status, 404);
  assert.equal(await errorCode(privateRecap.response), "PARTY_RECAP_UNAVAILABLE");
  assertPrivate(privateRecap.response);
  assert.deepEqual(privateRecap.setCookies, []);

  const foreignConsentRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/recap/consent`,
    "POST",
    { action: "consent", requestId: "c1222222-2222-4222-8222-222222222222" },
    { origin: "https://attacker.test" },
  );
  const foreignConsent = await scoped(foreignConsentRequest, () => recapConsentRoute.POST(
    foreignConsentRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(foreignConsent.response.status, 403);
  assertPrivate(foreignConsent.response);
  assert.deepEqual(foreignConsent.setCookies, []);

  const nonJsonConsentRequest = request(
    `/api/v1/party/lobbies/${lobbyId}/recap/consent`,
    {
      method: "POST",
      body: JSON.stringify({
        action: "consent",
        requestId: "c1333333-3333-4333-8333-333333333333",
      }),
    },
  );
  const nonJsonConsent = await scoped(nonJsonConsentRequest, () => recapConsentRoute.POST(
    nonJsonConsentRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(nonJsonConsent.response.status, 415);
  assert.equal(await errorCode(nonJsonConsent.response), "JSON_REQUIRED");
  assertPrivate(nonJsonConsent.response);

  const strictConsentRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/recap/consent`,
    "POST",
    {
      action: "consent",
      requestId: "c1444444-4444-4444-8444-444444444444",
      publishAutomatically: true,
    },
  );
  const strictConsent = await scoped(strictConsentRequest, () => recapConsentRoute.POST(
    strictConsentRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(strictConsent.response.status, 400);
  assert.equal(await errorCode(strictConsent.response), "INVALID_REQUEST");
  assertPrivate(strictConsent.response);

  const foreignPublicationRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/recap/publication`,
    "POST",
    { action: "publish", requestId: "c1555555-5555-4555-8555-555555555555" },
    { origin: "https://attacker.test" },
  );
  const foreignPublication = await scoped(foreignPublicationRequest, () => recapPublicationRoute.POST(
    foreignPublicationRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(foreignPublication.response.status, 403);
  assertPrivate(foreignPublication.response);

  const strictPublicationRequest = jsonRequest(
    `/api/v1/party/lobbies/${lobbyId}/recap/publication`,
    "POST",
    {
      action: "rotate",
      requestId: "c1666666-6666-4666-8666-666666666666",
      ttlDays: 90,
    },
  );
  const strictPublication = await scoped(strictPublicationRequest, () => recapPublicationRoute.POST(
    strictPublicationRequest,
    { params: Promise.resolve({ lobbyId }) },
  ));
  assert.equal(strictPublication.response.status, 400);
  assert.equal(await errorCode(strictPublication.response), "INVALID_REQUEST");
  assertPrivate(strictPublication.response);

  const token = "A".repeat(43);
  const publicRequest = request(`/api/v1/party/recaps/${token}`, {
    cookie: "vexle_session=c1777777-7777-4777-8777-777777777777",
  });
  const publicRecap = await scoped(publicRequest, () => publicRecapRoute.GET(
    publicRequest,
    { params: Promise.resolve({ token }) },
  ));
  assert.equal(publicRecap.response.status, 404);
  assert.equal(await errorCode(publicRecap.response), "PARTY_RECAP_UNAVAILABLE");
  assert.equal(publicRecap.response.headers.get("cache-control"), "no-store");
  assert.equal(publicRecap.response.headers.get("vary"), null);
  assert.equal(publicRecap.response.headers.get("set-cookie"), null);
  assert.equal(publicRecap.response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(
    publicRecap.response.headers.get("x-robots-tag"),
    "noindex, nofollow, noarchive, nosnippet",
  );
  assert.deepEqual(publicRecap.setCookies, []);
});
