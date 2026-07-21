import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import test from "node:test";

import {
  claimContentActivationPlan,
  createContentReleaseActivationPlan,
  renewContentActivationClaim,
  succeedContentActivationPlan,
  type ContentActivationPlanRecord,
} from "@/lib/content-activation";
import { buildCurrentContentSnapshot } from "@/lib/content-release";
import { createContentDeploymentProvenance } from "@/lib/content-release-provenance";
import { currentContentRelease } from "@/lib/content-release-lock";
import {
  CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
  contentDeploymentWorkerRuntime,
  loadContentDeploymentWorkerConfiguration,
  runContentDeploymentWorkerOnce,
  type ContentDeploymentWorkerConfiguration,
} from "@/server/content-deployment-worker";

const NOW = Date.parse("2026-07-20T00:00:00.000Z");
const SOURCE_REVISION = "0123456789abcdef0123456789abcdef01234567";
const PROVIDER_ID = "dpl_ABC123456789";
const WORKER_SECRET = "w".repeat(43);
const VERCEL_TOKEN = "v".repeat(32);

function uuid(value: number) {
  return `00000000-0000-4000-8000-${String(value).padStart(12, "0")}`;
}

function baseEnvironment(): NodeJS.ProcessEnv {
  return {
    NODE_ENV: "production",
    VEXLE_CONTENT_WORKER_CONTROL_ORIGIN: "https://vexle.net/",
    VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET: WORKER_SECRET,
    VEXLE_VERCEL_TOKEN: VERCEL_TOKEN,
    VEXLE_VERCEL_PROJECT_ID: "prj_123456789",
    VEXLE_VERCEL_PROJECT_NAME: "vexle",
    VEXLE_VERCEL_GITHUB_REPO_ID: "123456789",
    VEXLE_VERCEL_GIT_REF: "main",
    VEXLE_VERCEL_TEAM_ID: "team_123456789",
    VEXLE_CONTENT_STAGING_ORIGIN: "https://staging.vexle.net/",
  };
}

function configuration(): ContentDeploymentWorkerConfiguration {
  return Object.freeze({
    controlPlaneOrigin: "https://control.vexle.test/",
    workerSecret: WORKER_SECRET,
    vercelToken: VERCEL_TOKEN,
    vercelProjectId: "prj_123456789",
    vercelProjectName: "vexle",
    vercelGitHubRepoId: 123456789,
    vercelGitRef: "main",
    vercelTeamId: "team_123456789",
    stagingOrigin: "https://staging.vexle.test/",
    productionOrigin: "https://vexle.net/",
    requestTimeoutMs: 10_000,
    providerPollIntervalMs: 2 * 60_000,
    providerRecoveryTimeoutMs: 5 * 60_000,
    deploymentTimeoutMs: 30 * 60_000,
    smokeTimeoutMs: 5 * 60_000,
    leaseRenewSafetyMs: 4 * 60_000,
    idlePollIntervalMs: 10_000,
  });
}

