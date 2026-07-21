import { buildCurrentContentSnapshot } from "../src/lib/content-release";
import {
  createContentDeploymentProvenance,
  type ContentDeploymentEnvironment,
} from "../src/lib/content-release-provenance";
import { currentContentRelease } from "../src/lib/content-release-lock";

function parseArguments(values: readonly string[]) {
  const allowed = new Set([
    "--environment",
    "--source-revision",
    "--build-id",
    "--key-id",
    "--built-at",
  ]);
  const parsed = new Map<string, string>();
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key || !allowed.has(key) || !value || value.startsWith("--")) {
      throw new TypeError("Invalid Content provenance create arguments.");
    }
    if (parsed.has(key)) throw new TypeError(`Argument ${key} cannot be repeated.`);
    parsed.set(key, value);
  }
  if (parsed.size !== allowed.size) {
    throw new TypeError("Content provenance create requires all five explicit arguments.");
  }
  return {
    environment: parsed.get("--environment") as ContentDeploymentEnvironment,
    sourceRevision: parsed.get("--source-revision")!,
    buildId: parsed.get("--build-id")!,
    keyId: parsed.get("--key-id")!,
    builtAt: parsed.get("--built-at")!,
  };
}

try {
  const privateKey = process.env.VEXLE_CONTENT_PROVENANCE_PRIVATE_KEY;
  if (!privateKey) throw new TypeError("The CI-only provenance private key is not configured.");
  const envelope = createContentDeploymentProvenance({
    ...parseArguments(process.argv.slice(2)),
    release: currentContentRelease,
    snapshot: buildCurrentContentSnapshot(),
    privateKey,
  });
  console.log(JSON.stringify(envelope, null, 2));
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown provenance signing error.";
  console.error(`Content deployment provenance creation failed: ${message}`);
  process.exitCode = 1;
}
