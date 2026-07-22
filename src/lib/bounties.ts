import {
  flagCodeMayEnterPublicSurface,
} from "@/lib/flag-assets/publication-gates";
import {
  findFlag,
  flagModelDetail,
} from "@/lib/flag-catalog";
import {
  resolveFlagModel,
  stableCanonicalJson,
  type CanonicalAssetHash,
  type FlagModelVersion,
  type FlagSceneCompilerVersion,
} from "@/lib/flag-model";
import { FLAG_MODEL_V4_MANIFEST } from "@/lib/flag-model-manifest";
import { GRADE_CONFIG_VERSION } from "@/lib/grades";
import type { FlagTemplateId } from "@/lib/flag-templates";

export const DAILY_BOUNTY_RULES_VERSION = "daily-bounty-v1" as const;
export const DAILY_BOUNTY_FLAG_CATALOG_VERSION = "flag-catalog-target-v1" as const;
export const DAILY_BOUNTY_FLAG_MODEL_VERSION = "flag-model-v4" as const;
export const DAILY_BOUNTY_SCORE_ALGORITHM_VERSION = "spatial-colour-v4" as const;
export const DAILY_BOUNTY_THRESHOLD = 65 as const;
export const DAILY_BOUNTY_TARGET_COUNT = 3 as const;
export const DAILY_BOUNTY_DAY_MS = 86_400_000;

export type DailyBountyRulesVersion = typeof DAILY_BOUNTY_RULES_VERSION;
export type DailyBountyContentHash = `sha256:${string}`;
export type DailyBountyPhase = "upcoming" | "active" | "expired";
export type DailyBountyTargetPosition = 0 | 1 | 2;

export interface DailyBountyTarget {
  readonly targetKey: string;
  readonly position: DailyBountyTargetPosition;
  readonly flagCode: string;
  readonly country: string;
  readonly flagCatalogVersion: typeof DAILY_BOUNTY_FLAG_CATALOG_VERSION;
  readonly modelDetail: "complete";
  readonly flagModelVersion: FlagModelVersion;
  readonly canonicalAssetHash: CanonicalAssetHash;
  readonly sceneCompilerVersion: FlagSceneCompilerVersion;
  readonly templateSetVersion: string;
  readonly templateId: FlagTemplateId;
  readonly algorithmVersion: typeof DAILY_BOUNTY_SCORE_ALGORITHM_VERSION;
  readonly gradeConfigVersion: typeof GRADE_CONFIG_VERSION;
  readonly threshold: typeof DAILY_BOUNTY_THRESHOLD;
}

export interface DailyBountyBoard {
  readonly dateKey: string;
  readonly rulesVersion: DailyBountyRulesVersion;
  readonly contentHash: DailyBountyContentHash;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly threshold: typeof DAILY_BOUNTY_THRESHOLD;
  readonly targets: readonly [DailyBountyTarget, DailyBountyTarget, DailyBountyTarget];
}

export type DailyBountyBoardContent = Omit<DailyBountyBoard, "contentHash">;

export class DailyBountyBoardError extends TypeError {
  constructor(message: string) {
    super(message);
    this.name = "DailyBountyBoardError";
  }
}

/**
 * The v1 pool is intentionally explicit rather than derived from the mutable
 * catalog. Adding or removing a published flag requires a new Bounty content
 * version and cannot rewrite historical boards.
 */
export const DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1: readonly string[] = Object.freeze([
  "fr", "de", "it", "be", "ie", "nl", "at", "ua", "pl", "jp", "bd", "se",
  "fi", "dk", "cz", "ng", "no", "is", "ch", "jm", "gb", "bs", "ps", "sd",
  "mg", "bj", "ae", "kw", "cl", "tt", "tz", "cg", "pg", "pa", "br", "ro",
  "td", "ml", "gn", "ci", "hu", "ru", "bg", "ee", "lt", "lv", "lu", "sl",
  "ga", "am", "id", "mc", "mu", "th", "cr", "bw", "gm", "pw", "ca", "in",
  "ar", "es", "co", "gh", "sn", "cm", "il", "sg", "ph", "do", "ye", "bo",
  "pe", "bf", "jo", "ne", "la", "mm", "cn", "us", "tr", "pk", "ma", "dz",
  "za", "kr", "pt", "hr", "np",
]);

