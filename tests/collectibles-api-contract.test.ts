import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("collectible reads and equip responses preserve the private no-referrer boundary", async () => {
  const [readRoute, equipRoute] = await Promise.all([
    readFile(new URL("../src/app/api/v1/collectibles/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../src/app/api/v1/collectibles/[collectibleId]/equip/route.ts", import.meta.url), "utf8"),
  ]);
  for (const source of [readRoute, equipRoute]) {
    assert.match(source, /"Cache-Control": "private, no-store"/);
    assert.match(source, /"Referrer-Policy": "no-referrer"/);
    assert.match(source, /Vary: "Cookie"/);
    assert.doesNotMatch(source, /Growth|process_growth|Archive|grant|claim|probability/i);
  }
});
