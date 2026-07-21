import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import test, { afterEach, before } from "node:test";

import { currentFlagModelProvenance } from "@/lib/flag-model";
import { sampleDrawingTimeline } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";
process.env.VEXLE_PRACTICE_HISTORY_SECRET =
  "api-test-practice-history-secret-with-more-than-32-characters";

const nextGlobal = globalThis as typeof globalThis & { AsyncLocalStorage?: typeof AsyncLocalStorage };
nextGlobal.AsyncLocalStorage ??= AsyncLocalStorage;

const ORIGIN = "https://vexle.test";
const OWNER = "c1111111-1111-4111-8111-111111111111";
const STRANGER = "c2222222-2222-4222-8222-222222222222";

type ListRoute = typeof import("@/app/api/v1/practice/attempts/route");
type DetailRoute = typeof import("@/app/api/v1/practice/attempts/[resultId]/route");

let listRoute: ListRoute;
let detailRoute: DetailRoute;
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
    loadedList,
    loadedDetail,
    loadedDatabase,
    loadedRequestStore,
    loadedWorkStorage,
    loadedWorkUnitStorage,
  ] = await Promise.all([
    import("@/app/api/v1/practice/attempts/route"),
    import("@/app/api/v1/practice/attempts/[resultId]/route"),
    import("@/server/db"),
    import("next/dist/server/async-storage/request-store.js"),
    import("next/dist/server/app-render/work-async-storage.external.js"),
    import("next/dist/server/app-render/work-unit-async-storage.external.js"),
  ]);
  listRoute = moduleExports<ListRoute>(loadedList);
  detailRoute = moduleExports<DetailRoute>(loadedDetail);
  databaseModule = moduleExports<typeof import("@/server/db")>(loadedDatabase);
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

function request(path: string, cookie?: string) {
  return new Request(`${ORIGIN}${path}`, {
    headers: cookie ? { cookie } : undefined,
  });
}

function assertPrivate(response: Response) {
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(response.headers.get("vary"), "Cookie");
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}

async function insertPractice(sessionId: string, flagCode: string, createdAt: number) {
  const provenance = currentFlagModelProvenance(flagCode);
  return databaseModule.getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: `practice:${flagCode}`,
    date_key: null,
    mode: "practice",
    pack_key: null,
    pack_position: null,
    flag_code: flagCode,
    score: 81,
    algorithm_version: "spatial-colour-v4",
    flag_model_version: provenance.flagModelVersion,
    canonical_asset_hash: provenance.canonicalAssetHash,
    pack_content_version: null,
    score_breakdown: null,
    drawing_timeline: sampleDrawingTimeline(),
    drawing_png_base64: Buffer.from("private-practice-drawing").toString("base64"),
    created_at: createdAt,
  });
}

test("Practice attempt list/detail routes are private, bounded, owner-only and field-minimal", async () => {
  const now = Date.now();
  const database = databaseModule.getDatabase();
  await database.ensureSession(OWNER, now);
  await database.ensureSession(STRANGER, now);
  const result = await insertPractice(OWNER, "fr", now - 1_000);
  const ownerCookie = `vexle_session=${OWNER}`;
  const strangerCookie = `vexle_session=${STRANGER}`;

  const listRequest = request("/api/v1/practice/attempts?limit=1", ownerCookie);
  const listed = await scoped(listRequest, () => listRoute.GET(listRequest));
  assert.equal(listed.response.status, 200);
  assertPrivate(listed.response);
  assert.deepEqual(listed.setCookies, []);
  const listBody = await listed.response.json() as {
    privacy: string;
    items: Array<{ id: number; country: string; thumbnailUrl: string }>;
  };
  assert.equal(listBody.privacy, "private");
  assert.equal(listBody.items[0]?.id, result.id);
  assert.equal(listBody.items[0]?.country, "France");
  assert.equal(listBody.items[0]?.thumbnailUrl, `/api/v1/gallery/items/${result.id}/thumbnail`);
  assert.doesNotMatch(
    JSON.stringify(listBody),
    /session_id|owner|drawing_png_base64|drawingDataUrl|"drawingTimeline":|growth|grant|claim/i,
  );

  const detailRequest = request(`/api/v1/practice/attempts/${result.id}`, ownerCookie);
  const detail = await scoped(detailRequest, () => detailRoute.GET(
    detailRequest,
    { params: Promise.resolve({ resultId: String(result.id) }) },
  ));
  assert.equal(detail.response.status, 200);
  assertPrivate(detail.response);
  const detailBody = await detail.response.json() as {
    completed: boolean;
    result: { id: number; drawingDataUrl: string };
  };
  assert.equal(detailBody.completed, true);
  assert.equal(detailBody.result.id, result.id);
  assert.match(detailBody.result.drawingDataUrl, /^data:image\/png;base64,/);

  const foreignRequest = request(`/api/v1/practice/attempts/${result.id}`, strangerCookie);
  const foreign = await scoped(foreignRequest, () => detailRoute.GET(
    foreignRequest,
    { params: Promise.resolve({ resultId: String(result.id) }) },
  ));
  assert.equal(foreign.response.status, 404);
  assertPrivate(foreign.response);
  assert.equal(
    (await foreign.response.json() as { error: { code: string } }).error.code,
    "PRACTICE_ATTEMPT_NOT_FOUND",
  );
});

test("Practice attempt list rejects unknown filters and anonymous first use remains private", async () => {
  const invalidRequest = request("/api/v1/practice/attempts?country=France&extra=true");
  const invalid = await scoped(invalidRequest, () => listRoute.GET(invalidRequest));
  assert.equal(invalid.response.status, 400);
  assertPrivate(invalid.response);
  assert.deepEqual(invalid.setCookies, []);

  const anonymousRequest = request("/api/v1/practice/attempts");
  const anonymous = await scoped(anonymousRequest, () => listRoute.GET(anonymousRequest));
  assert.equal(anonymous.response.status, 200);
  assertPrivate(anonymous.response);
  assert.ok(anonymous.setCookies.length > 0);
  const body = await anonymous.response.json() as { items: unknown[]; pagination: { total: number } };
  assert.deepEqual(body.items, []);
  assert.equal(body.pagination.total, 0);
});