const BOARD_KEYS = Object.freeze([
  "contentHash",
  "dateKey",
  "endsAt",
  "rulesVersion",
  "startsAt",
  "targets",
  "threshold",
]);

const TARGET_KEYS = Object.freeze([
  "algorithmVersion",
  "canonicalAssetHash",
  "country",
  "flagCatalogVersion",
  "flagCode",
  "flagModelVersion",
  "gradeConfigVersion",
  "modelDetail",
  "position",
  "sceneCompilerVersion",
  "targetKey",
  "templateId",
  "templateSetVersion",
  "threshold",
]);

const SHA256_INITIAL = Object.freeze([
  0x6a09e667,
  0xbb67ae85,
  0x3c6ef372,
  0xa54ff53a,
  0x510e527f,
  0x9b05688c,
  0x1f83d9ab,
  0x5be0cd19,
]);

const SHA256_ROUND = Object.freeze([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5,
  0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc,
  0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
  0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
  0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5,
  0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requireExactKeys(
  value: Record<string, unknown>,
  expected: readonly string[],
  label: string,
) {
  const actual = Object.keys(value).sort();
  const sortedExpected = [...expected].sort();
  if (
    actual.length !== sortedExpected.length ||
    actual.some((key, index) => key !== sortedExpected[index])
  ) {
    throw new DailyBountyBoardError(`${label} has an unsupported field set.`);
  }
}

function rotateRight(value: number, amount: number) {
  return (value >>> amount) | (value << (32 - amount));
}

/** Browser-safe synchronous SHA-256 for the small canonical board projection. */
function sha256Hex(source: string) {
  const bytes = new TextEncoder().encode(source);
  const paddedLength = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  const bitLength = bytes.length * 8;
  view.setUint32(paddedLength - 8, Math.floor(bitLength / 0x1_0000_0000));
  view.setUint32(paddedLength - 4, bitLength >>> 0);

  const state = [...SHA256_INITIAL];
  const words = new Uint32Array(64);
  for (let offset = 0; offset < paddedLength; offset += 64) {
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(offset + index * 4);
    }
    for (let index = 16; index < 64; index += 1) {
      const previous15 = words[index - 15]!;
      const previous2 = words[index - 2]!;
      const sigma0 =
        rotateRight(previous15, 7) ^ rotateRight(previous15, 18) ^ (previous15 >>> 3);
      const sigma1 =
        rotateRight(previous2, 17) ^ rotateRight(previous2, 19) ^ (previous2 >>> 10);
      words[index] = (
        words[index - 16]! + sigma0 + words[index - 7]! + sigma1
      ) >>> 0;
    }

    let a = state[0]!;
    let b = state[1]!;
    let c = state[2]!;
    let d = state[3]!;
    let e = state[4]!;
    let f = state[5]!;
    let g = state[6]!;
    let h = state[7]!;

    for (let index = 0; index < 64; index += 1) {
      const sum1 = rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25);
      const choice = (e & f) ^ (~e & g);
      const temporary1 = (h + sum1 + choice + SHA256_ROUND[index]! + words[index]!) >>> 0;
      const sum0 = rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const temporary2 = (sum0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + temporary1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temporary1 + temporary2) >>> 0;
    }

    state[0] = (state[0]! + a) >>> 0;
    state[1] = (state[1]! + b) >>> 0;
    state[2] = (state[2]! + c) >>> 0;
    state[3] = (state[3]! + d) >>> 0;
    state[4] = (state[4]! + e) >>> 0;
    state[5] = (state[5]! + f) >>> 0;
    state[6] = (state[6]! + g) >>> 0;
    state[7] = (state[7]! + h) >>> 0;
  }

  return state.map((word) => word.toString(16).padStart(8, "0")).join("");
}

function validDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const startsAtMs = Date.parse(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(startsAtMs) &&
    new Date(startsAtMs).toISOString().slice(0, 10) === value
  );
}

