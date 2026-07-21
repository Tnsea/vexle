import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_LEAGUE_SECRET =
  "test-only-private-league-api-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "81111111-1111-4111-8111-111111111111";
const JOINER = "85555555-5555-4555-8555-555555555555";

type CenterRoute = typeof import("@/app/api/v1/leagues/route");
type PublicRoute = typeof import("@/app/api/v1/leagues/invites/[token]/route");
type JoinRoute = typeof import("@/app/api/v1/leagues/invites/[token]/join/route");

let centerRoute: CenterRoute;
let publicRoute: PublicRoute;
let joinRoute: JoinRoute;
let databaseModule: typeof import("@/server/db");
let accountService: typeof import("@/server/account-service");
let createRequestStore: (...args: unknown[]) => unknown;
let runWithWorkStore: <Value>(store: unknown, callback: () => Value) => Value;
let runWithRequestStore: <Value>(store: unknown, callback: () => Value) => Value;

function moduleExports<Exports>(loaded: unknown): Exports {
  const record = loaded as Record<string, unknown>;
  return (Object.keys(record).length === 1 && record.default ? record.default : loaded) as Exports;
}

before(async () => {
  const [loadedCenter, loadedPublic, loadedJoin, loadedDatabase, loadedAccount, loadedRequestStore, loadedWorkStorage, loadedWorkUnitStorage] = await Promise.all([
    import("@/app/api/v1/leagues/route"),
    import("@/app/api/v1/leagues/invites/[token]/route"),
    import("@/app/api/v1/leagues/invites/[token]/join/route"),
    import("@/server/db"),
    import("@/server/account-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  centerRoute = moduleExports<CenterRoute>(loadedCenter);
  publicRoute = moduleExports<PublicRoute>(loadedPublic);
  joinRoute = moduleExports<JoinRoute>(loadedJoin);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  accountService = moduleExports<typeof import("@/server/account-service")>(loadedAccount);
  createRequestStore = moduleExports<{ createRequestStoreForAPI: (...args: unknown[]) => unknown }>(loadedRequestStore).createRequestStoreForAPI;
  runWithWorkStore = moduleExports<{ workAsyncStorage: { run: typeof runWithWorkStore } }>(loadedWorkStorage).workAsyncStorage.run.bind(
    moduleExports<{ workAsyncStorage: { run: typeof runWithWorkStore } }>(loadedWorkStorage).workAsyncStorage,
  );
  const workUnit = moduleExports<{ workUnitAsyncStorage: { run: typeof runWithRequestStore } }>(loadedWorkUnitStorage).workUnitAsyncStorage;
  runWithRequestStore = workUnit.run.bind(workUnit);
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

function request(path: string, options: { method?: string; cookie?: string; origin?: string | null; body?: unknown } = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.method === "POST") headers.set("origin", options.origin ?? ORIGIN);
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

test("League APIs keep anonymous preview cookie-invariant and mutations private/same-origin", async () => {
  const now = new Date("2026-07-18T12:00:00.000Z");
  const database = databaseModule.getDatabase();
  await database.ensureSession(OWNER, now.getTime());
  await accountService.createRecoveryProfile(OWNER, now);
  await database.updateRankingProfile(OWNER, {
    display_name: "API League Owner",
    display_name_key: "api league owner",
    ranking_visible: true,
  });

  const createRequest = request("/api/v1/leagues", {
    method: "POST",
    cookie: `vexle_session=${OWNER}`,
    body: {
      name: "API Flag Club",
      joinPolicy: "approval",
      requestId: "82222222-2222-4222-8222-222222222222",
    },
  });
  const created = await scoped(createRequest, () => centerRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assert.equal(created.response.headers.get("cache-control"), "private, no-store");
  assert.equal(created.response.headers.get("vary"), "Cookie");
  assert.equal(created.response.headers.get("referrer-policy"), "no-referrer");
  const createdBody = await created.response.json() as { invite: { url: string; code: string } };
  const token = new URL(createdBody.invite.url).pathname.split("/").filter(Boolean).at(-1)!;
  assert.equal(token, createdBody.invite.code);

  const previewRequest = request(`/api/v1/leagues/invites/${token}`);
  const preview = await scoped(previewRequest, () => publicRoute.GET(
    previewRequest,
    { params: Promise.resolve({ token }) },
  ));
  assert.equal(preview.response.status, 200);
  assert.deepEqual(preview.setCookies, []);
  assert.equal(preview.response.headers.get("set-cookie"), null);
  assert.equal(preview.response.headers.get("cache-control"), "private, no-store");
  assert.equal(preview.response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(preview.response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  const previewText = await preview.response.text();
  assert.doesNotMatch(previewText, new RegExp(token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.doesNotMatch(previewText, /session|email|oauth|digest/i);

  const joinRequest = request(`/api/v1/leagues/invites/${token}/join`, {
    method: "POST",
    body: { requestId: "83333333-3333-4333-8333-333333333333" },
  });
  const join = await scoped(joinRequest, () => joinRoute.POST(
    joinRequest,
    { params: Promise.resolve({ token }) },
  ));
  assert.equal(join.response.status, 409);
  assert.deepEqual(join.setCookies, []);
  assert.equal(join.response.headers.get("set-cookie"), null);
  assert.equal(join.response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.equal((await join.response.json() as { error: { code: string } }).error.code, "RECOVERY_PROFILE_REQUIRED");

  await database.ensureSession(JOINER, now.getTime());
  await accountService.createRecoveryProfile(JOINER, now);
  await database.updateRankingProfile(JOINER, {
    display_name: "API League Joiner",
    display_name_key: "api league joiner",
    ranking_visible: true,
  });
  const eligibleJoinRequest = request(`/api/v1/leagues/invites/${token}/join`, {
    method: "POST",
    cookie: `vexle_session=${JOINER}`,
    body: { requestId: "86666666-6666-4666-8666-666666666666" },
  });
  const eligibleJoin = await scoped(eligibleJoinRequest, () => joinRoute.POST(
    eligibleJoinRequest,
    { params: Promise.resolve({ token }) },
  ));
  assert.equal(eligibleJoin.response.status, 200);
  assert.equal(eligibleJoin.response.headers.get("cache-control"), "private, no-store");
  assert.equal(eligibleJoin.response.headers.get("vary"), "Cookie");
  assert.equal(eligibleJoin.response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(eligibleJoin.response.headers.get("x-robots-tag"), "noindex, nofollow, noarchive");
  assert.equal((await eligibleJoin.response.json() as { outcome: string }).outcome, "pending");

  const emptyRequest = request("/api/v1/leagues");
  const empty = await scoped(emptyRequest, () => centerRoute.GET());
  assert.equal(empty.response.status, 200);
  assert.deepEqual(empty.setCookies, []);
  assert.equal((await empty.response.json() as { prerequisites: { accountConnected: boolean } }).prerequisites.accountConnected, false);

  const foreignRequest = request("/api/v1/leagues", {
    method: "POST",
    cookie: `vexle_session=${OWNER}`,
    origin: "https://attacker.example",
    body: {
      name: "Blocked Club",
      joinPolicy: "open",
      requestId: "84444444-4444-4444-8444-444444444444",
    },
  });
  const foreign = await scoped(foreignRequest, () => centerRoute.POST(foreignRequest));
  assert.equal(foreign.response.status, 403);
});
