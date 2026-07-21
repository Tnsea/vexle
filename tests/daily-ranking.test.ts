import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  buildDailyRanking,
  dailyRankingRefreshDelay,
  DisplayNameValidationError,
  nextDailyAt,
  normalizePublicDisplayName,
  publicDisplayNameKey,
  type DailyRankingSourceRow,
} from "@/lib/daily-ranking";

const now = new Date("2026-07-17T12:00:00.000Z");
const algorithmVersion = "spatial-colour-v2";

function row(
  sessionId: string,
  dateKey: string,
  score: number,
  options: {
    name?: string | null;
    visible?: boolean;
    time?: string;
    version?: string;
  } = {},
): DailyRankingSourceRow {
  return {
    sessionId,
    dateKey,
    score,
    algorithmVersion: options.version ?? algorithmVersion,
    createdAt: Date.parse(options.time ?? `${dateKey}T12:00:00.000Z`),
    displayName: options.name ?? null,
    rankingVisible: options.visible ?? false,
  };
}

test("public display names normalize safely and reject identity or URL abuse", () => {
  assert.equal(normalizePublicDisplayName("  Flag   Fan_7  "), "Flag Fan_7");
  assert.equal(normalizePublicDisplayName("北海 玩家"), "北海 玩家");
  assert.equal(publicDisplayNameKey("Véxler"), "véxler");
  assert.throws(
    () => normalizePublicDisplayName("ab"),
    (error) => error instanceof DisplayNameValidationError && error.code === "DISPLAY_NAME_LENGTH",
  );
  assert.throws(
    () => normalizePublicDisplayName("vexle official"),
    (error) => error instanceof DisplayNameValidationError && error.code === "DISPLAY_NAME_RESERVED",
  );
  assert.throws(
    () => normalizePublicDisplayName("VexleOfficial"),
    (error) => error instanceof DisplayNameValidationError && error.code === "DISPLAY_NAME_RESERVED",
  );
  assert.throws(
    () => normalizePublicDisplayName("flag.com"),
    (error) => error instanceof DisplayNameValidationError && error.code === "DISPLAY_NAME_RESERVED",
  );
  assert.throws(
    () => normalizePublicDisplayName("name@example"),
    (error) => error instanceof DisplayNameValidationError && error.code === "DISPLAY_NAME_CHARACTERS",
  );
});

test("unfinished viewers see public rows but no country or private result", () => {
  const ranking = buildDailyRanking({
    rows: [
      row("alice-session", "2026-07-17", 92, { name: "Alice", visible: true }),
      row("viewer-session", "2026-07-17", 100, { version: "pixel-distance-v1" }),
      row("old-session", "2026-07-16", 100, { name: "Old Player", visible: true }),
      row("late-session", "2026-07-17", 100, {
        name: "Late Player",
        visible: true,
        time: "2026-07-18T00:00:00.000Z",
      }),
      row("future-session", "2026-07-17", 100, {
        name: "Future Player",
        visible: true,
        time: "2026-07-17T18:00:00.000Z",
      }),
    ],
    streakDates: new Map(),
    viewerSessionId: "viewer-session",
    viewerProfile: { displayName: null, visible: false },
    algorithmVersion,
    country: "Ireland",
    now,
  });
  assert.equal(ranking.locked, false);
  assert.equal(ranking.participantCount, 1);
  assert.equal(ranking.publicEntryCount, 1);
  assert.equal(ranking.puzzle, null);
  assert.deepEqual(
    ranking.entries.map((entry) => [entry.rank, entry.displayName, entry.points]),
    [[1, "Alice", 92]],
  );
  assert.equal(ranking.viewer.score, null);
  assert.equal(ranking.viewer.grade, null);
  assert.equal(ranking.viewer.privatePosition, null);
  assert.doesNotMatch(
    JSON.stringify(ranking),
    /Old Player|Late Player|Future Player|Ireland|alice-session|viewer-session|old-session|late-session|future-session/,
  );
});

test("default-public players receive anonymous ranking names without exposing identifiers", () => {
  const ranking = buildDailyRanking({
    rows: [row("private-session-key", "2026-07-17", 88, { visible: true })],
    streakDates: new Map(),
    viewerSessionId: "different-viewer",
    viewerProfile: { displayName: null, visible: true },
    algorithmVersion,
    country: "Ireland",
    now,
  });

  assert.equal(ranking.publicEntryCount, 1);
  assert.equal(ranking.entries[0]?.displayName, "Player 001");
  assert.equal(ranking.entries[0]?.points, 88);
  assert.doesNotMatch(JSON.stringify(ranking), /private-session-key|different-viewer|Ireland/);
});

