import { scaffoldCurrentContentReleaseDraft } from "../src/lib/content-release-draft";

function parseArguments(values: readonly string[]) {
  const allowed = new Set(["--id", "--actor", "--created-at"]);
  const parsed = new Map<string, string>();
  for (let index = 0; index < values.length; index += 2) {
    const key = values[index];
    const value = values[index + 1];
    if (!key || !allowed.has(key) || !value || value.startsWith("--")) {
      throw new TypeError(
        "Usage: npm run content:draft -- --id <release-id> --actor <actor> --created-at <canonical-UTC>",
      );
    }
    if (parsed.has(key)) throw new TypeError(`Argument ${key} cannot be repeated.`);
    parsed.set(key, value);
  }
  if (parsed.size !== allowed.size) {
    throw new TypeError(
      "Usage: npm run content:draft -- --id <release-id> --actor <actor> --created-at <canonical-UTC>",
    );
  }
  return {
    id: parsed.get("--id")!,
    preparedBy: parsed.get("--actor")!,
    createdAt: parsed.get("--created-at")!,
  };
}

try {
  const artifact = scaffoldCurrentContentReleaseDraft(parseArguments(process.argv.slice(2)));
  console.log(JSON.stringify(artifact, null, 2));
} catch (error) {
  const message = error instanceof Error ? error.message : "Unknown Draft scaffold error.";
  console.error(`Content release Draft scaffold failed: ${message}`);
  process.exitCode = 1;
}
