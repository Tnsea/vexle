import { randomUUID } from "node:crypto";

import {
  CONTENT_ACTIVATION_CACHE_TAGS,
  CONTENT_ACTIVATION_CLAIM_LEASE_MS,
  validateContentActivationPlanRecord,
  type ContentActivationPlanRecord,
} from "@/lib/content-activation";
import { CONTENT_ACTIVATION_WORKBENCH_VERSION } from "@/server/content-activation-service";

export const CONTENT_DEPLOYMENT_WORKER_RULES_VERSION = "content-deployment-worker-v1" as const;
export const VERCEL_API_ORIGIN = "https://api.vercel.com" as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const BASE64URL = /^[A-Za-z0-9_-]+$/;
const TOKEN = /^[A-Za-z0-9._-]+$/;
const VERCEL_PROJECT_ID = /^prj_[A-Za-z0-9]{6,120}$/;
const VERCEL_TEAM_ID = /^team_[A-Za-z0-9]{6,120}$/;
const PROJECT_NAME = /^[a-z0-9](?:[a-z0-9._-]{0,98}[a-z0-9])?$/;
const GIT_REF = /^(?![./])(?!.*(?:\.\.|@\{|\\|\s))[A-Za-z0-9._/-]{1,200}$/;
const SOURCE_REVISION = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const DEPLOYMENT_ID = /^dpl_[A-Za-z0-9]{6,120}$/;
const HOSTNAME = /^[a-z0-9](?:[a-z0-9.-]{0,251}[a-z0-9])?$/;
const FAILURE_CODE = /^[A-Z][A-Z0-9_]{2,63}$/;
const PROVIDER_STATES = new Set([
  "QUEUED",
  "INITIALIZING",
  "BUILDING",
  "READY",
  "ERROR",
  "CANCELED",
  "BLOCKED",
]);
const ACTIVE_PROVIDER_STATES = new Set(["QUEUED", "INITIALIZING", "BUILDING"]);
const CONTROL_JSON_LIMIT = 256 * 1024;
const VERCEL_JSON_LIMIT = 1024 * 1024;
const VERCEL_CACHE_BODY_LIMIT = 8 * 1024;
const SMOKE_BODY_LIMIT = 256 * 1024;
const CLOCK_SKEW_MS = 30_000;

export type ContentDeploymentEnvironment = "staging" | "production";

export interface ContentDeploymentWorkerConfiguration {
  readonly controlPlaneOrigin: string;
  readonly workerSecret: string;
  readonly vercelToken: string;
  readonly vercelProjectId: string;
  readonly vercelProjectName: string;
  readonly vercelGitHubRepoId: number;
  readonly vercelGitRef: string;
  readonly vercelTeamId: string | null;
  readonly stagingOrigin: string;
  readonly productionOrigin: "https://vexle.net/";
  readonly requestTimeoutMs: number;
  readonly providerPollIntervalMs: number;
  readonly providerRecoveryTimeoutMs: number;
  readonly deploymentTimeoutMs: number;
  readonly smokeTimeoutMs: number;
  readonly leaseRenewSafetyMs: number;
  readonly idlePollIntervalMs: number;
}

export interface ContentDeploymentWorkerRuntime {
  readonly fetcher: typeof fetch;
  readonly now: () => number;
  readonly sleep: (milliseconds: number) => Promise<void>;
  readonly uuid: () => string;
}

export type ContentDeploymentWorkerResult =
  | Readonly<{ status: "idle"; environment: ContentDeploymentEnvironment }>
  | Readonly<{
    status: "succeeded";
    environment: ContentDeploymentEnvironment;
    planId: string;
    providerDeploymentId: string;
  }>
  | Readonly<{
    status: "failed";
    environment: ContentDeploymentEnvironment;
    planId: string;
    providerDeploymentId: string | null;
    code: string;
    acknowledged: boolean;
  }>;

export class ContentDeploymentWorkerError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly uncertainProviderMutation = false,
  ) {
    super(message);
    this.name = "ContentDeploymentWorkerError";
  }
}

interface VercelDeploymentSummary {
  readonly id: string;
  readonly readyState: string;
  readonly target: string | null;
  readonly projectId: string;
  readonly url: string | null;
  readonly createdAt: number;
  readonly metadata: Readonly<Record<string, string>>;
}

interface VercelDeploymentDetail extends VercelDeploymentSummary {
  readonly sourceRevision: string;
}

interface ProviderCompletion {
  readonly providerDeploymentId: string;
  readonly deployedAt: string;
}

interface CacheCompletion {
  readonly cacheInvalidatedAt: string;
}

interface SmokeCompletion {
  readonly smokeCheckedAt: string;
}

interface ClaimContext {
  plan: ContentActivationPlanRecord;
}

function fail(code: string, message: string, uncertainProviderMutation = false): never {
  throw new ContentDeploymentWorkerError(code, message, uncertainProviderMutation);
}

function defaultSleep(milliseconds: number) {
  return new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, milliseconds);
    timer.unref?.();
  });
}

