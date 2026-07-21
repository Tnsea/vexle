import {
  ContentDeploymentWorkerError,
  CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
  contentDeploymentWorkerRuntime,
  loadContentDeploymentWorkerConfiguration,
  runContentDeploymentWorkerOnce,
  type ContentDeploymentEnvironment,
} from "../src/server/content-deployment-worker";

function parseArguments(values: readonly string[]) {
  let environment: ContentDeploymentEnvironment | null = null;
  let loop = false;
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === "--environment") {
      const next = values[index + 1];
      if (environment || (next !== "staging" && next !== "production")) {
        throw new ContentDeploymentWorkerError("WORKER_ARGUMENTS_INVALID", "The deployment Worker arguments are invalid.");
      }
      environment = next;
      index += 1;
    } else if (value === "--loop" && !loop) {
      loop = true;
    } else {
      throw new ContentDeploymentWorkerError("WORKER_ARGUMENTS_INVALID", "The deployment Worker arguments are invalid.");
    }
  }
  if (!environment) {
    throw new ContentDeploymentWorkerError("WORKER_ARGUMENTS_INVALID", "The deployment Worker environment is required.");
  }
  return Object.freeze({ environment, loop });
}

function safeLog(value: {
  environment?: ContentDeploymentEnvironment;
  phase: string;
  code?: string;
  planId?: string;
  providerDeploymentId?: string | null;
}) {
  console.log(JSON.stringify({
    rulesVersion: CONTENT_DEPLOYMENT_WORKER_RULES_VERSION,
    environment: value.environment ?? null,
    phase: value.phase,
    code: value.code ?? null,
    planId: value.planId ?? null,
    providerDeploymentId: value.providerDeploymentId ?? null,
  }));
}

async function main() {
  let stopping = false;
  const stop = () => {
    stopping = true;
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  try {
    const args = parseArguments(process.argv.slice(2));
    const configuration = loadContentDeploymentWorkerConfiguration();
    const runtime = contentDeploymentWorkerRuntime();
    do {
      try {
        const result = await runContentDeploymentWorkerOnce({
          environment: args.environment,
          configuration,
          runtime,
        });
        safeLog({
          environment: result.environment,
          phase: result.status,
          ...(result.status === "idle" ? {} : {
            planId: result.planId,
            providerDeploymentId: result.providerDeploymentId,
          }),
          ...(result.status === "failed" ? { code: result.code } : {}),
        });
        if (!args.loop && result.status === "failed") process.exitCode = 1;
      } catch (error) {
        const workerError = error instanceof ContentDeploymentWorkerError
          ? error
          : new ContentDeploymentWorkerError("WORKER_INTERNAL_ERROR", "The deployment Worker stopped on an internal error.");
        safeLog({ environment: args.environment, phase: "error", code: workerError.code });
        if (!args.loop) process.exitCode = 1;
      }
      if (!args.loop || stopping) break;
      await runtime.sleep(configuration.idlePollIntervalMs);
    } while (!stopping);
  } catch (error) {
    const workerError = error instanceof ContentDeploymentWorkerError
      ? error
      : new ContentDeploymentWorkerError("WORKER_INTERNAL_ERROR", "The deployment Worker failed to start.");
    safeLog({ phase: "startup_failed", code: workerError.code });
    process.exitCode = 1;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
  }
}

void main();
