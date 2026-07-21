import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PUBLIC_PROFILE_SECRET =
  "test-only-public-profile-secret-with-more-than-32-characters";
process.env.VEXLE_SOCIAL_SAFETY_SECRET =
  "test-only-social-safety-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "b1111111-1111-4111-8111-111111111111";
const VIEWER = "b2222222-2222-4222-8222-222222222222";

type MeRoute = typeof import("@/app/api/v1/profiles/me/route");
type PublicRoute = typeof import("@/app/api/v1/profiles/[profileKey]/route");
type ViewerRoute = typeof import("@/app/api/v1/profiles/[profileKey]/viewer/route");
type ReportRoute = typeof import("@/app/api/v1/profiles/[profileKey]/reports/route");

let meRoute: MeRoute;
let publicRoute: PublicRoute;
let viewerRoute: ViewerRoute;
let reportRoute: ReportRoute;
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
  const [
    loadedMe,
    loadedPublic,
    loadedViewer,
    loadedReport,
    loadedDatabase,
    loadedAccount,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/profiles/me/route"),
    import("@/app/api/v1/profiles/[profileKey]/route"),
    import("@/app/api/v1/profiles/[profileKey]/viewer/route"),
    import("@/app/api/v1/profiles/[profileKey]/reports/route"),
    import("@/server/db"),
    import("@/server/account-service"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  meRoute = moduleExports<MeRoute>(loadedMe);
  publicRoute = moduleExports<PublicRoute>(loadedPublic);
  viewerRoute = moduleExports<ViewerRoute>(loadedViewer);
  reportRoute = moduleExports<ReportRoute>(loadedReport);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
  accountService = moduleExports<typeof import("@/server/account-service")>(loadedAccount);
  createRequestStore = moduleExports<{ createRequestStoreForAPI: (...args: unknown[]) => unknown }>(loadedRequestStore).createRequestStoreForAPI;
  const workStorage = moduleExports<{ workAsyncStorage: { run: typeof runWithWorkStore } }>(loadedWorkStorage).workAsyncStorage;
  runWithWorkStore = workStorage.run.bind(workStorage);
  const unitStorage = moduleExports<{ workUnitAsyncStorage: { run: typeof runWithRequestStore } }>(loadedWorkUnitStorage).workUnitAsyncStorage;
  runWithRequestStore = unitStorage.run.bind(unitStorage);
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
  contentType?: string;
  body?: string;
} = {}) {
  const headers = new Headers();
  if (options.cookie) headers.set("cookie", options.cookie);
  if (options.method === "POST" && options.origin !== null) {
    headers.set("origin", options.origin ?? ORIGIN);
  }
  if (options.contentType) headers.set("content-type", options.contentType);
  return new Request(`${ORIGIN}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body,
  });
}

function jsonRequest(path: string, body: unknown, options: {
  cookie?: string;
  origin?: string | null;
} = {}) {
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

function assertPublic(response: Response) {
  assert.equal(response.headers.get("cache-control"), "public, no-store");
  assert.equal(response.headers.get("vary"), null);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
  assert.equal(response.headers.get("set-cookie"), null);
}

async function errorCode(response: Response) {
  return (await response.json() as { error: { code: string } }).error.code;
}

async function setupAccounts() {
  await databaseModule.ensureSession(OWNER);
  await databaseModule.ensureSession(VIEWER);
  await accountService.createRecoveryProfile(OWNER);
  await accountService.createRecoveryProfile(VIEWER);
}

test("Owner routes do not create sessions and reject loose or cross-origin mutations", async () => {
  const anonymousRequest = request("/api/v1/profiles/me");
  const anonymous = await scoped(anonymousRequest, () => meRoute.GET());
  assert.equal(anonymous.response.status, 200);
  assertPrivate(anonymous.response);
  assert.equal((await anonymous.response.json() as { accountRequired: boolean }).accountRequired, true);
  assert.deepEqual(anonymous.setCookies, []);

  await setupAccounts();
  const ownerCookie = `vexle_session=${OWNER}`;
  const noOriginRequest = jsonRequest("/api/v1/profiles/me", {
    action: "publish",
    requestId: "b3111111-1111-4111-8111-111111111111",
    displayName: "API Profile",
    consent: true,
  }, { cookie: ownerCookie, origin: null });
  const noOrigin = await scoped(noOriginRequest, () => meRoute.POST(noOriginRequest));
  assert.equal(noOrigin.response.status, 403);
  assert.equal(await errorCode(noOrigin.response), "ORIGIN_REQUIRED");

  const crossOriginRequest = jsonRequest("/api/v1/profiles/me", {
    action: "publish",
    requestId: "b3222222-2222-4222-8222-222222222222",
    displayName: "API Profile",
    consent: true,
  }, { cookie: ownerCookie, origin: "https://attacker.test" });
  const crossOrigin = await scoped(crossOriginRequest, () => meRoute.POST(crossOriginRequest));
  assert.equal(crossOrigin.response.status, 403);
  assert.equal(await errorCode(crossOrigin.response), "ORIGIN_NOT_ALLOWED");

  const nonJsonRequest = request("/api/v1/profiles/me", {
    method: "POST",
    cookie: ownerCookie,
    contentType: "text/plain",
    body: "publish",
  });
  const nonJson = await scoped(nonJsonRequest, () => meRoute.POST(nonJsonRequest));
  assert.equal(nonJson.response.status, 415);
  assert.equal(await errorCode(nonJson.response), "JSON_REQUIRED");

  const extraRequest = jsonRequest("/api/v1/profiles/me", {
    action: "publish",
    requestId: "b3333333-3333-4333-8333-333333333333",
    displayName: "API Profile",
    consent: true,
    reward: true,
  }, { cookie: ownerCookie });
  const extra = await scoped(extraRequest, () => meRoute.POST(extraRequest));
  assert.equal(extra.response.status, 400);
  assert.equal(await errorCode(extra.response), "INVALID_REQUEST");

  const oversizedRequest = request("/api/v1/profiles/me", {
    method: "POST",
    cookie: ownerCookie,
    contentType: "application/json",
    body: JSON.stringify({ padding: "x".repeat(1_100) }),
  });
  const oversized = await scoped(oversizedRequest, () => meRoute.POST(oversizedRequest));
  assert.equal(oversized.response.status, 413);
  assert.equal(await errorCode(oversized.response), "PAYLOAD_TOO_LARGE");
  assertPrivate(oversized.response);
});

test("public API is cookie-invariant and malformed, rotated and unpublished keys share one 404", async () => {
  await setupAccounts();
  const ownerCookie = `vexle_session=${OWNER}`;
  const publishRequest = jsonRequest("/api/v1/profiles/me", {
    action: "publish",
    requestId: "b4111111-1111-4111-8111-111111111111",
    displayName: "Public API Player",
    consent: true,
  }, { cookie: ownerCookie });
  const published = await scoped(publishRequest, () => meRoute.POST(publishRequest));
  assert.equal(published.response.status, 200);
  assertPrivate(published.response);
  const profileKey = (await published.response.json() as { profileKey: string }).profileKey;

  const publicRequest = request(`/api/v1/profiles/${profileKey}`, {
    cookie: `vexle_session=${VIEWER}`,
  });
  const publicRead = await scoped(publicRequest, () => publicRoute.GET(publicRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(publicRead.response.status, 200);
  assertPublic(publicRead.response);
  assert.deepEqual(publicRead.setCookies, []);
  const projection = await publicRead.response.json() as Record<string, unknown>;
  assert.equal(projection.displayName, "Public API Player");
  assert.doesNotMatch(JSON.stringify(projection), /session|email|drawing|gallery|reward|probability|report/i);

  const malformedRequest = request("/api/v1/profiles/not-a-profile-key");
  const malformed = await scoped(malformedRequest, () => publicRoute.GET(malformedRequest, {
    params: Promise.resolve({ profileKey: "not-a-profile-key" }),
  }));
  assert.equal(malformed.response.status, 404);
  assertPublic(malformed.response);
  const malformedBody = await malformed.response.text();

  const unpublishRequest = jsonRequest("/api/v1/profiles/me", {
    action: "unpublish",
    requestId: "b4222222-2222-4222-8222-222222222222",
  }, { cookie: ownerCookie });
  await scoped(unpublishRequest, () => meRoute.POST(unpublishRequest));
  const closedRequest = request(`/api/v1/profiles/${profileKey}`);
  const closed = await scoped(closedRequest, () => publicRoute.GET(closedRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(closed.response.status, 404);
  assertPublic(closed.response);
  assert.equal(await closed.response.text(), malformedBody);
});

test("viewer hydration is private and Profile reporting is strict, connected and report-only", async () => {
  await setupAccounts();
  const ownerCookie = `vexle_session=${OWNER}`;
  const viewerCookie = `vexle_session=${VIEWER}`;
  const publishRequest = jsonRequest("/api/v1/profiles/me", {
    action: "publish",
    requestId: "b5111111-1111-4111-8111-111111111111",
    displayName: "Safety API Player",
    consent: true,
  }, { cookie: ownerCookie });
  const published = await scoped(publishRequest, () => meRoute.POST(publishRequest));
  const profileKey = (await published.response.json() as { profileKey: string }).profileKey;

  const anonymousRequest = request(`/api/v1/profiles/${profileKey}/viewer`);
  const anonymous = await scoped(anonymousRequest, () => viewerRoute.GET(anonymousRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(anonymous.response.status, 200);
  assertPrivate(anonymous.response);
  assert.deepEqual(anonymous.setCookies, []);
  assert.equal((await anonymous.response.json() as { reportAvailable: boolean }).reportAvailable, false);

  const viewerRequest = request(`/api/v1/profiles/${profileKey}/viewer`, { cookie: viewerCookie });
  const viewer = await scoped(viewerRequest, () => viewerRoute.GET(viewerRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(viewer.response.status, 200);
  assertPrivate(viewer.response);
  const safetySubjectKey = (await viewer.response.json() as { safetySubjectKey: string }).safetySubjectKey;
  assert.match(safetySubjectKey, /^[A-Za-z0-9_-]{43}$/);

  const looseReportRequest = jsonRequest(`/api/v1/profiles/${profileKey}/reports`, {
    safetySubjectKey,
    reason: "spam",
    requestId: "b5222222-2222-4222-8222-222222222222",
    block: true,
  }, { cookie: viewerCookie });
  const looseReport = await scoped(looseReportRequest, () => reportRoute.POST(looseReportRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(looseReport.response.status, 400);
  assert.equal(await errorCode(looseReport.response), "INVALID_REQUEST");

  const reportRequest = jsonRequest(`/api/v1/profiles/${profileKey}/reports`, {
    safetySubjectKey,
    reason: "spam",
    note: "Repeated promotional Profile content.",
    requestId: "b5333333-3333-4333-8333-333333333333",
  }, { cookie: viewerCookie });
  const report = await scoped(reportRequest, () => reportRoute.POST(reportRequest, {
    params: Promise.resolve({ profileKey }),
  }));
  assert.equal(report.response.status, 201);
  assertPrivate(report.response);
  const reportBody = await report.response.json() as Record<string, unknown>;
  assert.equal(reportBody.received, true);
  assert.equal(reportBody.source, "profile");
  assert.doesNotMatch(JSON.stringify(reportBody), /reward|block|subjectKey|session/i);
});
