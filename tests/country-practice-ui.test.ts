import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

const root = process.cwd();

test("locked country Practice requests one code and removes random navigation", async () => {
  const source = await readFile(join(root, "src/components/FlagGame.tsx"), "utf8");
  assert.match(source, /lockedFlagCode\?: string/);
  assert.match(source, /practice\.initialFlagCode !== practice\.lockedFlagCode/);
  assert.match(source, /puzzles\/practice\?code=\$\{encodeURIComponent\(practice\.lockedFlagCode\)\}/);
  assert.match(source, /response\.puzzle\.flagCode !== practice\.lockedFlagCode/);
  assert.match(source, /!practice\?\.lockedFlagCode && \(/);
  assert.match(source, /countryPage=\{practice\?\.lockedFlagCode/);
});

test("country result uses same-country retry and published continuation links", async () => {
  const source = await readFile(join(root, "src/components/ResultPanel.tsx"), "utf8");
  assert.match(source, /`Retry \$\{countryPage\.country\}`/);
  assert.match(source, />\s*Daily\s*<\/Link>/);
  assert.match(source, />\s*All Flags\s*<\/Link>/);
  assert.match(source, /Practice \{related\.country\}/);
  assert.match(source, /mode === "practice" &&\s*!countryPage/);
});

test("home Daily completion continues to the dedicated practice page", async () => {
  const source = await readFile(join(root, "src/components/ResultPanel.tsx"), "utf8");
  assert.match(source, /isDaily \? \(\s*<Link className="submit" href="\/flags">Continue to practice<\/Link>/);
  assert.match(source, /More from this result/);
});
