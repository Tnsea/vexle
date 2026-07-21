import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_ACTIVITY_SECRET =
  "test-only-private-activity-secret-with-more-than-32-characters";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "b1111111-1111-4111-8111-111111111111";
const MEMBER = "b2222222-2222-4222-8222-222222222222";

type InboxRoute = typeof import("@/app/api/v1/activity/route");
type ReadRoute = typeof import("@/app/api/v1/activity/read/route");

let inboxRoute: InboxRoute;
let readRoute: ReadRoute;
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
    loadedInbox,
    loadedRead,
    loadedDatabase,
    loadedAccount,
    loadedFriend,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/activity/route"),
    import("@/app/api/v1/activity/read/route"),
    import("@/server/db"),
    import("@/server/account-service"),
    import("@/server/friend-invite-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  inboxRoute = moduleExports<InboxRoute>(loadedInbox);
  readRoute = moduleExports<ReadRoute>(loadedRead);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  accountService = moduleExports<typeof import("@/server/account-service")>(loadedAccount);
  friendService = moduleExports<typeof import("@/server/friend-invite-service")>(loadedFriend);
  createRequestStore = moduleExports<{ createRequestStoreForAPI: (...args: unknown[]) => unknown }>(loadedRequestStore).createRequestStoreForAPI;
  const workStorage = moduleExports<{ workAsyncStorage: { run: typeof runWithWorkStore } }>(loadedWorkStorage).workAsyncStorage;
  runWithWorkStore = workStorage.run.bind(workStorage);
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

async function errorCode(response: Response) {
  return ((await response.json()) as { error: { code: string } }).error.code;
}

async function acceptedFriend() {
  const now = new Date("2026-07-19T12:00:00.000Z");
  const database = databaseModule.getDatabase();
  await database.ensureSession(OWNER, now.getTime());
  await database.ensureSession(MEMBER, now.getTime());
  await accountService.createRecoveryProfile(OWNER, now);
  await accountService.createRecoveryProfile(MEMBER, now);
  await database.updateRankingProfile(MEMBER, {
    display_name: "API Activity Member",
    display_name_key: "api activity member",
    ranking_visible: true,
  });
  const invite = await friendService.createOrRotateFriendInvite(
    OWNER,
    "b3333333-3333-4333-8333-333333333333",
    "create",
    ORIGIN,
    now,
  );
  await friendService.acceptFriendInvite(
    invite.invite!.url.split("/").at(-1)!,
    MEMBER,
    "b4444444-4444-4444-8444-444444444444",
    new Date(now.getTime() + 100),
  );
}

test("Private Activity routes are cookie-private, strict, bounded and same-origin", async () => {
  const anonymousRequest = request("/api/v1/activity");
  const anonymous = await scoped(anonymousRequest, () => inboxRoute.GET());
  assert.equal(anonymous.response.status, 200);
  assertPrivate(anonymous.response);
  assert.equal((await anonymous.response.json() as { accountRequired: boolean }).accountRequired, true);
  assert.deepEqual(anonymous.setCookies, []);

  await acceptedFriend();
  const ownerCookie = `vexle_session=${OWNER}`;
  const inboxRequest = request("/api/v1/activity", { cookie: ownerCookie });
  const inbox = await scoped(inboxRequest, () => inboxRoute.GET());
  assert.equal(inbox.response.status, 200);
  assertPrivate(inbox.response);
  const state = await inbox.response.json() as {
    unreadCount: number;
    events: Array<{ eventKey: string; body: string }>;
  };
  assert.equal(state.unreadCount, 1);
  assert.match(state.events[0]?.eventKey ?? "", /^[A-Za-z0-9_-]{43}$/);
  assert.match(state.events[0]?.body ?? "", /API Activity Member/);

  const noOriginRequest = request("/api/v1/activity/read", {
    method: "POST",
    cookie: ownerCookie,
    origin: null,
    body: {
      action: "mark-one",
      eventKey: state.events[0]!.eventKey,
      requestId: "b5555555-5555-4555-8555-555555555555",
    },
  });
  const noOrigin = await scoped(noOriginRequest, () => readRoute.POST(noOriginRequest));
  assert.equal(noOrigin.response.status, 403);
  assert.equal(await errorCode(noOrigin.response), "ORIGIN_REQUIRED");

  const extraRequest = request("/api/v1/activity/read", {
    method: "POST",
    cookie: ownerCookie,
    body: {
      action: "mark-all",
      requestId: "b6666666-6666-4666-8666-666666666666",
      reward: true,
    },
  });
  const extra = await scoped(extraRequest, () => readRoute.POST(extraRequest));
  assert.equal(extra.response.status, 400);
  assert.equal(await errorCode(extra.response), "INVALID_REQUEST");

  const oversizedRequest = new Request(`${ORIGIN}/api/v1/activity/read`, {
    method: "POST",
    headers: { origin: ORIGIN, "content-type": "application/json", cookie: ownerCookie },
    body: JSON.stringify({ action: "mark-all", padding: "x".repeat(1_100) }),
  });
  const oversized = await scoped(oversizedRequest, () => readRoute.POST(oversizedRequest));
  assert.equal(oversized.response.status, 413);
  assert.equal(await errorCode(oversized.response), "PAYLOAD_TOO_LARGE");

  const markRequest = request("/api/v1/activity/read", {
    method: "POST",
    cookie: ownerCookie,
    body: {
      action: "mark-one",
      eventKey: state.events[0]!.eventKey,
      requestId: "b7777777-7777-4777-8777-777777777777",
    },
  });
  const marked = await scoped(markRequest, () => readRoute.POST(markRequest));
  assert.equal(marked.response.status, 200);
  assertPrivate(marked.response);
  assert.equal((await marked.response.json() as { unreadCount: number }).unreadCount, 0);
  assert.deepEqual(marked.setCookies, []);
});
