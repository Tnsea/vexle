import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_FRIEND_INVITE_SECRET =
  "test-only-friend-invite-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & {
  AsyncLocalStorage?: typeof AsyncLocalStorage;
};
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "51111111-1111-4111-8111-111111111111";

type MeRoute = typeof import("@/app/api/v1/friend-invites/me/route");
type MutationRoute = typeof import("@/app/api/v1/friend-invites/route");
type PublicRoute = typeof import("@/app/api/v1/friend-invites/[token]/route");
type AcceptRoute = typeof import("@/app/api/v1/friend-invites/[token]/accept/route");

let meRoute: MeRoute;
let mutationRoute: MutationRoute;
let publicRoute: PublicRoute;
let acceptRoute: AcceptRoute;
let databaseModule: typeof import("@/server/db");
let accountService: typeof import("@/server/account-service");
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
    loadedMe,
    loadedMutation,
    loadedPublic,
    loadedAccept,
    loadedDatabase,
    loadedAccountService,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/friend-invites/me/route"),
    import("@/app/api/v1/friend-invites/route"),
    import("@/app/api/v1/friend-invites/[token]/route"),
    import("@/app/api/v1/friend-invites/[token]/accept/route"),
    import("@/server/db"),
    import("@/server/account-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  meRoute = moduleExports<MeRoute>(loadedMe);
  mutationRoute = moduleExports<MutationRoute>(loadedMutation);
  publicRoute = moduleExports<PublicRoute>(loadedPublic);
  acceptRoute = moduleExports<AcceptRoute>(loadedAccept);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  accountService = moduleExports<typeof import("@/server/account-service")>(loadedAccountService);
  const requestStoreModule = moduleExports<{
    createRequestStoreForAPI: (...args: unknown[]) => unknown;
  }>(loadedRequestStore);
  const workStorageModule = moduleExports<{
    workAsyncStorage: { run: <Value>(store: unknown, callback: () => Value) => Value };
  }>(loadedWorkStorage);
  const workUnitStorageModule = moduleExports<{
    workUnitAsyncStorage: { run: <Value>(store: unknown, callback: () => Value) => Value };
  }>(loadedWorkUnitStorage);
  createRequestStore = requestStoreModule.createRequestStoreForAPI;
  runWithWorkStore = workStorageModule.workAsyncStorage.run.bind(workStorageModule.workAsyncStorage);
  runWithRequestStore = workUnitStorageModule.workUnitAsyncStorage.run.bind(
    workUnitStorageModule.workUnitAsyncStorage,
  );
});

afterEach(() => databaseModule.resetDatabaseForTests());

async function scoped(
  request: Request,
  handler: () => Response | Promise<Response>,
) {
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
  contentType?: string;
  body?: string;
} = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.origin !== null && options.method === "POST") {
    headers.set("origin", options.origin ?? ORIGIN);
  }
  if (options.contentType) headers.set("content-type", options.contentType);
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body,
  });
}

function jsonRequest(
  path: string,
  body: unknown,
  options: { cookie?: string; origin?: string | null } = {},
) {
  return request(path, {
    method: "POST",
    cookie: options.cookie,
    origin: options.origin,
    contentType: "application/json",
    body: JSON.stringify(body),
  });
}

