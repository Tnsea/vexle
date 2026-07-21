import { createHash } from "node:crypto";

import {
  DAILY_FLAG_CODES_V1,
  findFlag,
  PRACTICE_FLAG_CODES_V1,
} from "@/lib/flag-catalog";
import type { LiveEventDefinition } from "@/lib/events";
import type { PackDefinition } from "@/lib/packs";

export const PARTY_POOL_RULES_VERSION = "party-pool-v1" as const;
export const PARTY_CLASSICS_POOL_VERSION = "party-classics-v1" as const;
export const PARTY_WORLD_POOL_VERSION = "party-world-v1" as const;
export const PARTY_MAX_POOL_FLAGS = 89;

export type PartyPoolType = "classics" | "world" | "growth-pack" | "live-event";

export interface PartyPoolSnapshot {
  rulesVersion: typeof PARTY_POOL_RULES_VERSION;
  id: string;
  type: PartyPoolType;
  title: string;
  contentVersion: string;
  packKey: string | null;
  eventKey: string | null;
  flagCodes: readonly string[];
  digest: string;
}

export interface PartyPoolAccessGrant {
  entitlement_type: string;
  entitlement_key: string;
  source_type: string;
  ends_at: number | null;
  revoked_at: number | null;
}

export type ParsedPartyPoolId =
  | { type: "classics"; key: null }
  | { type: "world"; key: null }
  | { type: "growth-pack"; key: string }
  | { type: "live-event"; key: string };

const PARTY_POOL_KEY_PATTERN = /^[a-z0-9][a-z0-9-]{2,79}$/;
const PARTY_POOL_DIGEST_PATTERN = /^[a-f0-9]{64}$/;
const PARTY_FLAG_CODE_PATTERN = /^[a-z]{2}$/;

export function parsePartyPoolId(input: unknown): ParsedPartyPoolId {
  if (input === "classics") return { type: "classics", key: null };
  if (input === "world") return { type: "world", key: null };
  if (typeof input !== "string" || input.length > 86) {
    throw new TypeError("The Party flag pool is invalid.");
  }
  const match = /^(pack|event):([a-z0-9][a-z0-9-]{2,79})$/.exec(input);
  if (!match || !PARTY_POOL_KEY_PATTERN.test(match[2]!)) {
    throw new TypeError("The Party flag pool is invalid.");
  }
  return match[1] === "pack"
    ? { type: "growth-pack", key: match[2]! }
    : { type: "live-event", key: match[2]! };
}

export function permanentPartyPoolPackKeys(
  grants: readonly PartyPoolAccessGrant[],
) {
  return new Set(
    grants.flatMap((grant) =>
      grant.entitlement_type === "growth_pack" &&
      grant.revoked_at === null &&
      grant.ends_at === null &&
      grant.source_type !== "bounty"
        ? [grant.entitlement_key]
        : [],
    ),
  );
}

function canonicalDigestInput(input: Omit<PartyPoolSnapshot, "digest" | "title">) {
  return [
    PARTY_POOL_RULES_VERSION,
    input.type,
    input.packKey ?? "",
    input.eventKey ?? "",
    input.contentVersion,
    input.flagCodes.join(","),
  ].join("\n");
}

export function partyPoolDigest(
  input: Omit<PartyPoolSnapshot, "digest" | "title">,
) {
  return createHash("sha256")
    .update(`party-pool-snapshot-v1\n${canonicalDigestInput(input)}`)
    .digest("hex");
}

function frozenSnapshot(
  input: Omit<PartyPoolSnapshot, "digest" | "rulesVersion">,
): PartyPoolSnapshot {
  const base = {
    ...input,
    rulesVersion: PARTY_POOL_RULES_VERSION,
    flagCodes: Object.freeze([...input.flagCodes]),
  } satisfies Omit<PartyPoolSnapshot, "digest">;
  return Object.freeze({
    ...base,
    digest: partyPoolDigest(base),
  });
}

export function partyClassicsPoolSnapshot() {
  return frozenSnapshot({
    id: "classics",
    type: "classics",
    title: "Classics",
    contentVersion: PARTY_CLASSICS_POOL_VERSION,
    packKey: null,
    eventKey: null,
    flagCodes: DAILY_FLAG_CODES_V1,
  });
}

export function partyWorldPoolSnapshot() {
  return frozenSnapshot({
    id: "world",
    type: "world",
    title: "Whole World",
    contentVersion: PARTY_WORLD_POOL_VERSION,
    packKey: null,
    eventKey: null,
    flagCodes: PRACTICE_FLAG_CODES_V1,
  });
}