export function contentDeploymentWorkerRuntime(
  overrides: Partial<ContentDeploymentWorkerRuntime> = {},
): ContentDeploymentWorkerRuntime {
  return Object.freeze({
    fetcher: overrides.fetcher ?? fetch,
    now: overrides.now ?? Date.now,
    sleep: overrides.sleep ?? defaultSleep,
    uuid: overrides.uuid ?? randomUUID,
  });
}

function requiredEnvironmentValue(
  environment: NodeJS.ProcessEnv,
  key: string,
  minimum: number,
  maximum: number,
  pattern: RegExp,
) {
  const value = environment[key];
  if (!value || value.length < minimum || value.length > maximum || !pattern.test(value)) {
    fail("WORKER_CONFIGURATION_INVALID", `The ${key} deployment Worker setting is invalid.`);
  }
  return value;
}

function boundedInteger(
  environment: NodeJS.ProcessEnv,
  key: string,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const raw = environment[key];
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw)) fail("WORKER_CONFIGURATION_INVALID", `The ${key} deployment Worker setting is invalid.`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    fail("WORKER_CONFIGURATION_INVALID", `The ${key} deployment Worker setting is invalid.`);
  }
  return value;
}

function exactRootOrigin(value: string | undefined, label: string, allowLocalHttp: boolean) {
  if (!value || value.length > 2048) fail("WORKER_CONFIGURATION_INVALID", `The ${label} deployment Worker origin is invalid.`);
  try {
    const url = new URL(value);
    const local = url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      (url.protocol !== "https:" && !(allowLocalHttp && local && url.protocol === "http:"))
    ) {
      fail("WORKER_CONFIGURATION_INVALID", `The ${label} deployment Worker origin is invalid.`);
    }
    return `${url.origin}/`;
  } catch (error) {
    if (error instanceof ContentDeploymentWorkerError) throw error;
    fail("WORKER_CONFIGURATION_INVALID", `The ${label} deployment Worker origin is invalid.`);
  }
}

export function loadContentDeploymentWorkerConfiguration(
  environment: NodeJS.ProcessEnv = process.env,
  nodeEnvironment = environment.NODE_ENV,
): ContentDeploymentWorkerConfiguration {
  const workerSecret = requiredEnvironmentValue(
    environment,
    "VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET",
    43,
    200,
    BASE64URL,
  );
  const vercelToken = requiredEnvironmentValue(environment, "VEXLE_VERCEL_TOKEN", 20, 2048, TOKEN);
  const vercelProjectId = requiredEnvironmentValue(
    environment,
    "VEXLE_VERCEL_PROJECT_ID",
    10,
    124,
    VERCEL_PROJECT_ID,
  );
  const vercelProjectName = requiredEnvironmentValue(
    environment,
    "VEXLE_VERCEL_PROJECT_NAME",
    1,
    100,
    PROJECT_NAME,
  );
  const vercelGitRef = requiredEnvironmentValue(environment, "VEXLE_VERCEL_GIT_REF", 1, 200, GIT_REF);
  const repoIdRaw = requiredEnvironmentValue(
    environment,
    "VEXLE_VERCEL_GITHUB_REPO_ID",
    1,
    20,
    /^\d+$/,
  );
  const vercelGitHubRepoId = Number(repoIdRaw);
  if (!Number.isSafeInteger(vercelGitHubRepoId) || vercelGitHubRepoId < 1) {
    fail("WORKER_CONFIGURATION_INVALID", "The VEXLE_VERCEL_GITHUB_REPO_ID deployment Worker setting is invalid.");
  }
  const rawTeamId = environment.VEXLE_VERCEL_TEAM_ID;
  const vercelTeamId = rawTeamId === undefined || rawTeamId === ""
    ? null
    : requiredEnvironmentValue(environment, "VEXLE_VERCEL_TEAM_ID", 11, 125, VERCEL_TEAM_ID);
  const requestTimeoutMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_REQUEST_TIMEOUT_MS", 10_000, 1_000, 30_000);
  const providerPollIntervalMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_PROVIDER_POLL_MS", 5_000, 250, 30_000);
  const providerRecoveryTimeoutMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_PROVIDER_RECOVERY_MS", 30_000, 1_000, 120_000);
  const deploymentTimeoutMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_DEPLOYMENT_TIMEOUT_MS", 30 * 60_000, 60_000, 2 * 60 * 60_000);
  const smokeTimeoutMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_SMOKE_TIMEOUT_MS", 60_000, 5_000, 5 * 60_000);
  const leaseRenewSafetyMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_LEASE_RENEW_SAFETY_MS", 4 * 60_000, 30_000, 9 * 60_000);
  const idlePollIntervalMs = boundedInteger(environment, "VEXLE_CONTENT_WORKER_IDLE_POLL_MS", 10_000, 1_000, 60_000);
  if (leaseRenewSafetyMs <= requestTimeoutMs || leaseRenewSafetyMs >= CONTENT_ACTIVATION_CLAIM_LEASE_MS) {
    fail("WORKER_CONFIGURATION_INVALID", "The claim renewal safety window is invalid.");
  }
  return Object.freeze({
    controlPlaneOrigin: exactRootOrigin(
      environment.VEXLE_CONTENT_WORKER_CONTROL_ORIGIN,
      "control-plane",
      nodeEnvironment !== "production",
    ),
    workerSecret,
    vercelToken,
    vercelProjectId,
    vercelProjectName,
    vercelGitHubRepoId,
    vercelGitRef,
    vercelTeamId,
    stagingOrigin: exactRootOrigin(environment.VEXLE_CONTENT_STAGING_ORIGIN, "staging", false),
    productionOrigin: "https://vexle.net/",
    requestTimeoutMs,
    providerPollIntervalMs,
    providerRecoveryTimeoutMs,
    deploymentTimeoutMs,
    smokeTimeoutMs,
    leaseRenewSafetyMs,
    idlePollIntervalMs,
  });
}

