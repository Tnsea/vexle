import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";
process.env.VEXLE_SOCIAL_SAFETY_SECRET =
  "test-only-social-safety-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "91111111-1111-4111-8111-111111111111";
const MEMBER = "92222222-2222-4222-8222-222222222222";

type StateRoute = typeof import("@/app/api/v1/social-safety/route");
type BlockRoute = typeof import("@/app/api/v1/social-safety/blocks/route");
type ReportRoute = typeof import("@/app/api/v1/social-safety/reports/route");

let stateRoute: StateRoute;
let blockRoute: BlockRoute;
let reportRoute: ReportRoute;
let databaseModule: typeof import("@/server/db");
let accountService: typeof import("@/server/account-service");
let friendService: typeof import("@/server/friend-invite-service");
let createRequestStore: (...args: unknown[]) => unknown;
let runWithWorkStore: <Value>(store: unknown, callback: () => Value) => Value;
let runWithRequestStore: <Value>(store: unknown, callback: () => Value) => Value;

function moduleExports<Exports>(loaded: unknown): Exports {
  const record = loaded as Record<string, unknown>;
  return (Object.keys(record).length === 1 && record.default ? record.default : loaded) as Exports;
}

before(async () => {
  const [
    loadedState,
    loadedBlock,
    loadedReport,
    loadedDatabase,
    loadedAccount,
    loadedFriend,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/social-safety/route"),
    import("@/app/api/v1/social-safety/blocks/route"),
    import("@/app/api/v1/social-safety/reports/route"),
    import("@/server/db"),
    import("@/server/account-service"),
    import("@/server/friend-invite-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  stateRoute = moduleExports<StateRoute>(loadedState);
  blockRoute = moduleExports<BlockRoute>(loadedBlock);
  reportRoute = moduleExports<ReportRoute>(loadedReport);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  accountService = moduleExports<typeof import("@/server/account-service")>(loadedAccount);
  friendService = moduleExports<typeof import("@/server/friend-invite-service")>(loadedFriend);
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

function request(path: string, options: {
  method?: string;
  cookie?: string;
  origin?: string | null;
  body?: unknown;
} = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.method === "POST" && options.origin !== null) {
    headers.set("origin", options.origin ?? ORIGIN);
  }
  if (options.body !== undefined) headers.set("content-type", "application/json");
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
}

function assertPrivate(response: Response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

async function code(response: Response) {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

async function friendSubjectKey() {
  const database = databaseModule.getDatabase();
  await database.ensureSession(OWNER, Date.now());
  await database.ensureSession(MEMBER, Date.now());
  await accountService.createRecoveryProfile(OWNER);
  await accountService.createRecoveryProfile(MEMBER);
  await database.updateRankingProfile(MEMBER, {
    display_name: "API Safety Member",
    display_name_key: "api safety member",
    ranking_visible: true,
  });
  const invite = await friendService.createOrRotateFriendInvite(
    OWNER,
    "93333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
  );
  const token = invite.invite!.url.split("/").at(-1)!;
  await friendService.acceptFriendInvite(
    token,
    MEMBER,
    "94444444-4444-4444-8444-444444444444",
  );
  return (await friendService.getFriendInviteCenter(OWNER, ORIGIN)).connections[0]!.safetySubjectKey;
}

test("Social Safety routes are strict, same-origin, private and create no session on read", async () => {
  const anonymousRequest = request("/api/v1/social-safety");
  const anonymous = await scoped(anonymousRequest, () => stateRoute.GET());
  assert.equal(anonymous.response.status, 200);
  assertPrivate(anonymous.response);
  assert.equal((await anonymous.response.json() as { accountRequired: boolean }).accountRequired, true);
  assert.deepEqual(anonymous.setCookies, []);

  const subjectKey = await friendSubjectKey();
  const ownerCookie = `vexle_session=${OWNER}`;
  const noOriginRequest = request("/api/v1/social-safety/blocks", {
    method: "POST",
    cookie: ownerCookie,
    origin: null,
    body: { action: "block", subjectKey, requestId: "95555555-5555-4555-8555-555555555555" },
  });
  const noOrigin = await scoped(noOriginRequest, () => blockRoute.POST(noOriginRequest));
  assert.equal(noOrigin.response.status, 403);
  assert.equal(await code(noOrigin.response), "ORIGIN_REQUIRED");

  const extraRequest = request("/api/v1/social-safety/reports", {
    method: "POST",
    cookie: ownerCookie,
    body: {
      subjectKey,
      source: "friend",
      reason: "spam",
      requestId: "96666666-6666-4666-8666-666666666666",
      reward: true,
    },
  });
  const extra = await scoped(extraRequest, () => reportRoute.POST(extraRequest));
  assert.equal(extra.response.status, 400);
  assert.equal(await code(extra.response), "INVALID_REQUEST");

  const oversizedRequest = new Request(`${ORIGIN}/api/v1/social-safety/reports`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json" },
    body: JSON.stringify({ note: "x".repeat(1_100) }),
  });
  const oversized = await scoped(oversizedRequest, () => reportRoute.POST(oversizedRequest));
  assert.equal(oversized.response.status, 413);
  assert.equal(await code(oversized.response), "PAYLOAD_TOO_LARGE");
  assertPrivate(oversized.response);
  assert.deepEqual(oversized.setCookies, []);

  const reportRequest = request("/api/v1/social-safety/reports", {
    method: "POST",
    cookie: ownerCookie,
    body: {
      subjectKey,
      source: "friend",
      reason: "spam",
      note: "Repeated invite attempts",
      requestId: "97777777-7777-4777-8777-777777777777",
    },
  });
  const reported = await scoped(reportRequest, () => reportRoute.POST(reportRequest));
  assert.equal(reported.response.status, 201);
  assertPrivate(reported.response);
  assert.equal((await reported.response.json() as { received: boolean }).received, true);

  const blockRequest = request("/api/v1/social-safety/blocks", {
    method: "POST",
    cookie: ownerCookie,
    body: { action: "block", subjectKey, requestId: "98888888-8888-4888-8888-888888888888" },
  });
  const blocked = await scoped(blockRequest, () => blockRoute.POST(blockRequest));
  assert.equal(blocked.response.status, 200);
  assertPrivate(blocked.response);
  assert.equal((await blocked.response.json() as { blocks: unknown[] }).blocks.length, 1);
  assert.deepEqual(blocked.setCookies, []);

  const stateRequest = request("/api/v1/social-safety", { cookie: ownerCookie });
  const state = await scoped(stateRequest, () => stateRoute.GET());
  assert.equal(state.response.status, 200);
  assertPrivate(state.response);
  const stateBody = await state.response.json() as { blocks: Array<Record<string, unknown>> };
  assert.deepEqual(Object.keys(stateBody.blocks[0]!).sort(), ["blockedAt", "displayName", "subjectKey"]);
  assert.doesNotMatch(JSON.stringify(stateBody), new RegExp(`${MEMBER}|note|requestId`, "i"));
});