function assertPrivate(response: Response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

async function code(response: Response) {
  const body = await response.json() as { error: { code: string } };
  return body.error.code;
}

function cookieFromSetCookie(setCookie: string) {
  const match = /^vexle_session=([0-9a-f-]{36});/i.exec(setCookie);
  assert.ok(match, `Expected a Vexle session cookie, received: ${setCookie}`);
  return `vexle_session=${match[1]}`;
}

test("Friend Invite routes separate private account state from cookie-invariant previews", async () => {
  await databaseModule.ensureSession(OWNER);
  const ownerCookie = `vexle_session=${OWNER}`;

  const anonymousMeRequest = request("/api/v1/friend-invites/me");
  const anonymousMe = await scoped(
    anonymousMeRequest,
    () => meRoute.GET(anonymousMeRequest),
  );
  assert.equal(anonymousMe.response.status, 200);
  assertPrivate(anonymousMe.response);
  assert.equal((await anonymousMe.response.json() as { accountRequired: boolean }).accountRequired, true);
  assert.deepEqual(anonymousMe.setCookies, []);

  await accountService.createRecoveryProfile(OWNER);
  const missingOriginRequest = jsonRequest(
    "/api/v1/friend-invites",
    { action: "create", requestId: "52222222-2222-4222-8222-222222222222" },
    { cookie: ownerCookie, origin: null },
  );
  const missingOrigin = await scoped(
    missingOriginRequest,
    () => mutationRoute.POST(missingOriginRequest),
  );
  assert.equal(missingOrigin.response.status, 403);
  assert.equal(await code(missingOrigin.response), "ORIGIN_REQUIRED");

  const crossOriginRequest = jsonRequest(
    "/api/v1/friend-invites",
    { action: "create", requestId: "52222222-2222-4222-8222-222222222222" },
    { cookie: ownerCookie, origin: "https://attacker.test" },
  );
  const crossOrigin = await scoped(
    crossOriginRequest,
    () => mutationRoute.POST(crossOriginRequest),
  );
  assert.equal(crossOrigin.response.status, 403);
  assert.equal(await code(crossOrigin.response), "ORIGIN_NOT_ALLOWED");

  const strictRequest = jsonRequest(
    "/api/v1/friend-invites",
    {
      action: "create",
      requestId: "52222222-2222-4222-8222-222222222222",
      referral: "forbidden",
    },
    { cookie: ownerCookie },
  );
  const strict = await scoped(strictRequest, () => mutationRoute.POST(strictRequest));
  assert.equal(strict.response.status, 400);
  assert.equal(await code(strict.response), "INVALID_REQUEST");

  const oversizedRequest = request("/api/v1/friend-invites", {
    method: "POST",
    cookie: ownerCookie,
    contentType: "application/json",
    body: JSON.stringify({
      action: "create",
      requestId: "52222222-2222-4222-8222-222222222222",
      padding: "x".repeat(700),
    }),
  });
  const oversized = await scoped(oversizedRequest, () => mutationRoute.POST(oversizedRequest));
  assert.equal(oversized.response.status, 413);
  assert.equal(await code(oversized.response), "PAYLOAD_TOO_LARGE");

  const createRequest = jsonRequest(
    "/api/v1/friend-invites",
    { action: "create", requestId: "52222222-2222-4222-8222-222222222222" },
    { cookie: ownerCookie },
  );
  const created = await scoped(createRequest, () => mutationRoute.POST(createRequest));
  assert.equal(created.response.status, 201);
  assertPrivate(created.response);
  const createdBody = await created.response.json() as { invite: { url: string } };
  const token = createdBody.invite.url.split("/").at(-1)!;

  const previewRequest = request(`/api/v1/friend-invites/${token}`, {
    cookie: "vexle_session=53333333-3333-4333-8333-333333333333",
  });
  const preview = await scoped(
    previewRequest,
    () => publicRoute.GET(previewRequest, { params: Promise.resolve({ token }) }),
  );
  assert.equal(preview.response.status, 200);
  assert.equal(preview.response.headers.get("cache-control"), "no-store");
  assert.equal(preview.response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(preview.response.headers.get("vary"), null);
  assert.deepEqual(preview.setCookies, []);

  const invalidPreviewRequest = request("/api/v1/friend-invites/not-a-token");
  const invalidPreview = await scoped(
    invalidPreviewRequest,
    () => publicRoute.GET(invalidPreviewRequest, {
      params: Promise.resolve({ token: "not-a-token" }),
    }),
  );
  assert.equal(invalidPreview.response.status, 404);
  assert.deepEqual(invalidPreview.setCookies, []);

  const invalidAcceptRequest = jsonRequest(
    `/api/v1/friend-invites/${token}/accept`,
    { requestId: "not-a-uuid" },
  );
  const invalidAccept = await scoped(
    invalidAcceptRequest,
    () => acceptRoute.POST(invalidAcceptRequest, { params: Promise.resolve({ token }) }),
  );
  assert.equal(invalidAccept.response.status, 400);
  assert.deepEqual(invalidAccept.setCookies, []);

  const acceptRequest = jsonRequest(
    `/api/v1/friend-invites/${token}/accept`,
    { requestId: "54444444-4444-4444-8444-444444444444" },
  );
  const accepted = await scoped(
    acceptRequest,
    () => acceptRoute.POST(acceptRequest, { params: Promise.resolve({ token }) }),
  );
  assert.equal(accepted.response.status, 200);
  assertPrivate(accepted.response);
  assert.equal((await accepted.response.json() as { accepted: boolean }).accepted, true);
  assert.equal(accepted.setCookies.length, 1);
  assert.match(cookieFromSetCookie(accepted.setCookies[0]!), /^vexle_session=/);

  const ownerMeRequest = request("/api/v1/friend-invites/me", { cookie: ownerCookie });
  const ownerMe = await scoped(ownerMeRequest, () => meRoute.GET(ownerMeRequest));
  assert.equal(
    (await ownerMe.response.json() as { summary: { acceptedConnections: number } }).summary.acceptedConnections,
    1,
  );
});