function canonicalTime(milliseconds: number, code = "WORKER_TIME_INVALID") {
  if (!Number.isSafeInteger(milliseconds) || milliseconds < 0) {
    fail(code, "The deployment Worker clock is invalid.");
  }
  return new Date(milliseconds).toISOString();
}

function validUuid(value: string, label: string) {
  if (!UUID.test(value)) fail("WORKER_UUID_INVALID", `The deployment Worker ${label} is invalid.`);
  return value.toLowerCase();
}

function safeMetadata(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return Object.freeze({}) as Readonly<Record<string, string>>;
  const result: Record<string, string> = {};
  for (const [key, nested] of Object.entries(value)) {
    if (typeof nested !== "string" || key.length > 128 || nested.length > 512) {
      fail("VERCEL_RESPONSE_INVALID", "Vercel returned invalid deployment metadata.");
    }
    result[key] = nested;
  }
  return Object.freeze(result);
}

function deploymentMetadata(plan: ContentActivationPlanRecord) {
  return Object.freeze({
    vexleActivationPlanId: plan.id,
    vexleActivationBuildId: plan.target.buildId,
    vexleActivationRulesVersion: CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
  });
}

function activationEnvironment(plan: ContentActivationPlanRecord): ContentDeploymentEnvironment {
  if (plan.environment !== "staging" && plan.environment !== "production") {
    fail("CLAIM_RESPONSE_INVALID", "The activation plan environment is invalid.");
  }
  return plan.environment;
}

function metadataMatches(metadata: Readonly<Record<string, string>>, plan: ContentActivationPlanRecord) {
  const expected = deploymentMetadata(plan);
  return metadata.vexleActivationPlanId === expected.vexleActivationPlanId &&
    metadata.vexleActivationBuildId === expected.vexleActivationBuildId &&
    metadata.vexleActivationRulesVersion === expected.vexleActivationRulesVersion;
}

async function fetchWithTimeout(
  runtime: ContentDeploymentWorkerRuntime,
  url: URL | string,
  init: RequestInit,
  timeoutMs: number,
  code: string,
  summary: string,
  uncertainProviderMutation = false,
) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  timer.unref?.();
  try {
    return await runtime.fetcher(url, { ...init, signal: controller.signal, redirect: "error" });
  } catch {
    fail(code, summary, uncertainProviderMutation);
  } finally {
    clearTimeout(timer);
  }
}

async function readBoundedBytes(response: Response, maximum: number, code: string, summary: string) {
  const declared = response.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maximum)) fail(code, summary);
  const reader = response.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maximum) {
        await reader.cancel().catch(() => undefined);
        fail(code, summary);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (error instanceof ContentDeploymentWorkerError) throw error;
    fail(code, summary);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

function decodeUtf8(bytes: Uint8Array, code: string, summary: string) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    fail(code, summary);
  }
}

async function readBoundedJson(response: Response, maximum: number, code: string, summary: string) {
  const type = response.headers.get("content-type")?.toLowerCase();
  if (!type?.startsWith("application/json")) fail(code, summary);
  const text = decodeUtf8(await readBoundedBytes(response, maximum, code, summary), code, summary);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    fail(code, summary);
  }
}