function intervalForDateKey(dateKey: string) {
  if (!validDateKey(dateKey)) {
    throw new DailyBountyBoardError("A canonical UTC Bounty date key is required.");
  }
  const startsAtMs = Date.parse(`${dateKey}T00:00:00.000Z`);
  return {
    startsAt: new Date(startsAtMs).toISOString(),
    endsAt: new Date(startsAtMs + DAILY_BOUNTY_DAY_MS).toISOString(),
  };
}

function seedForDateKey(dateKey: string) {
  let seed = 0x811c9dc5;
  const source = `${DAILY_BOUNTY_RULES_VERSION}:${dateKey}`;
  for (let index = 0; index < source.length; index += 1) {
    seed ^= source.charCodeAt(index);
    seed = Math.imul(seed, 0x01000193) >>> 0;
  }
  return seed;
}

function nextDeterministicValue(state: { value: number }) {
  state.value = (state.value + 0x6d2b79f5) >>> 0;
  let value = state.value;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return (value ^ (value >>> 14)) >>> 0;
}

function selectedCodesForDate(dateKey: string) {
  const candidates = [...DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1];
  const state = { value: seedForDateKey(dateKey) };
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const swapIndex = nextDeterministicValue(state) % (index + 1);
    [candidates[index], candidates[swapIndex]] = [candidates[swapIndex]!, candidates[index]!];
  }
  return candidates.slice(0, DAILY_BOUNTY_TARGET_COUNT);
}

function targetFor(code: string, position: DailyBountyTargetPosition): DailyBountyTarget {
  const flag = findFlag(code);
  if (
    !flag ||
    flagModelDetail(flag) !== "complete" ||
    !flagCodeMayEnterPublicSurface(code, "catalog") ||
    !flagCodeMayEnterPublicSurface(code, "daily")
  ) {
    throw new DailyBountyBoardError(`Bounty target ${code} is not publication-ready.`);
  }

  const publishedHash = FLAG_MODEL_V4_MANIFEST[code as keyof typeof FLAG_MODEL_V4_MANIFEST];
  if (!publishedHash) {
    throw new DailyBountyBoardError(`Bounty target ${code} is absent from the frozen v4 model.`);
  }
  let provenance: NonNullable<ReturnType<typeof resolveFlagModel>>["provenance"];
  try {
    const resolved = resolveFlagModel(code, DAILY_BOUNTY_FLAG_MODEL_VERSION, publishedHash);
    if (!resolved) throw new TypeError("Missing frozen Bounty model.");
    provenance = resolved.provenance;
  } catch {
    throw new DailyBountyBoardError(`Bounty target ${code} has no frozen full model.`);
  }

  return Object.freeze({
    targetKey: `target-${position + 1}-${code}`,
    position,
    flagCode: code,
    country: flag.country,
    flagCatalogVersion: DAILY_BOUNTY_FLAG_CATALOG_VERSION,
    modelDetail: "complete",
    flagModelVersion: provenance.flagModelVersion,
    canonicalAssetHash: provenance.canonicalAssetHash,
    sceneCompilerVersion: provenance.sceneCompilerVersion,
    templateSetVersion: provenance.templateSetVersion,
    templateId: provenance.templateId,
    algorithmVersion: DAILY_BOUNTY_SCORE_ALGORITHM_VERSION,
    gradeConfigVersion: GRADE_CONFIG_VERSION,
    threshold: DAILY_BOUNTY_THRESHOLD,
  });
}

function buildBoardContent(dateKey: string): DailyBountyBoardContent {
  const interval = intervalForDateKey(dateKey);
  const codes = selectedCodesForDate(dateKey);
  if (codes.length !== DAILY_BOUNTY_TARGET_COUNT || new Set(codes).size !== codes.length) {
    throw new DailyBountyBoardError("The Bounty publisher could not select three targets.");
  }
  const targets = Object.freeze([
    targetFor(codes[0]!, 0),
    targetFor(codes[1]!, 1),
    targetFor(codes[2]!, 2),
  ]) as DailyBountyBoard["targets"];
  return Object.freeze({
    dateKey,
    rulesVersion: DAILY_BOUNTY_RULES_VERSION,
    startsAt: interval.startsAt,
    endsAt: interval.endsAt,
    threshold: DAILY_BOUNTY_THRESHOLD,
    targets,
  });
}

