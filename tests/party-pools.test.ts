import assert from "node:assert/strict";
import test from "node:test";

import { flagCatalog } from "@/lib/flag-catalog";
import { findLiveEventBySlug } from "@/lib/events";
import { findPack } from "@/lib/packs";
import {
  parsePartyPoolId,
  partyClassicsPoolSnapshot,
  partyGrowthPackPoolSnapshot,
  partyLiveEventPoolSnapshot,
  partyPoolFlagForRound,
  partyWorldPoolSnapshot,
  permanentPartyPoolPackKeys,
  validatePartyPoolSnapshot,
} from "@/lib/party-pools";

test("Party pool IDs and the two open snapshots are frozen and bounded", () => {
  assert.deepEqual(parsePartyPoolId("classics"), { type: "classics", key: null });
  assert.deepEqual(parsePartyPoolId("world"), { type: "world", key: null });
  assert.deepEqual(parsePartyPoolId("pack:growth-circle-focus"), {
    type: "growth-pack",
    key: "growth-circle-focus",
  });
  assert.deepEqual(parsePartyPoolId("event:vexle-colour-relay-2026"), {
    type: "live-event",
    key: "vexle-colour-relay-2026",
  });
  assert.throws(() => parsePartyPoolId("pack:../private"), /pool is invalid/);

  const classics = partyClassicsPoolSnapshot();
  const world = partyWorldPoolSnapshot();
  assert.equal(classics.flagCodes.length, 16);
  assert.equal(world.flagCodes.length, 89);
  assert.equal(new Set(world.flagCodes).size, 89);
  assert.equal(world.flagCodes.includes("gr"), false);
  assert.equal(flagCatalog.length, 120);
  assert.equal(validatePartyPoolSnapshot(classics), classics);
  assert.equal(validatePartyPoolSnapshot(world), world);
  assert.equal(Object.isFrozen(world.flagCodes), true);
  assert.equal(Object.isFrozen(world), true);
});

test("Growth and Event Party snapshots freeze exact Pack provenance", () => {
  const pack = findPack("growth-tricolour-studio");
  const event = findLiveEventBySlug("colour-relay-2026");
  assert.ok(pack);
  assert.ok(event);
  const growth = partyGrowthPackPoolSnapshot(pack);
  const live = partyLiveEventPoolSnapshot(event, pack);
  assert.equal(growth.id, "pack:growth-tricolour-studio");
  assert.equal(live.id, "event:vexle-colour-relay-2026");
  assert.equal(growth.contentVersion, pack.contentVersion);
  assert.equal(live.contentVersion, pack.contentVersion);
  assert.deepEqual(growth.flagCodes, pack.flagCodes);
  assert.deepEqual(live.flagCodes, pack.flagCodes);
  assert.notEqual(growth.digest, live.digest);
});

test("Party pool round order is deterministic and avoids repeats until exhaustion", () => {
  const pack = findPack("growth-circle-focus");
  assert.ok(pack);
  const pool = partyGrowthPackPoolSnapshot(pack);
  const firstCycle = Array.from({ length: pool.flagCodes.length }, (_, index) =>
    partyPoolFlagForRound("lobby-seed", index + 1, pool).code,
  );
  const secondCycle = Array.from({ length: pool.flagCodes.length }, (_, index) =>
    partyPoolFlagForRound("lobby-seed", pool.flagCodes.length + index + 1, pool).code,
  );
  assert.equal(new Set(firstCycle).size, pool.flagCodes.length);
  assert.equal(new Set(secondCycle).size, pool.flagCodes.length);
  assert.deepEqual(
    firstCycle,
    Array.from({ length: pool.flagCodes.length }, (_, index) =>
      partyPoolFlagForRound("lobby-seed", index + 1, pool).code,
    ),
  );
  assert.notEqual(secondCycle[0], firstCycle.at(-1));
  assert.equal(firstCycle.every((code) => pool.flagCodes.includes(code)), true);
  assert.throws(() => partyPoolFlagForRound("lobby-seed", 0, pool), /round seed is invalid/);

  for (let seedIndex = 0; seedIndex < 1_000; seedIndex += 1) {
    const seed = `party-pool-seed-${seedIndex}`;
    const sequence = Array.from({ length: 10 }, (_, index) =>
      partyPoolFlagForRound(seed, index + 1, pool).code,
    );
    assert.deepEqual(
      sequence,
      Array.from({ length: 10 }, (_, index) =>
        partyPoolFlagForRound(seed, index + 1, pool).code,
      ),
    );
    for (let offset = 0; offset < sequence.length; offset += pool.flagCodes.length) {
      const cycle = sequence.slice(offset, offset + pool.flagCodes.length);
      assert.equal(new Set(cycle).size, cycle.length);
      assert.equal(cycle.every((code) => pool.flagCodes.includes(code)), true);
      if (offset > 0) assert.notEqual(cycle[0], sequence[offset - 1]);
    }
  }
});

test("only permanent play-earned Growth grants qualify as Party pools", () => {
  const base = {
    entitlement_type: "growth_pack",
    entitlement_key: "growth-circle-focus",
    source_type: "play_unlock",
    ends_at: null,
    revoked_at: null,
  };
  const keys = permanentPartyPoolPackKeys([
    base,
    { ...base, entitlement_key: "bounty-pack", source_type: "bounty", ends_at: 10 },
    { ...base, entitlement_key: "temporary-pack", ends_at: 10 },
    { ...base, entitlement_key: "revoked-pack", revoked_at: 10 },
    { ...base, entitlement_key: "wrong-type", entitlement_type: "sticker" },
  ]);
  assert.deepEqual([...keys], ["growth-circle-focus"]);
});

test("Party pool validation rejects changed flags and digests", () => {
  const pool = partyClassicsPoolSnapshot();
  assert.throws(
    () => validatePartyPoolSnapshot({ ...pool, flagCodes: [...pool.flagCodes, "zz"] }),
    /stored Party flag pool is invalid/,
  );
  assert.throws(
    () => validatePartyPoolSnapshot({ ...pool, digest: "0".repeat(64) }),
    /stored Party flag pool is invalid/,
  );
});