async function controlPost(
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
  path: string,
  body: unknown,
  code: string,
  summary: string,
) {
  const url = new URL(path, configuration.controlPlaneOrigin);
  if (url.origin !== new URL(configuration.controlPlaneOrigin).origin) fail("WORKER_CONTROL_PATH_INVALID", "The activation control path is invalid.");
  const response = await fetchWithTimeout(runtime, url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${configuration.workerSecret}`,
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  }, configuration.requestTimeoutMs, code, summary);
  if (response.status !== 200) fail(code, summary);
  return readBoundedJson(response, CONTROL_JSON_LIMIT, code, summary);
}

function parseFullControlPlan(value: unknown, code: string, summary: string) {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail(code, summary);
  const row = value as Record<string, unknown>;
  if (row.schemaVersion !== CONTENT_ACTIVATION_WORKBENCH_VERSION) fail(code, summary);
  if (row.plan === null) return null;
  try {
    return validateContentActivationPlanRecord(row.plan);
  } catch {
    fail(code, summary);
  }
}

function parseAckProjection(value: unknown, planId: string, state: "succeeded" | "failed") {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("ACKNOWLEDGEMENT_FAILED", "The activation acknowledgement response was invalid.");
  }
  const row = value as Record<string, unknown>;
  const plan = row.plan;
  if (
    row.schemaVersion !== CONTENT_ACTIVATION_WORKBENCH_VERSION ||
    !plan || typeof plan !== "object" || Array.isArray(plan) ||
    (plan as Record<string, unknown>).id !== planId ||
    (plan as Record<string, unknown>).state !== state ||
    !Number.isSafeInteger((plan as Record<string, unknown>).revision)
  ) {
    fail("ACKNOWLEDGEMENT_FAILED", "The activation acknowledgement response was invalid.");
  }
}

async function claimDuePlan(
  environment: ContentDeploymentEnvironment,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const requestId = validUuid(runtime.uuid(), "claim request ID");
  const claimId = validUuid(runtime.uuid(), "claim ID");
  const value = await controlPost(configuration, runtime, "/api/v1/ops/content/activations/worker/claim", {
    environment,
    requestId,
    claimId,
  }, "CLAIM_REQUEST_FAILED", "The activation claim request failed.");
  const plan = parseFullControlPlan(value, "CLAIM_RESPONSE_INVALID", "The activation claim response was invalid.");
  if (!plan) return null;
  if (
    plan.state !== "claimed" ||
    plan.environment !== environment ||
    !plan.claim ||
    plan.claim.claimId !== claimId ||
    !SOURCE_REVISION.test(plan.target.sourceRevision) ||
    Date.parse(plan.claim.claimedAt) > runtime.now() + CLOCK_SKEW_MS ||
    Date.parse(plan.claim.leaseExpiresAt) <= runtime.now()
  ) {
    fail("CLAIM_RESPONSE_INVALID", "The activation claim response was invalid.");
  }
  return plan;
}

async function renewClaim(
  plan: ContentActivationPlanRecord,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  if (!plan.claim) fail("CLAIM_RENEWAL_FAILED", "The activation claim cannot be renewed.");
  const requestId = validUuid(runtime.uuid(), "renewal request ID");
  const value = await controlPost(
    configuration,
    runtime,
    `/api/v1/ops/content/activations/worker/${encodeURIComponent(plan.id)}/renew`,
    {
      requestId,
      expectedRevision: plan.revision,
      claimId: plan.claim.claimId,
    },
    "CLAIM_RENEWAL_FAILED",
    "The activation claim renewal failed.",
  );
  const renewed = parseFullControlPlan(value, "CLAIM_RENEWAL_FAILED", "The activation claim renewal response was invalid.");
  if (
    !renewed ||
    renewed.id !== plan.id ||
    renewed.state !== "claimed" ||
    renewed.revision !== plan.revision + 1 ||
    !renewed.claim ||
    renewed.claim.claimId !== plan.claim.claimId ||
    renewed.claim.claimedAt !== plan.claim.claimedAt ||
    Date.parse(renewed.claim.leaseExpiresAt) <= Date.parse(plan.claim.leaseExpiresAt)
  ) {
    fail("CLAIM_RENEWAL_FAILED", "The activation claim renewal response was invalid.");
  }
  return renewed;
}

async function ensureLease(
  context: ClaimContext,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const plan = context.plan;
  if (!plan.claim || plan.state !== "claimed") fail("CLAIM_RENEWAL_FAILED", "The activation claim is unavailable.");
  const remaining = Date.parse(plan.claim.leaseExpiresAt) - runtime.now();
  if (remaining > configuration.leaseRenewSafetyMs) return plan;
  context.plan = await renewClaim(plan, configuration, runtime);
  return context.plan;
}

function vercelUrl(
  path: string,
  configuration: ContentDeploymentWorkerConfiguration,
  parameters: Record<string, string> = {},
) {
  const url = new URL(path, `${VERCEL_API_ORIGIN}/`);
  if (url.origin !== VERCEL_API_ORIGIN) fail("VERCEL_PATH_INVALID", "The Vercel API path is invalid.");
  for (const [key, value] of Object.entries(parameters)) url.searchParams.set(key, value);
  if (configuration.vercelTeamId) url.searchParams.set("teamId", configuration.vercelTeamId);
  return url;
}

function vercelHeaders(configuration: ContentDeploymentWorkerConfiguration, json = false) {
  return {
    Authorization: `Bearer ${configuration.vercelToken}`,
    ...(json ? { "Content-Type": "application/json" } : {}),
    "User-Agent": "Vexle-Content-Deployment-Worker/1",
  };
}

async function vercelJson(
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
  url: URL,
  init: RequestInit,
  acceptedStatuses: readonly number[],
  code: string,
  summary: string,
  uncertainProviderMutation = false,
) {
  const response = await fetchWithTimeout(
    runtime,
    url,
    init,
    configuration.requestTimeoutMs,
    code,
    summary,
    uncertainProviderMutation,
  );
  if (!acceptedStatuses.includes(response.status)) fail(code, summary);
  return readBoundedJson(response, VERCEL_JSON_LIMIT, code, summary);
}

function parseDeploymentSummary(value: unknown, configuration: ContentDeploymentWorkerConfiguration) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("VERCEL_RESPONSE_INVALID", "Vercel returned an invalid deployment record.");
  }
  const row = value as Record<string, unknown>;
  const id = typeof row.uid === "string" ? row.uid : row.id;
  const readyState = typeof row.readyState === "string" ? row.readyState : row.state;
  const url = row.url === null ? null : row.url;
  if (
    typeof id !== "string" || !DEPLOYMENT_ID.test(id) ||
    typeof readyState !== "string" || !PROVIDER_STATES.has(readyState) ||
    !(row.target === null || row.target === "staging" || row.target === "production") ||
    typeof row.projectId !== "string" || row.projectId !== configuration.vercelProjectId ||
    !(url === null || typeof url === "string" && HOSTNAME.test(url)) ||
    !Number.isSafeInteger(row.createdAt)
  ) {
    fail("VERCEL_RESPONSE_INVALID", "Vercel returned an invalid deployment record.");
  }
  return Object.freeze({
    id,
    readyState,
    target: row.target,
    projectId: row.projectId,
    url,
    createdAt: row.createdAt as number,
    metadata: safeMetadata(row.meta),
  }) satisfies VercelDeploymentSummary;
}

async function recoverVercelDeployment(
  plan: ContentActivationPlanRecord,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const matches = new Map<string, VercelDeploymentSummary>();
  let until: string | null = null;
  for (let page = 0; page < 5; page += 1) {
    const parameters: Record<string, string> = {
      projectId: configuration.vercelProjectId,
      sha: plan.target.sourceRevision,
      target: activationEnvironment(plan),
      since: String(Math.max(0, Date.parse(plan.createdAt) - 60_000)),
      limit: "100",
    };
    if (until) parameters.until = until;
    const value = await vercelJson(
      configuration,
      runtime,
      vercelUrl("/v7/deployments", configuration, parameters),
      { method: "GET", headers: vercelHeaders(configuration) },
      [200],
      "VERCEL_RECOVERY_FAILED",
      "The Vercel deployment recovery request failed.",
    );
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      fail("VERCEL_RECOVERY_FAILED", "The Vercel deployment recovery response was invalid.");
    }
    const row = value as Record<string, unknown>;
    if (!Array.isArray(row.deployments) || row.deployments.length > 100) {
      fail("VERCEL_RECOVERY_FAILED", "The Vercel deployment recovery response was invalid.");
    }
    for (const candidate of row.deployments) {
      const deployment = parseDeploymentSummary(candidate, configuration);
      if (metadataMatches(deployment.metadata, plan)) {
        if (deployment.target !== activationEnvironment(plan)) {
          fail("VERCEL_DEPLOYMENT_MISMATCH", "The recovered Vercel deployment targets another environment.");
        }
        matches.set(deployment.id, deployment);
      }
    }
    const pagination = row.pagination;
    const next = pagination && typeof pagination === "object" && !Array.isArray(pagination)
      ? (pagination as Record<string, unknown>).next
      : null;
    if (next === null || next === undefined) break;
    if (!Number.isSafeInteger(next) || Number(next) < 0) {
      fail("VERCEL_RECOVERY_FAILED", "The Vercel deployment recovery pagination was invalid.");
    }
    until = String(next);
  }
  if (matches.size > 1) {
    fail("VERCEL_DEPLOYMENT_AMBIGUOUS", "More than one Vercel deployment is bound to this activation plan.");
  }
  return matches.values().next().value as VercelDeploymentSummary | undefined;
}

function parseCreatedDeploymentId(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("VERCEL_DEPLOYMENT_CREATE_FAILED", "Vercel returned an invalid deployment creation response.", true);
  }
  const row = value as Record<string, unknown>;
  const id = typeof row.id === "string" ? row.id : row.uid;
  if (typeof id !== "string" || !DEPLOYMENT_ID.test(id)) {
    fail("VERCEL_DEPLOYMENT_CREATE_FAILED", "Vercel returned an invalid deployment creation response.", true);
  }
  return id;
}

async function createVercelDeployment(
  plan: ContentActivationPlanRecord,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const value = await vercelJson(
    configuration,
    runtime,
    vercelUrl("/v13/deployments", configuration, { forceNew: "1" }),
    {
      method: "POST",
      headers: vercelHeaders(configuration, true),
      body: JSON.stringify({
        name: configuration.vercelProjectName,
        target: activationEnvironment(plan),
        gitSource: {
          type: "github",
          repoId: configuration.vercelGitHubRepoId,
          ref: configuration.vercelGitRef,
          sha: plan.target.sourceRevision,
        },
        meta: deploymentMetadata(plan),
      }),
    },
    [200, 201],
    "VERCEL_DEPLOYMENT_CREATE_FAILED",
    "The Vercel deployment creation request failed.",
    true,
  );
  return parseCreatedDeploymentId(value);
}

async function recoverAfterUncertainCreate(
  context: ClaimContext,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const deadline = runtime.now() + configuration.providerRecoveryTimeoutMs;
  do {
    await ensureLease(context, configuration, runtime);
    const recovered = await recoverVercelDeployment(context.plan, configuration, runtime);
    if (recovered) return recovered.id;
    const remaining = deadline - runtime.now();
    if (remaining <= 0) break;
    await runtime.sleep(Math.min(configuration.providerPollIntervalMs, remaining));
  } while (runtime.now() <= deadline);
  return null;
}

async function ensureVercelDeployment(
  context: ClaimContext,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  await ensureLease(context, configuration, runtime);
  const recovered = await recoverVercelDeployment(context.plan, configuration, runtime);
  if (recovered) return recovered.id;
  try {
    return await createVercelDeployment(context.plan, configuration, runtime);
  } catch (error) {
    const workerError = asWorkerError(error);
    if (!workerError.uncertainProviderMutation) throw workerError;
    const deploymentId = await recoverAfterUncertainCreate(context, configuration, runtime);
    if (deploymentId) return deploymentId;
    throw workerError;
  }
}

function parseDeploymentDetail(
  value: unknown,
  plan: ContentActivationPlanRecord,
  deploymentId: string,
  configuration: ContentDeploymentWorkerConfiguration,
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    fail("VERCEL_DEPLOYMENT_INVALID", "Vercel returned invalid deployment evidence.");
  }
  const row = value as Record<string, unknown>;
  const id = typeof row.id === "string" ? row.id : row.uid;
  const readyState = typeof row.readyState === "string" ? row.readyState : row.state;
  const project = row.project;
  const projectId = typeof row.projectId === "string"
    ? row.projectId
    : project && typeof project === "object" && !Array.isArray(project)
      ? (project as Record<string, unknown>).id
      : null;
  const url = row.url;
  const target = row.target;
  const gitSource = row.gitSource;
  const sourceRevision = gitSource && typeof gitSource === "object" && !Array.isArray(gitSource)
    ? (gitSource as Record<string, unknown>).sha
    : null;
  if (
    id !== deploymentId || !DEPLOYMENT_ID.test(deploymentId) ||
    typeof readyState !== "string" || !PROVIDER_STATES.has(readyState) ||
    (target !== "staging" && target !== "production") ||
    target !== activationEnvironment(plan) ||
    projectId !== configuration.vercelProjectId ||
    typeof url !== "string" || !HOSTNAME.test(url) ||
    sourceRevision !== plan.target.sourceRevision ||
    !Number.isSafeInteger(row.createdAt)
  ) {
    fail("VERCEL_DEPLOYMENT_MISMATCH", "The Vercel deployment does not match the signed activation target.");
  }
  const metadata = safeMetadata(row.meta);
  if (!metadataMatches(metadata, plan)) {
    fail("VERCEL_DEPLOYMENT_MISMATCH", "The Vercel deployment metadata does not match the activation plan.");
  }
  return Object.freeze({
    id: deploymentId,
    readyState,
    target,
    projectId,
    url,
    createdAt: row.createdAt as number,
    metadata,
    sourceRevision,
  }) satisfies VercelDeploymentDetail;
}

async function getVercelDeployment(
  plan: ContentActivationPlanRecord,
  deploymentId: string,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  const value = await vercelJson(
    configuration,
    runtime,
    vercelUrl(`/v13/deployments/${encodeURIComponent(deploymentId)}`, configuration, { withGitRepoInfo: "true" }),
    { method: "GET", headers: vercelHeaders(configuration) },
    [200],
    "VERCEL_DEPLOYMENT_STATUS_FAILED",
    "The Vercel deployment status request failed.",
  );
  return parseDeploymentDetail(value, plan, deploymentId, configuration);
}

async function waitForVercelDeployment(
  context: ClaimContext,
  deploymentId: string,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
): Promise<ProviderCompletion> {
  const deadline = runtime.now() + configuration.deploymentTimeoutMs;
  do {
    await ensureLease(context, configuration, runtime);
    const deployment = await getVercelDeployment(context.plan, deploymentId, configuration, runtime);
    if (deployment.readyState === "READY") {
      return Object.freeze({
        providerDeploymentId: deploymentId,
        deployedAt: canonicalTime(runtime.now()),
      });
    }
    if (!ACTIVE_PROVIDER_STATES.has(deployment.readyState)) {
      fail("VERCEL_DEPLOYMENT_FAILED", "The Vercel deployment reached a terminal failure state.");
    }
    const remaining = deadline - runtime.now();
    if (remaining <= 0) break;
    await runtime.sleep(Math.min(configuration.providerPollIntervalMs, remaining));
  } while (runtime.now() <= deadline);
  fail("VERCEL_DEPLOYMENT_TIMEOUT", "The Vercel deployment did not become ready before the Worker deadline.");
}

async function invalidateVercelCache(
  context: ClaimContext,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
): Promise<CacheCompletion> {
  const currentPlan = await ensureLease(context, configuration, runtime);
  const response = await fetchWithTimeout(
    runtime,
    vercelUrl("/v1/edge-cache/invalidate-by-tags", configuration, {
      projectIdOrName: configuration.vercelProjectId,
    }),
    {
      method: "POST",
      headers: vercelHeaders(configuration, true),
      body: JSON.stringify({
        tags: [...CONTENT_ACTIVATION_CACHE_TAGS],
        target: activationEnvironment(currentPlan) === "production" ? "production" : "preview",
      }),
    },
    configuration.requestTimeoutMs,
    "VERCEL_CACHE_INVALIDATION_FAILED",
    "The Vercel cache-tag invalidation request failed.",
  );
  if (response.status !== 200) {
    fail("VERCEL_CACHE_INVALIDATION_FAILED", "The Vercel cache-tag invalidation request failed.");
  }
  const body = await readBoundedJson(
    response,
    VERCEL_CACHE_BODY_LIMIT,
    "VERCEL_CACHE_INVALIDATION_FAILED",
    "The Vercel cache-tag invalidation response was invalid.",
  );
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== 0) {
    fail("VERCEL_CACHE_INVALIDATION_FAILED", "The Vercel cache-tag invalidation response was invalid.");
  }
  return Object.freeze({ cacheInvalidatedAt: canonicalTime(runtime.now()) });
}

function environmentOrigin(
  environment: ContentDeploymentEnvironment,
  configuration: ContentDeploymentWorkerConfiguration,
) {
  return environment === "production" ? configuration.productionOrigin : configuration.stagingOrigin;
}

async function smokeEnvironment(
  context: ClaimContext,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
): Promise<SmokeCompletion> {
  const expectedUrl = environmentOrigin(activationEnvironment(context.plan), configuration);
  const deadline = runtime.now() + configuration.smokeTimeoutMs;
  let failureSummary = "The deployment origin did not pass the bounded Vexle HTML smoke check.";
  do {
    await ensureLease(context, configuration, runtime);
    try {
      const response = await fetchWithTimeout(
        runtime,
        expectedUrl,
        {
          method: "GET",
          headers: {
            Accept: "text/html",
            "Cache-Control": "no-cache",
            "User-Agent": "Vexle-Content-Deployment-Worker/1",
          },
        },
        configuration.requestTimeoutMs,
        "SMOKE_CHECK_FAILED",
        "The deployment smoke request failed.",
      );
      const contentType = response.headers.get("content-type")?.toLowerCase();
      const responseUrl = response.url || expectedUrl;
      const body = decodeUtf8(
        await readBoundedBytes(response, SMOKE_BODY_LIMIT, "SMOKE_CHECK_FAILED", "The deployment smoke response was too large."),
        "SMOKE_CHECK_FAILED",
        "The deployment smoke response was invalid.",
      );
      if (response.status !== 200) {
        failureSummary = "The deployment smoke response did not return HTTP 200.";
      } else if (!contentType?.startsWith("text/html")) {
        failureSummary = "The deployment smoke response was not HTML.";
      } else if (responseUrl !== expectedUrl) {
        failureSummary = "The deployment smoke response did not preserve the exact environment origin.";
      } else if (!/<title[^>]*>\s*Vexle\b/i.test(body)) {
        failureSummary = "The deployment smoke response did not contain the Vexle title marker.";
      } else {
        return Object.freeze({ smokeCheckedAt: canonicalTime(runtime.now()) });
      }
    } catch (error) {
      if (!(error instanceof ContentDeploymentWorkerError) || error.code !== "SMOKE_CHECK_FAILED") throw error;
      failureSummary = error.message;
    }
    const remaining = deadline - runtime.now();
    if (remaining <= 0) break;
    await runtime.sleep(Math.min(configuration.providerPollIntervalMs, remaining));
  } while (runtime.now() <= deadline);
  fail("SMOKE_CHECK_FAILED", failureSummary);
}

async function acknowledgeSuccess(
  plan: ContentActivationPlanRecord,
  evidence: {
    providerDeploymentId: string;
    deployedAt: string;
    cacheInvalidatedAt: string;
    smokeCheckedAt: string;
  },
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  if (!plan.claim) fail("ACKNOWLEDGEMENT_FAILED", "The activation claim is unavailable for success acknowledgement.");
  const value = await controlPost(
    configuration,
    runtime,
    `/api/v1/ops/content/activations/worker/${encodeURIComponent(plan.id)}/ack`,
    {
      action: "succeed",
      requestId: validUuid(runtime.uuid(), "success acknowledgement request ID"),
      expectedRevision: plan.revision,
      claimId: plan.claim.claimId,
      providerDeploymentId: evidence.providerDeploymentId,
      deployedRevision: plan.target.sourceRevision,
      deployedAt: evidence.deployedAt,
      cacheTags: [...CONTENT_ACTIVATION_CACHE_TAGS],
      cacheInvalidatedAt: evidence.cacheInvalidatedAt,
      baseUrl: environmentOrigin(activationEnvironment(plan), configuration),
      smokeCheckedAt: evidence.smokeCheckedAt,
      smokeStatus: "passed",
    },
    "ACKNOWLEDGEMENT_FAILED",
    "The activation success acknowledgement failed.",
  );
  parseAckProjection(value, plan.id, "succeeded");
}

function safeFailureSummary(error: ContentDeploymentWorkerError) {
  const normalized = error.message.trim().replace(/\s+/g, " ");
  const summary = normalized.length >= 10 ? normalized : "The deployment Worker failed safely.";
  return summary.slice(0, 500);
}

async function acknowledgeFailure(
  plan: ContentActivationPlanRecord,
  error: ContentDeploymentWorkerError,
  configuration: ContentDeploymentWorkerConfiguration,
  runtime: ContentDeploymentWorkerRuntime,
) {
  if (!plan.claim || !FAILURE_CODE.test(error.code)) {
    fail("ACKNOWLEDGEMENT_FAILED", "The activation failure acknowledgement is invalid.");
  }
  const value = await controlPost(
    configuration,
    runtime,
    `/api/v1/ops/content/activations/worker/${encodeURIComponent(plan.id)}/ack`,
    {
      action: "fail",
      requestId: validUuid(runtime.uuid(), "failure acknowledgement request ID"),
      expectedRevision: plan.revision,
      claimId: plan.claim.claimId,
      failureCode: error.code,
      failureSummary: safeFailureSummary(error),
    },
    "ACKNOWLEDGEMENT_FAILED",
    "The activation failure acknowledgement failed.",
  );
  parseAckProjection(value, plan.id, "failed");
}

function asWorkerError(error: unknown) {
  return error instanceof ContentDeploymentWorkerError
    ? error
    : new ContentDeploymentWorkerError("WORKER_INTERNAL_ERROR", "The deployment Worker stopped on an internal error.");
}

export async function runContentDeploymentWorkerOnce(input: {
  environment: ContentDeploymentEnvironment;
  configuration: ContentDeploymentWorkerConfiguration;
  runtime?: ContentDeploymentWorkerRuntime;
}): Promise<ContentDeploymentWorkerResult> {
  if (input.environment !== "staging" && input.environment !== "production") {
    fail("WORKER_ENVIRONMENT_INVALID", "The deployment Worker environment is invalid.");
  }
  const runtime = input.runtime ?? contentDeploymentWorkerRuntime();
  const claimedPlan = await claimDuePlan(input.environment, input.configuration, runtime);
  if (!claimedPlan) return Object.freeze({ status: "idle", environment: input.environment });
  const context: ClaimContext = { plan: claimedPlan };
  let providerDeploymentId: string | null = null;
  try {
    providerDeploymentId = await ensureVercelDeployment(context, input.configuration, runtime);
    const deployed = await waitForVercelDeployment(context, providerDeploymentId, input.configuration, runtime);
    const cached = await invalidateVercelCache(context, input.configuration, runtime);
    const smoked = await smokeEnvironment(context, input.configuration, runtime);
    await ensureLease(context, input.configuration, runtime);
    await acknowledgeSuccess(context.plan, {
      providerDeploymentId,
      deployedAt: deployed.deployedAt,
      cacheInvalidatedAt: cached.cacheInvalidatedAt,
      smokeCheckedAt: smoked.smokeCheckedAt,
    }, input.configuration, runtime);
    return Object.freeze({
      status: "succeeded",
      environment: input.environment,
      planId: context.plan.id,
      providerDeploymentId,
    });
  } catch (caught) {
    const error = asWorkerError(caught);
    if (error.code === "ACKNOWLEDGEMENT_FAILED" || error.code === "CLAIM_RENEWAL_FAILED") {
      return Object.freeze({
        status: "failed",
        environment: input.environment,
        planId: context.plan.id,
        providerDeploymentId,
        code: error.code,
        acknowledged: false,
      });
    }
    try {
      await ensureLease(context, input.configuration, runtime);
      await acknowledgeFailure(context.plan, error, input.configuration, runtime);
      return Object.freeze({
        status: "failed",
        environment: input.environment,
        planId: context.plan.id,
        providerDeploymentId,
        code: error.code,
        acknowledged: true,
      });
    } catch {
      return Object.freeze({
        status: "failed",
        environment: input.environment,
        planId: context.plan.id,
        providerDeploymentId,
        code: error.code,
        acknowledged: false,
      });
    }
  }
}
