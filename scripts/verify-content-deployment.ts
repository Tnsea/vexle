import { readFile, stat } from "node:fs/promises";
import { resolve } from "node:path";

import { buildCurrentContentSnapshot } from "../src/lib/content-release";
import {
  verifyContentDeploymentProvenance,
  type ContentDeploymentEnvironment,
} from "../src/lib/content-release-provenance";
import { currentContentRelease } from "../src/lib/content-release-lock";

function parseArguments(values: readonly string[]) {
  const allowed = new Set([
    "--file",
    "--environment",
    "--source-revision",
    "--build-id",
    "--key-id",
  ]);
  const parsed = new Map<string, string>();
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key || !allowed.has(key) || !value || value.startsWith("--")) {
      throw new TypeError("Invalid Content deployment verification arguments.");
    }
    if (parsed.has(key)) throw new TypeError(`Argument ${key} cannot be repeated.`);
    parsed.set(key, value);
  }
  if (parsed.size !== allowed.size) {
    throw new TypeError("Content deployment verification requires all five explicit arguments.");
  }
  return {
    file: parsed.get("--file")!,
    expectedEnvironment: parsed.get("--environment") as ContentDeploymentEnvironment,
    expectedSourceRevision: parsed.get("--source-revision")!,
    expectedBuildId: parsed.get("--build-id")!,
    expectedKeyId: parsed.get("--key-id")!,
  };
}

async function main() {
  try {
    const publicKey = process.env.VEXLE_CONTENT_PROVENANCE_PUBLIC_KEY;
    if (!publicKey) throw new TypeError("The provenance verification public key is not configured.");
    const args = parseArguments(process.argv.slice(2));
    const filePath = resolve(args.file);
    const metadata = await stat(filePath);
    if (!metadata.isFile() || metadata.size < 1 || metadata.size > 32 * 1024) {
      throw new TypeError("The provenance envelope file is invalid or too large.");
    }
    const envelope = JSON.parse(await readFile(filePath, "utf8")) as unknown;
    const verified = verifyContentDeploymentProvenance({
      ...args,
      envelope,
      release: currentContentRelease,
      snapshot: buildCurrentContentSnapshot(),
      publicKey,
    });
    console.log(
      `Content deployment ${verified.payload.buildId} is verified for ${verified.payload.environment} (${verified.payload.releaseId}).`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown deployment verification error.";
    console.error(`Content deployment verification failed: ${message}`);
    process.exitCode = 1;
  }
}

void main();
