import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import {
  applyContentAssetRegistrationRepository,
  ContentAssetRepositoryError,
  planContentAssetRegistrationRepository,
} from "@/server/content-asset-repository";

function argument(name: string) {
  const index = process.argv.indexOf(name);
  return index < 0 ? null : process.argv[index + 1] ?? null;
}

async function main() {
  const bundleArgument = argument("--bundle");
  const apply = process.argv.includes("--apply");
  if (!bundleArgument) {
    throw new ContentAssetRepositoryError(
      "REGISTRATION_BUNDLE_REQUIRED",
      "Usage: npm run content:asset:apply -- --bundle <file> [--apply]",
    );
  }
  const bundlePath = resolve(bundleArgument);
  const source = await readFile(bundlePath, "utf8");
  if (Buffer.byteLength(source, "utf8") > 4_194_304) {
    throw new ContentAssetRepositoryError(
      "REGISTRATION_BUNDLE_TOO_LARGE",
      "The registration bundle exceeds 4 MiB.",
    );
  }
  let bundle: unknown;
  try {
    bundle = JSON.parse(source);
  } catch {
    throw new ContentAssetRepositoryError(
      "REGISTRATION_BUNDLE_INVALID",
      "The registration bundle is not valid JSON.",
    );
  }
  const plan = await planContentAssetRegistrationRepository({
    root: process.cwd(),
    bundle,
  });
  if (!apply) {
    process.stdout.write(`${JSON.stringify({
      mode: "check",
      assetId: plan.bundle.artifact.asset.assetId,
      flagCode: plan.bundle.artifact.asset.flagCode,
      artifactDigest: plan.bundle.artifactDigest,
      paths: [...plan.files.keys()].map((path) => path.slice(plan.root.length + 1)),
    }, null, 2)}\n`);
    return;
  }
  const result = await applyContentAssetRegistrationRepository(plan);
  process.stdout.write(`${JSON.stringify({ mode: "applied", ...result }, null, 2)}\n`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "The registration bundle could not be applied.";
  process.stderr.write(`${message}\n`);
  process.exitCode = 1;
});