function scheduledPlan(environment: "staging" | "production" = "staging") {
  const pair = generateKeyPairSync("ed25519");
  const privateKey = pair.privateKey.export({ format: "der", type: "pkcs8" }).toString("base64url");
  const publicKey = pair.publicKey.export({ format: "der", type: "spki" }).toString("base64url");
  const envelope = (targetEnvironment: "staging" | "production") => createContentDeploymentProvenance({
    release: currentContentRelease,
    snapshot: buildCurrentContentSnapshot(),
    environment: targetEnvironment,
    sourceRevision: SOURCE_REVISION,
    buildId: "worker-build-01",
    keyId: "content-key-01",
    builtAt: new Date(NOW - 60_000).toISOString(),
    privateKey,
  });
  let stagingPlan: ContentActivationPlanRecord | null = null;
  if (environment === "production") {
    const stagingScheduled = createContentReleaseActivationPlan({
      planId: uuid(90),
      requestId: uuid(91),
      environment: "staging",
      activateAt: new Date(NOW - 30_000).toISOString(),
      note: "Validate the signed Vercel Worker fixture in staging.",
      operator: { actor: "release-publisher", roles: ["publisher"] },
      release: currentContentRelease,
      envelope: envelope("staging"),
      publicKey,
      expectedKeyId: "content-key-01",
      now: NOW - 30_000,
    });
    const stagingClaimed = claimContentActivationPlan({
      plan: stagingScheduled,
      requestId: uuid(92),
      expectedRevision: 1,
      claimId: uuid(93),
      now: NOW - 29_000,
    });
    stagingPlan = succeedContentActivationPlan({
      plan: stagingClaimed,
      requestId: uuid(94),
      expectedRevision: 2,
      claimId: uuid(93),
      providerDeploymentId: "staging-provider-worker-fixture",
      deployedRevision: SOURCE_REVISION,
      deployedAt: new Date(NOW - 28_000).toISOString(),
      cacheTags: ["content-release", "daily", "events", "packs", "bounties", "flags", "grades"],
      cacheInvalidatedAt: new Date(NOW - 27_000).toISOString(),
      baseUrl: "https://staging.vexle.test/",
      smokeCheckedAt: new Date(NOW - 26_000).toISOString(),
      smokeStatus: "passed",
      stagingOrigin: "https://staging.vexle.test/",
      now: NOW - 25_000,
    });
  }
  return createContentReleaseActivationPlan({
    planId: uuid(1),
    requestId: uuid(2),
    environment,
    activateAt: new Date(NOW).toISOString(),
    note: "Deploy the signed Vercel Worker fixture.",
    operator: { actor: "release-publisher", roles: ["publisher"] },
    release: currentContentRelease,
    envelope: envelope(environment),
    publicKey,
    expectedKeyId: "content-key-01",
    stagingPlan,
    now: NOW,
  });
}

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function html(value: string, url: string, status = 200) {
  const response = new Response(value, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
  Object.defineProperty(response, "url", { value: url });
  return response;
}

function requestUrl(input: RequestInfo | URL) {
  if (typeof input === "string") return new URL(input);
  if (input instanceof URL) return new URL(input.toString());
  return new URL(input.url);
}

function requestBody(init: RequestInit | undefined) {
  return JSON.parse(String(init?.body)) as Record<string, unknown>;
}

interface HarnessOptions {
  readonly environment?: "staging" | "production";
  readonly idle?: boolean;
  readonly recovered?: number;
  readonly uncertainCreate?: boolean;
  readonly detailStates?: readonly string[];
  readonly sourceRevision?: string;
  readonly cacheStatus?: number;
  readonly cacheBody?: string;
  readonly smoke?: readonly ("pass" | "fail" | "oversized" | "redirect")[];
}

function harness(options: HarnessOptions = {}) {
  const environment = options.environment ?? "staging";
  const config = configuration();
  const scheduled = scheduledPlan(environment);
  let clock = NOW;
  let nextUuid = 100;
  let controlPlan: ContentActivationPlanRecord | null = null;
  let listCalls = 0;
  let createCalls = 0;
  let detailCalls = 0;
  let renewCalls = 0;
  let cacheCalls = 0;
  let smokeCalls = 0;
  const acknowledgements: Record<string, unknown>[] = [];
  const providerRequests: Array<{ url: string; method: string; body: Record<string, unknown> | null }> = [];

  function metadata() {
    return {
      vexleActivationPlanId: scheduled.id,
      vexleActivationBuildId: scheduled.target.buildId,
      vexleActivationRulesVersion: CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
    };
  }

  function summary(index = 0) {
    return {
      uid: index === 0 ? PROVIDER_ID : `dpl_SECOND${index}ABC`,
      readyState: "READY",
      target: environment,
      projectId: config.vercelProjectId,
      url: `vexle-worker-${index}.vercel.app`,
      createdAt: clock,
      meta: metadata(),
    };
  }

  function detail(state: string) {
    return {
      id: PROVIDER_ID,
      readyState: state,
      target: environment,
      project: { id: config.vercelProjectId, name: config.vercelProjectName },
      url: "vexle-worker.vercel.app",
      createdAt: NOW,
      gitSource: { type: "github", ref: config.vercelGitRef, sha: options.sourceRevision ?? SOURCE_REVISION },
      meta: metadata(),
    };
  }

  const fetcher: typeof fetch = async (input, init) => {
    const url = requestUrl(input);
    const method = init?.method ?? "GET";
    const headers = new Headers(init?.headers);
    if (url.origin === new URL(config.controlPlaneOrigin).origin) {
      assert.equal(headers.get("authorization"), `Bearer ${WORKER_SECRET}`);
      assert.notEqual(headers.get("authorization"), `Bearer ${VERCEL_TOKEN}`);
      if (url.pathname.endsWith("/worker/claim")) {
        const body = requestBody(init);
        assert.equal(body.environment, environment);
        if (options.idle) {
          return json({ schemaVersion: "content-activation-workbench-v1", plan: null });
        }
        controlPlan = claimContentActivationPlan({
          plan: scheduled,
          requestId: body.requestId,
          expectedRevision: 1,
          claimId: body.claimId,
          now: clock,
        });
        return json({ schemaVersion: "content-activation-workbench-v1", plan: controlPlan });
      }
      if (url.pathname.endsWith("/renew")) {
        assert.ok(controlPlan);
        const body = requestBody(init);
        renewCalls += 1;
        controlPlan = renewContentActivationClaim({
          plan: controlPlan,
          requestId: body.requestId,
          expectedRevision: Number(body.expectedRevision),
          claimId: body.claimId,
          now: clock,
        });
        return json({ schemaVersion: "content-activation-workbench-v1", plan: controlPlan });
      }
      if (url.pathname.endsWith("/ack")) {
        const body = requestBody(init);
        acknowledgements.push(body);
        assert.ok(controlPlan);
        assert.equal(body.expectedRevision, controlPlan.revision);
        assert.equal(body.claimId, controlPlan.claim?.claimId);
        const state = body.action === "succeed" ? "succeeded" : "failed";
        return json({
          schemaVersion: "content-activation-workbench-v1",
          plan: { id: controlPlan.id, state, revision: controlPlan.revision + 1 },
        });
      }
      return json({ error: { code: "NOT_FOUND", message: "Not found." } }, 404);
    }

    if (url.origin === "https://api.vercel.com") {
      assert.equal(headers.get("authorization"), `Bearer ${VERCEL_TOKEN}`);
      assert.notEqual(headers.get("authorization"), `Bearer ${WORKER_SECRET}`);
      providerRequests.push({
        url: url.toString(),
        method,
        body: init?.body ? requestBody(init) : null,
      });
      if (url.pathname === "/v7/deployments") {
        listCalls += 1;
        const recovered = options.uncertainCreate && listCalls > 1 ? 1 : (options.recovered ?? 0);
        return json({
          deployments: Array.from({ length: recovered }, (_, index) => summary(index)),
          pagination: { count: recovered, next: null, prev: null },
        });
      }
      if (url.pathname === "/v13/deployments" && method === "POST") {
        createCalls += 1;
        if (options.uncertainCreate) throw new TypeError("network failed after request write");
        return json({ id: PROVIDER_ID, readyState: "QUEUED" }, 201);
      }
      if (url.pathname === `/v13/deployments/${PROVIDER_ID}`) {
        const states = options.detailStates ?? ["READY"];
        const state = states[Math.min(detailCalls, states.length - 1)]!;
        detailCalls += 1;
        return json(detail(state));
      }
      if (url.pathname === "/v1/edge-cache/invalidate-by-tags") {
        cacheCalls += 1;
        if (options.cacheBody !== undefined) {
          return new Response(options.cacheBody, {
            status: options.cacheStatus ?? 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return json({}, options.cacheStatus ?? 200);
      }
      return json({ error: { code: "not_found" } }, 404);
    }

    if (url.toString() === (environment === "production" ? config.productionOrigin : config.stagingOrigin)) {
      smokeCalls += 1;
      const states = options.smoke ?? ["pass"];
      const state = states[Math.min(smokeCalls - 1, states.length - 1)]!;
      if (state === "fail") return html("<title>Unavailable</title>", url.toString(), 503);
      if (state === "oversized") return html(`<title>Vexle</title>${"x".repeat(300_000)}`, url.toString());
      if (state === "redirect") {
        return html("<title>Vexle – Daily Flag Drawing Game</title>", "https://redirected.vexle.test/");
      }
      return html("<!doctype html><html><head><title>Vexle – Daily Flag Drawing Game</title></head></html>", url.toString());
    }
    throw new TypeError(`Unexpected fetch ${url}`);
  };

  const runtime = contentDeploymentWorkerRuntime({
    fetcher,
    now: () => clock,
    sleep: async (milliseconds) => {
      clock += milliseconds;
    },
    uuid: () => uuid(nextUuid++),
  });

  return {
    config,
    runtime,
    scheduled,
    acknowledgements,
    providerRequests,
    stats: () => ({ listCalls, createCalls, detailCalls, renewCalls, cacheCalls, smokeCalls, clock }),
  };
}

test("Worker configuration is complete, bounded, and cannot redirect production credentials", () => {
  const valid = baseEnvironment();
  const loaded = loadContentDeploymentWorkerConfiguration(valid, "production");
  assert.equal(loaded.controlPlaneOrigin, "https://vexle.net/");
  assert.equal(loaded.vercelGitHubRepoId, 123456789);
  assert.equal(loaded.vercelTeamId, "team_123456789");

  const missingToken = { ...valid };
  delete missingToken.VEXLE_VERCEL_TOKEN;
  assert.throws(() => loadContentDeploymentWorkerConfiguration(missingToken, "production"), /VERCEL_TOKEN/);
  assert.throws(() => loadContentDeploymentWorkerConfiguration({
    ...valid,
    VEXLE_CONTENT_WORKER_CONTROL_ORIGIN: "http://vexle.net/",
  }, "production"), /control-plane/i);
  assert.throws(() => loadContentDeploymentWorkerConfiguration({
    ...valid,
    VEXLE_CONTENT_WORKER_CONTROL_ORIGIN: "https://user:pass@vexle.net/",
  }, "production"), /control-plane/i);
  assert.throws(() => loadContentDeploymentWorkerConfiguration({
    ...valid,
    VEXLE_VERCEL_GIT_REF: "../unsafe ref",
  }, "production"), /GIT_REF/);
  assert.throws(() => loadContentDeploymentWorkerConfiguration({
    ...valid,
    VEXLE_CONTENT_WORKER_REQUEST_TIMEOUT_MS: "30000",
    VEXLE_CONTENT_WORKER_LEASE_RENEW_SAFETY_MS: "30000",
  }, "production"), /renewal safety/i);
});

test("An idle claim performs no provider, cache, smoke, or acknowledgement work", async () => {
  const state = harness({ idle: true });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.deepEqual(result, { status: "idle", environment: "staging" });
  assert.deepEqual(state.stats(), {
    listCalls: 0,
    createCalls: 0,
    detailCalls: 0,
    renewCalls: 0,
    cacheCalls: 0,
    smokeCalls: 0,
    clock: NOW,
  });
  assert.equal(state.providerRequests.length, 0);
  assert.equal(state.acknowledgements.length, 0);
});

test("Worker creates the exact signed Vercel SHA, renews the lease, purges seven tags, smokes, and acknowledges", async () => {
  const state = harness({
    detailStates: ["BUILDING", "BUILDING", "BUILDING", "BUILDING", "READY"],
    smoke: ["fail", "pass"],
  });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.deepEqual(result, {
    status: "succeeded",
    environment: "staging",
    planId: state.scheduled.id,
    providerDeploymentId: PROVIDER_ID,
  }, JSON.stringify({ stats: state.stats(), acknowledgements: state.acknowledgements }));
  assert.equal(state.stats().createCalls, 1);
  assert.ok(state.stats().renewCalls >= 1);
  assert.equal(state.stats().cacheCalls, 1);
  assert.equal(state.stats().smokeCalls, 2);

  const create = state.providerRequests.find((request) => request.url.includes("/v13/deployments?"));
  assert.ok(create?.body);
  assert.equal(create.body.target, "staging");
  assert.deepEqual(create.body.gitSource, {
    type: "github",
    repoId: state.config.vercelGitHubRepoId,
    ref: state.config.vercelGitRef,
    sha: SOURCE_REVISION,
  });
  assert.deepEqual(create.body.meta, {
    vexleActivationPlanId: state.scheduled.id,
    vexleActivationBuildId: state.scheduled.target.buildId,
    vexleActivationRulesVersion: CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
  });
  const cache = state.providerRequests.find((request) => request.url.includes("invalidate-by-tags"));
  assert.deepEqual(cache?.body, {
    tags: ["content-release", "daily", "events", "packs", "bounties", "flags", "grades"],
    target: "preview",
  });
  assert.equal(state.acknowledgements.length, 1);
  assert.equal(state.acknowledgements[0]?.action, "succeed");
  assert.equal(state.acknowledgements[0]?.deployedRevision, SOURCE_REVISION);
  assert.equal(state.acknowledgements[0]?.baseUrl, state.config.stagingOrigin);
});

test("Worker resumes one plan-bound Vercel deployment without creating another", async () => {
  const state = harness({ recovered: 1 });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "succeeded", JSON.stringify({ stats: state.stats(), acknowledgements: state.acknowledgements }));
  assert.equal(state.stats().listCalls, 1);
  assert.equal(state.stats().createCalls, 0);
  assert.equal(state.stats().detailCalls, 1);
});

test("Production uses the exact production target, cache scope, and canonical origin", async () => {
  const state = harness({ environment: "production", recovered: 1 });
  const result = await runContentDeploymentWorkerOnce({
    environment: "production",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "succeeded", JSON.stringify({ stats: state.stats(), acknowledgements: state.acknowledgements }));
  const recovery = state.providerRequests.find((request) => request.url.includes("/v7/deployments?"));
  assert.ok(recovery);
  assert.equal(new URL(recovery.url).searchParams.get("target"), "production");
  const cache = state.providerRequests.find((request) => request.url.includes("invalidate-by-tags"));
  assert.equal(cache?.body?.target, "production");
  assert.equal(state.acknowledgements[0]?.action, "succeed");
  assert.equal(state.acknowledgements[0]?.baseUrl, "https://vexle.net/");
});

test("Worker recovers a Vercel deployment after an uncertain create response", async () => {
  const state = harness({ uncertainCreate: true });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "succeeded", JSON.stringify({ stats: state.stats(), acknowledgements: state.acknowledgements }));
  assert.equal(state.stats().createCalls, 1);
  assert.equal(state.stats().listCalls, 2);
  assert.equal(state.acknowledgements[0]?.action, "succeed");
});

test("Ambiguous plan metadata fails closed and records one safe activation failure", async () => {
  const state = harness({ recovered: 2 });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.deepEqual(result, {
    status: "failed",
    environment: "staging",
    planId: state.scheduled.id,
    providerDeploymentId: null,
    code: "VERCEL_DEPLOYMENT_AMBIGUOUS",
    acknowledged: true,
  });
  assert.equal(state.stats().createCalls, 0);
  assert.equal(state.stats().cacheCalls, 0);
  assert.equal(state.acknowledgements.length, 1);
  assert.equal(state.acknowledgements[0]?.action, "fail");
  assert.equal(state.acknowledgements[0]?.failureCode, "VERCEL_DEPLOYMENT_AMBIGUOUS");
  assert.doesNotMatch(JSON.stringify(state.acknowledgements[0]), new RegExp(VERCEL_TOKEN));
});

test("A mismatched provider SHA cannot reach cache, smoke, or a success acknowledgement", async () => {
  const state = harness({ recovered: 1, sourceRevision: "f".repeat(40) });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "VERCEL_DEPLOYMENT_MISMATCH");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.equal(state.stats().cacheCalls, 0);
  assert.equal(state.stats().smokeCalls, 0);
  assert.equal(state.acknowledgements[0]?.action, "fail");
});

test("A terminal Vercel deployment fails once without touching cache or smoke", async () => {
  const state = harness({ detailStates: ["ERROR"] });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "VERCEL_DEPLOYMENT_FAILED");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.equal(state.stats().cacheCalls, 0);
  assert.equal(state.stats().smokeCalls, 0);
  assert.equal(state.acknowledgements[0]?.failureCode, "VERCEL_DEPLOYMENT_FAILED");
});

test("A failed Vercel cache purge cannot continue to smoke or success", async () => {
  const state = harness({ cacheStatus: 503, cacheBody: JSON.stringify({ error: "unavailable" }) });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "VERCEL_CACHE_INVALIDATION_FAILED");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.equal(state.stats().cacheCalls, 1);
  assert.equal(state.stats().smokeCalls, 0);
  assert.equal(state.acknowledgements[0]?.action, "fail");
});