test("default-public migration preserves named opt-outs while publishing unnamed players", () => {
  const migration = readFileSync(
    new URL("../supabase/migrations/202607210003_daily_ranking_default_public.sql", import.meta.url),
    "utf8",
  );

  assert.match(migration, /alter column ranking_visible set default true/);
  assert.match(
    migration,
    /set ranking_visible = true\s+where public_display_name is null\s+and public_display_name_key is null/,
  );
  assert.doesNotMatch(migration, /set ranking_visible = true\s*;/);
  assert.match(migration, /new\.recall_ranking_visible := false/);
  assert.doesNotMatch(migration, /new\.ranking_visible := false/);
});

test("Today ranking uses score, completion time, and explicit opt-out boundaries", () => {
  const rows = [
    row("alice-session", "2026-07-17", 92, {
      name: "Alice",
      visible: true,
      time: "2026-07-17T09:00:00.000Z",
    }),
    row("bob-session", "2026-07-17", 92, {
      name: "Bob",
      visible: true,
      time: "2026-07-17T09:05:00.000Z",
    }),
    row("viewer-session", "2026-07-17", 80, { time: "2026-07-17T10:00:00.000Z" }),
    row("legacy-session", "2026-07-17", 100, {
      name: "Legacy",
      visible: true,
      version: "pixel-distance-v1",
    }),
    row("invalid-name-session", "2026-07-17", 70, {
      name: "Vexle Official",
      visible: true,
    }),
  ];
  const ranking = buildDailyRanking({
    rows,
    streakDates: new Map([
      ["alice-session", ["2026-07-15", "2026-07-16", "2026-07-17"]],
      ["bob-session", ["2026-07-17"]],
      ["viewer-session", ["2026-07-16", "2026-07-17"]],
    ]),
    viewerSessionId: "viewer-session",
    viewerProfile: { displayName: null, visible: false },
    algorithmVersion,
    country: "Ireland",
    now,
  });
  assert.equal(ranking.locked, false);
  assert.deepEqual(ranking.puzzle, { dateKey: "2026-07-17", country: "Ireland" });
  assert.equal(ranking.participantCount, 4);
  assert.equal(ranking.publicEntryCount, 3);
  assert.deepEqual(ranking.entries.map((entry) => [entry.rank, entry.displayName, entry.streak]), [
    [1, "Alice", 3],
    [2, "Bob", 1],
    [3, "Player 003", 0],
  ]);
  assert.equal(ranking.viewer.privatePosition, 3);
  assert.equal(ranking.viewer.publicRank, null);
  assert.equal(ranking.viewer.streak, 2);
  assert.doesNotMatch(JSON.stringify(ranking), /-session/);
});

test("public output caps at Top 100 while retaining the full cohort and private placement", () => {
  const rows = Array.from({ length: 101 }, (_, index) =>
    row(
      index === 100 ? "viewer-session" : `public-session-${String(index).padStart(3, "0")}`,
      "2026-07-17",
      100 - index,
      {
        name: index === 100 ? "Viewer" : `Player ${String(index).padStart(3, "0")}`,
        visible: true,
        time: `2026-07-17T${String(Math.floor(index / 60)).padStart(2, "0")}:${String(index % 60).padStart(2, "0")}:00.000Z`,
      },
    ),
  );
  const ranking = buildDailyRanking({
    rows,
    streakDates: new Map(),
    viewerSessionId: "viewer-session",
    viewerProfile: { displayName: "Viewer", visible: true },
    algorithmVersion,
    country: "Ireland",
    now,
  });
  assert.equal(ranking.entries.length, 100);
  assert.equal(ranking.participantCount, 101);
  assert.equal(ranking.publicEntryCount, 101);
  assert.equal(ranking.entries[0]?.displayName, "Player 000");
  assert.equal(ranking.entries.at(-1)?.displayName, "Player 099");
  assert.equal(ranking.viewer.privatePosition, 101);
  assert.equal(ranking.viewer.publicRank, null);
  assert.equal(ranking.viewer.completedDays, 1);
});

test("UTC reset metadata stays exact across month, leap-day, and year boundaries", () => {
  assert.equal(nextDailyAt("2026-01-31"), "2026-02-01T00:00:00.000Z");
  assert.equal(nextDailyAt("2028-02-29"), "2028-03-01T00:00:00.000Z");
  assert.equal(nextDailyAt("2026-12-31"), "2027-01-01T00:00:00.000Z");
  assert.equal(
    dailyRankingRefreshDelay("2026-07-17T23:59:30.000Z", "2026-07-18T00:00:00.000Z"),
    30_000,
  );
  assert.equal(dailyRankingRefreshDelay("invalid", "2026-07-18T00:00:00.000Z"), null);
});