/** The exact canonical bytes covered by a board content hash. */
export function dailyBountyBoardCanonicalSource(content: DailyBountyBoardContent) {
  return stableCanonicalJson(content);
}

export function dailyBountyBoardContentHash(content: DailyBountyBoardContent) {
  return `sha256:${sha256Hex(dailyBountyBoardCanonicalSource(content))}` as DailyBountyContentHash;
}

function buildBoard(dateKey: string): DailyBountyBoard {
  const content = buildBoardContent(dateKey);
  return Object.freeze({
    ...content,
    contentHash: dailyBountyBoardContentHash(content),
  });
}

function validateEligiblePool() {
  if (
    DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1.length < DAILY_BOUNTY_TARGET_COUNT ||
    new Set(DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1).size !==
      DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1.length
  ) {
    throw new DailyBountyBoardError("The v1 Bounty target pool is invalid.");
  }
  for (const code of DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1) {
    targetFor(code, 0);
  }
  return DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1;
}

/**
 * Validates both structure and exact deterministic publication content. A
 * structurally valid but different target set therefore fails closed.
 */
export function validateDailyBountyBoard(board: unknown): DailyBountyBoard {
  if (!isRecord(board)) {
    throw new DailyBountyBoardError("A Bounty board object is required.");
  }
  requireExactKeys(board, BOARD_KEYS, "The Bounty board");
  if (typeof board.dateKey !== "string" || !validDateKey(board.dateKey)) {
    throw new DailyBountyBoardError("The Bounty board has an invalid UTC date key.");
  }
  if (board.rulesVersion !== DAILY_BOUNTY_RULES_VERSION) {
    throw new DailyBountyBoardError("The Bounty board has an unsupported rules version.");
  }
  if (board.threshold !== DAILY_BOUNTY_THRESHOLD) {
    throw new DailyBountyBoardError("The Bounty board has an unsupported score threshold.");
  }
  if (
    typeof board.startsAt !== "string" ||
    typeof board.endsAt !== "string" ||
    typeof board.contentHash !== "string" ||
    !/^sha256:[0-9a-f]{64}$/.test(board.contentHash)
  ) {
    throw new DailyBountyBoardError("The Bounty board has invalid frozen metadata.");
  }
  if (!Array.isArray(board.targets) || board.targets.length !== DAILY_BOUNTY_TARGET_COUNT) {
    throw new DailyBountyBoardError("The Bounty board must contain exactly three targets.");
  }

  for (const [position, target] of board.targets.entries()) {
    if (!isRecord(target)) {
      throw new DailyBountyBoardError(`Bounty target ${position} is invalid.`);
    }
    requireExactKeys(target, TARGET_KEYS, `Bounty target ${position}`);
  }

  const expected = buildBoard(board.dateKey);
  if (stableCanonicalJson(board) !== stableCanonicalJson(expected)) {
    throw new DailyBountyBoardError(
      `The Bounty board for ${board.dateKey} does not match its frozen publication.`,
    );
  }
  return board as unknown as DailyBountyBoard;
}

/** Deterministically publishes the one globally shared frozen board for a UTC date. */
export function publishDailyBountyBoard(dateKey: string) {
  return validateDailyBountyBoard(buildBoard(dateKey));
}

export function dailyBountyDateKeyAt(now: Date = new Date()) {
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new DailyBountyBoardError("A valid server time is required for Daily Bounties.");
  }
  return now.toISOString().slice(0, 10);
}

export function publishDailyBountyBoardAt(now: Date = new Date()) {
  return publishDailyBountyBoard(dailyBountyDateKeyAt(now));
}

export function dailyBountyPhaseAt(board: DailyBountyBoard, now: Date): DailyBountyPhase {
  const validated = validateDailyBountyBoard(board);
  const nowMs = now.getTime();
  if (!Number.isFinite(nowMs)) {
    throw new DailyBountyBoardError("A valid server time is required for Daily Bounties.");
  }
  if (nowMs < Date.parse(validated.startsAt)) return "upcoming";
  if (nowMs < Date.parse(validated.endsAt)) return "active";
  return "expired";
}

// Fail closed during module initialization if the immutable v1 pool drifts
// from publication gates or frozen full-model provenance.
validateEligiblePool();
