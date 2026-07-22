import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";

import {
  DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1,
  DAILY_BOUNTY_FLAG_CATALOG_VERSION,
  DAILY_BOUNTY_FLAG_MODEL_VERSION,
  DAILY_BOUNTY_RULES_VERSION,
  DAILY_BOUNTY_SCORE_ALGORITHM_VERSION,
  DAILY_BOUNTY_TARGET_COUNT,
  DAILY_BOUNTY_THRESHOLD,
  dailyBountyBoardCanonicalSource,
  dailyBountyBoardContentHash,
  dailyBountyDateKeyAt,
  dailyBountyPhaseAt,
  DailyBountyBoardError,
  publishDailyBountyBoard,
  publishDailyBountyBoardAt,
  validateDailyBountyBoard,
  type DailyBountyBoard,
  type DailyBountyTarget,
} from "@/lib/bounties";
import {
  flagCodeMayEnterPublicSurface,
} from "@/lib/flag-assets/publication-gates";
import { findFlag, flagModelDetail } from "@/lib/flag-catalog";
import { resolveFlagModel } from "@/lib/flag-model";
import { FLAG_MODEL_V4_MANIFEST } from "@/lib/flag-model-manifest";
import { GRADE_CONFIG_VERSION } from "@/lib/grades";
import { SCORE_ALGORITHM_VERSION } from "@/server/scoring";

const FIXTURE_DATE = "2026-07-18";

function boardContent(board: DailyBountyBoard) {
  const { contentHash: _contentHash, ...content } = board;
  return content;
}

function copyBoard(
  board: DailyBountyBoard,
  patch: Partial<DailyBountyBoard> = {},
  targetIndex?: number,
  targetPatch: Partial<DailyBountyTarget> = {},
) {
  const targets = board.targets.map((target, index) =>
    index === targetIndex ? { ...target, ...targetPatch } : { ...target },
  );
  return {
    ...board,
    ...patch,
    targets: patch.targets ?? targets,
  };
}

test("daily-bounty-v1 pool is explicit, immutable, published, and full-model", () => {
  assert.equal(DAILY_BOUNTY_RULES_VERSION, "daily-bounty-v1");
  assert.equal(DAILY_BOUNTY_FLAG_CATALOG_VERSION, "flag-catalog-target-v1");
  assert.equal(DAILY_BOUNTY_FLAG_MODEL_VERSION, "flag-model-v4");
  assert.equal(DAILY_BOUNTY_THRESHOLD, 65);
  assert.equal(DAILY_BOUNTY_TARGET_COUNT, 3);
  assert.equal(DAILY_BOUNTY_SCORE_ALGORITHM_VERSION, SCORE_ALGORITHM_VERSION);
  assert.equal(Object.isFrozen(DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1), true);
  assert.equal(DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1.length, 89);
  assert.equal(new Set(DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1).size, 89);
  assert.equal(DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1.includes("mx"), false);

  for (const code of DAILY_BOUNTY_ELIGIBLE_FLAG_CODES_V1) {
    const flag = findFlag(code);
    assert.ok(flag, `Missing Bounty flag ${code}`);
    assert.equal(flagModelDetail(flag), "complete");
    assert.equal(flagCodeMayEnterPublicSurface(code, "catalog"), true);
    assert.equal(flagCodeMayEnterPublicSurface(code, "daily"), true);
    const hash = FLAG_MODEL_V4_MANIFEST[code as keyof typeof FLAG_MODEL_V4_MANIFEST];
    assert.ok(hash, `Missing frozen v4 Bounty model ${code}`);
    assert.ok(resolveFlagModel(code, DAILY_BOUNTY_FLAG_MODEL_VERSION, hash));
  }
});

test("publisher returns one deeply frozen deterministic global board", () => {
  const first = publishDailyBountyBoard(FIXTURE_DATE);
  const second = publishDailyBountyBoard(FIXTURE_DATE);

  assert.deepEqual(first, second);
  assert.notEqual(first, second);
  assert.equal(validateDailyBountyBoard(first), first);
  assert.equal(Object.isFrozen(first), true);
  assert.equal(Object.isFrozen(first.targets), true);
  assert.ok(first.targets.every((target) => Object.isFrozen(target)));
  assert.equal(first.rulesVersion, DAILY_BOUNTY_RULES_VERSION);
  assert.equal(first.threshold, 65);
  assert.equal(first.targets.length, 3);
  assert.equal(new Set(first.targets.map((target) => target.flagCode)).size, 3);
  assert.deepEqual(first.targets.map((target) => target.position), [0, 1, 2]);

  for (const target of first.targets) {
    const hash = FLAG_MODEL_V4_MANIFEST[target.flagCode as keyof typeof FLAG_MODEL_V4_MANIFEST];
    assert.ok(hash);
    const provenance = resolveFlagModel(target.flagCode, DAILY_BOUNTY_FLAG_MODEL_VERSION, hash)?.provenance;
    assert.ok(provenance);
    assert.equal(target.targetKey, `target-${target.position + 1}-${target.flagCode}`);
    assert.equal(target.flagCatalogVersion, DAILY_BOUNTY_FLAG_CATALOG_VERSION);
    assert.equal(target.modelDetail, "complete");
    assert.equal(target.flagModelVersion, provenance.flagModelVersion);
    assert.equal(target.canonicalAssetHash, provenance.canonicalAssetHash);
    assert.equal(target.sceneCompilerVersion, provenance.sceneCompilerVersion);
    assert.equal(target.templateSetVersion, provenance.templateSetVersion);
    assert.equal(target.templateId, provenance.templateId);
    assert.equal(target.algorithmVersion, SCORE_ALGORITHM_VERSION);
    assert.equal(target.gradeConfigVersion, GRADE_CONFIG_VERSION);
    assert.equal(target.threshold, 65);
  }
});