export function partyGrowthPackPoolSnapshot(pack: PackDefinition) {
  if (pack.accessType !== "growth") {
    throw new TypeError("Only Growth Packs can become earned Party pools.");
  }
  return frozenSnapshot({
    id: `pack:${pack.key}`,
    type: "growth-pack",
    title: pack.title,
    contentVersion: pack.contentVersion,
    packKey: pack.key,
    eventKey: null,
    flagCodes: pack.flagCodes,
  });
}

export function partyLiveEventPoolSnapshot(
  event: LiveEventDefinition,
  pack: PackDefinition,
) {
  if (
    pack.accessType !== "growth" ||
    event.packKey !== pack.key ||
    event.packContentVersion !== pack.contentVersion
  ) {
    throw new TypeError("The live Event Party pool is invalid.");
  }
  return frozenSnapshot({
    id: `event:${event.key}`,
    type: "live-event",
    title: event.title,
    contentVersion: pack.contentVersion,
    packKey: pack.key,
    eventKey: event.key,
    flagCodes: pack.flagCodes,
  });
}

export function validatePartyPoolSnapshot(
  value: PartyPoolSnapshot,
): PartyPoolSnapshot {
  const parsed = parsePartyPoolId(value.id);
  const unique = new Set(value.flagCodes);
  const keysMatch =
    (value.type === "classics" && parsed.type === "classics" && value.packKey === null && value.eventKey === null) ||
    (value.type === "world" && parsed.type === "world" && value.packKey === null && value.eventKey === null) ||
    (value.type === "growth-pack" && parsed.type === "growth-pack" && parsed.key === value.packKey && value.eventKey === null) ||
    (value.type === "live-event" && parsed.type === "live-event" && parsed.key === value.eventKey && value.packKey !== null);
  if (
    value.rulesVersion !== PARTY_POOL_RULES_VERSION ||
    !keysMatch ||
    value.title.trim() !== value.title ||
    value.title.length < 1 ||
    value.title.length > 100 ||
    value.contentVersion.length < 3 ||
    value.contentVersion.length > 80 ||
    value.flagCodes.length < 1 ||
    value.flagCodes.length > PARTY_MAX_POOL_FLAGS ||
    unique.size !== value.flagCodes.length ||
    value.flagCodes.some(
      (code) => !PARTY_FLAG_CODE_PATTERN.test(code) || !findFlag(code),
    ) ||
    !PARTY_POOL_DIGEST_PATTERN.test(value.digest) ||
    partyPoolDigest(value) !== value.digest
  ) {
    throw new TypeError("The stored Party flag pool is invalid.");
  }
  return value;
}

function cycleOrder(
  seed: string,
  pool: PartyPoolSnapshot,
  cycleIndex: number,
  previousLast: string | null,
) {
  const ordered = [...pool.flagCodes].sort((left, right) => {
    const leftKey = createHash("sha256")
      .update(`party-pool-order-v1:${seed}:${pool.digest}:${cycleIndex}:${left}`)
      .digest("hex");
    const rightKey = createHash("sha256")
      .update(`party-pool-order-v1:${seed}:${pool.digest}:${cycleIndex}:${right}`)
      .digest("hex");
    return leftKey.localeCompare(rightKey) || left.localeCompare(right);
  });
  if (ordered.length > 1 && previousLast !== null && ordered[0] === previousLast) {
    [ordered[0], ordered[1]] = [ordered[1]!, ordered[0]!];
  }
  return ordered;
}

export function partyPoolFlagForRound(
  seed: string,
  roundIndex: number,
  rawPool: PartyPoolSnapshot,
) {
  if (!seed || !Number.isSafeInteger(roundIndex) || roundIndex < 1 || roundIndex > 10) {
    throw new TypeError("The Party pool round seed is invalid.");
  }
  const pool = validatePartyPoolSnapshot(rawPool);
  const cycleIndex = Math.floor((roundIndex - 1) / pool.flagCodes.length);
  const offset = (roundIndex - 1) % pool.flagCodes.length;
  let previousLast: string | null = null;
  let order: string[] = [];
  for (let cycle = 0; cycle <= cycleIndex; cycle += 1) {
    order = cycleOrder(seed, pool, cycle, previousLast);
    previousLast = order.at(-1) ?? null;
  }
  const code = order[offset];
  const flag = code ? findFlag(code) : undefined;
  if (!flag) throw new TypeError("The Party pool round is unavailable.");
  return flag;
}

export function partyPoolPublicSummary(pool: PartyPoolSnapshot) {
  validatePartyPoolSnapshot(pool);
  return {
    rulesVersion: pool.rulesVersion,
    id: pool.id,
    type: pool.type,
    title: pool.title,
    flagCount: pool.flagCodes.length,
    contentVersion: pool.contentVersion,
  } as const;
}
