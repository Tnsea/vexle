import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

const testDirectory = resolve(process.cwd(), "tests");
const allTestNames = readdirSync(testDirectory)
  .filter((name) => name.endsWith(".test.ts") && name !== "api.integration.test.ts")
  .sort();
const coreTestNames = [
  "account-center.test.ts",
  "adsense-readiness.test.ts",
  "community-changelog-support.test.ts",
  "core-release-scope.test.ts",
  "country-flag-pages.test.ts",
  "country-practice-ui.test.ts",
  "daily-insights.test.ts",
  "daily-ranking-panel.test.ts",
  "daily-ranking.test.ts",
  "flag-asset-publication-gates.test.ts",
  "header-account-actions.test.ts",
  "homepage-seo.test.ts",
  "password-account.test.ts",
  "publication-gate-runtime.test.ts",
  "site-navigation.test.ts",
];
const scope = process.argv[2] ?? "all";
if (scope !== "all" && scope !== "core") {
  throw new Error(`Unknown test scope: ${scope}`);
}
const testFiles = (scope === "core" ? coreTestNames : allTestNames)
  .map((name) => resolve(testDirectory, name));

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", "--test", "--test-concurrency=2", ...testFiles],
  { cwd: process.cwd(), env: process.env, stdio: "inherit" },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