test("known date fixture locks target order and content hash", () => {
  const board = publishDailyBountyBoard(FIXTURE_DATE);
  assert.deepEqual(board.targets.map((target) => target.flagCode), ["at", "bd", "ca"]);
  assert.equal(
    board.contentHash,
    "sha256:0cc1165a5772f4594628b23dfcaa9deed5840cb7b0f5145a64d38147dc54b3ea",
  );
});

test("content hash covers the complete canonical frozen projection with real SHA-256", () => {
  const board = publishDailyBountyBoard(FIXTURE_DATE);
  const content = boardContent(board);
  const canonical = dailyBountyBoardCanonicalSource(content);
  const expected = `sha256:${createHash("sha256").update(canonical).digest("hex")}`;
  assert.equal(dailyBountyBoardContentHash(content), expected);
  assert.equal(board.contentHash, expected);
});

test("UTC date and interval are exact across leap-day and year boundaries", () => {
  const cases = [
    ["2024-02-29", "2024-02-29T00:00:00.000Z", "2024-03-01T00:00:00.000Z"],
    ["2026-12-31", "2026-12-31T00:00:00.000Z", "2027-01-01T00:00:00.000Z"],
  ] as const;
  for (const [dateKey, startsAt, endsAt] of cases) {
    const board = publishDailyBountyBoard(dateKey);
    assert.equal(board.startsAt, startsAt);
    assert.equal(board.endsAt, endsAt);
  }

  assert.equal(
    dailyBountyDateKeyAt(new Date("2026-07-18T23:59:59.999-07:00")),
    "2026-07-19",
  );
  assert.deepEqual(
    publishDailyBountyBoardAt(new Date("2026-07-18T21:00:00.000-07:00")),
    publishDailyBountyBoard("2026-07-19"),
  );
});

test("phase uses the exact half-open UTC board interval", () => {
  const board = publishDailyBountyBoard(FIXTURE_DATE);
  const startsAt = Date.parse(board.startsAt);
  const endsAt = Date.parse(board.endsAt);
  assert.equal(dailyBountyPhaseAt(board, new Date(startsAt - 1)), "upcoming");
  assert.equal(dailyBountyPhaseAt(board, new Date(startsAt)), "active");
  assert.equal(dailyBountyPhaseAt(board, new Date(endsAt - 1)), "active");
  assert.equal(dailyBountyPhaseAt(board, new Date(endsAt)), "expired");
});

test("validator rejects structural, interval, provenance, and hash drift", () => {
  const board = publishDailyBountyBoard(FIXTURE_DATE);
  const alternative = publishDailyBountyBoard("2026-07-19");
  const wrongScheduleContent = {
    ...boardContent(board),
    targets: alternative.targets.map((target, position) => ({
      ...target,
      targetKey: `target-${position + 1}-${target.flagCode}`,
      position,
    })),
  } as unknown as ReturnType<typeof boardContent>;
  const wrongScheduleWithValidHash = {
    ...wrongScheduleContent,
    contentHash: dailyBountyBoardContentHash(wrongScheduleContent),
  };
  const invalid: unknown[] = [
    null,
    { ...board, extra: true },
    copyBoard(board, { dateKey: "2026-02-30" }),
    copyBoard(board, { rulesVersion: "daily-bounty-v2" as never }),
    copyBoard(board, { threshold: 64 as never }),
    copyBoard(board, { startsAt: "2026-07-18T00:00:00Z" }),
    copyBoard(board, { endsAt: board.startsAt }),
    copyBoard(board, { contentHash: `sha256:${"0".repeat(64)}` }),
    copyBoard(board, { targets: board.targets.slice(0, 2) as never }),
    copyBoard(board, { targets: [...board.targets, board.targets[0]] as never }),
    copyBoard(board, {}, 0, { position: 1 }),
    copyBoard(board, {}, 0, { targetKey: "target-1-changed" }),
    copyBoard(board, {}, 1, { flagCode: board.targets[0]!.flagCode }),
    copyBoard(board, {}, 0, { country: "Changed" }),
    copyBoard(board, {}, 0, { modelDetail: "structural" as never }),
    copyBoard(board, {}, 0, { flagModelVersion: "flag-model-v999" }),
    copyBoard(board, {}, 0, { canonicalAssetHash: `sha256:${"0".repeat(64)}` }),
    copyBoard(board, {}, 0, { algorithmVersion: "spatial-colour-v999" as never }),
    copyBoard(board, {}, 0, { gradeConfigVersion: "grade-table-v999" as never }),
    copyBoard(board, {}, 0, { threshold: 64 as never }),
    wrongScheduleWithValidHash,
  ];

  for (const candidate of invalid) {
    assert.throws(
      () => validateDailyBountyBoard(candidate),
      (error) => error instanceof DailyBountyBoardError,
    );
  }
});

test("publisher and phase fail closed for invalid date/server time", () => {
  for (const dateKey of ["", "2026-7-18", "2026-02-30", "not-a-date"]) {
    assert.throws(
      () => publishDailyBountyBoard(dateKey),
      (error) => error instanceof DailyBountyBoardError,
    );
  }
  const invalidTime = new Date(Number.NaN);
  assert.throws(
    () => dailyBountyDateKeyAt(invalidTime),
    (error) => error instanceof DailyBountyBoardError,
  );
  assert.throws(
    () => publishDailyBountyBoardAt(invalidTime),
    (error) => error instanceof DailyBountyBoardError,
  );
  assert.throws(
    () => dailyBountyPhaseAt(publishDailyBountyBoard(FIXTURE_DATE), invalidTime),
    (error) => error instanceof DailyBountyBoardError,
  );
});