test("A 200 Vercel cache response with a nonempty shape fails closed", async () => {
  const state = harness({ cacheBody: JSON.stringify({ unexpected: true }) });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "VERCEL_CACHE_INVALIDATION_FAILED");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.equal(state.stats().cacheCalls, 1);
  assert.equal(state.stats().smokeCalls, 0);
  assert.equal(state.acknowledgements[0]?.failureSummary, "The Vercel cache-tag invalidation response was invalid.");
});

test("Smoke rejects a successful HTML response whose final URL is not the configured origin", async () => {
  const state = harness({ smoke: ["redirect"] });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "SMOKE_CHECK_FAILED");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.ok(state.stats().smokeCalls >= 2);
  assert.equal(
    state.acknowledgements[0]?.failureSummary,
    "The deployment smoke response did not preserve the exact environment origin.",
  );
  assert.doesNotMatch(JSON.stringify(state.acknowledgements[0]), new RegExp(`${VERCEL_TOKEN}|${WORKER_SECRET}`));
});

test("Oversized smoke HTML is retried within bounds and never fabricates success", async () => {
  const state = harness({ smoke: ["oversized"] });
  const result = await runContentDeploymentWorkerOnce({
    environment: "staging",
    configuration: state.config,
    runtime: state.runtime,
  });
  assert.equal(result.status, "failed");
  assert.equal(result.status === "failed" && result.code, "SMOKE_CHECK_FAILED");
  assert.equal(result.status === "failed" && result.acknowledged, true);
  assert.ok(state.stats().smokeCalls >= 2);
  assert.equal(state.acknowledgements[0]?.action, "fail");
  assert.equal(state.acknowledgements[0]?.failureCode, "SMOKE_CHECK_FAILED");
});
