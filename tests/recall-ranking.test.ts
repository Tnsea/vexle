import assert from "node:assert/strict";
import test from "node:test";

import {
  buildRecallRanking,
  isRecallRankingPeriod,
  recallRankingCandidateSessionIds,
  recallRankingWindow,
  type RecallRankingSourceRow,
  validRecallRankingRows,
} from "@/lib/recall-ranking";

const now = new Date("2026-07-17T12:00:00.000Z");

function row(
  sessionId: string,
  dateKey: string,
  points: number,
  options: {
    completedAt?: string;
    totalResponseMs?: number;
    displayName?: string | null;
    visible?: boolean;
    sticker?: { flagCode: string; country: string } | null;
  } = {},
): RecallRankingSourceRow {
  return {
    sessionId,
    dateKey,
    points,
    completedAt: Date.parse(options.completedAt ?? `${dateKey}T10:00:00.000Z`),
    totalResponseMs: options.totalResponseMs ?? 12_000,
    displayName: options.displayName ?? null,
    recallRankingVisible: options.visible ?? false,
    sticker: options.sticker ?? null,
  };
}

test("Recall ranking periods use exact UTC Today and seven-day windows", () => {
  assert.equal(isRecallRankingPeriod("today"), true);
  assert.equal(isRecallRankingPeriod("7-days"), true);
  assert.equal(isRecallRankingPeriod("week"), false);
  assert.deepEqual(recallRankingWindow("today", now), {
    startsOn: "2026-07-17",
    endsOn: "2026-07-17",
  });
  assert.deepEqual(recallRankingWindow("7-days", now), {
    startsOn: "2026-07-11",
    endsOn: "2026-07-17",
  });

  const valid = row("valid", "2026-07-17", 200);
  const filtered = validRecallRankingRows([
    valid,
    row("old", "2026-07-10", 450),
    row("late", "2026-07-17", 300, { completedAt: "2026-07-18T00:00:00.000Z" }),
    { ...row("points", "2026-07-17", 300), points: 451 },
    { ...row("response", "2026-07-17", 300), totalResponseMs: -1 },
    { ...row("date", "2026-07-17", 300), dateKey: "not-a-date" },
  ], "7-days", now);
  assert.deepEqual(filtered, [valid]);
});

test("locked Recall ranking exposes counts but no peer identity, score, sticker, or placement", () => {
  const ranking = buildRecallRanking({
    rows: [
      row("peer-session", "2026-07-17", 410, {
        displayName: "Memory Ace",
        visible: true,
        sticker: { flagCode: "fr", country: "France" },
      }),
      row("viewer-session", "2026-07-16", 180),
    ],
    streakDates: new Map(),
    viewerSessionId: "viewer-session",
    viewerProfile: { displayName: "Private Viewer", visible: false },
    period: "7-days",
    now,
  });

  assert.equal(ranking.locked, true);
  assert.equal(ranking.participantCount, 2);
  assert.equal(ranking.publicEntryCount, 0);
  assert.deepEqual(ranking.entries, []);
  assert.equal(ranking.viewer.completedToday, false);
  assert.equal(ranking.viewer.privatePosition, null);
  assert.equal(ranking.viewer.points, null);
  assert.equal(ranking.viewer.recallRank, null);
  assert.equal(ranking.viewer.streak, 0);
  assert.equal(ranking.viewer.completedDays, 0);
  assert.equal(ranking.viewer.publicRank, null);
  assert.doesNotMatch(
    JSON.stringify(ranking),
    /Memory Ace|peer-session|viewer-session|France|"flagCode":"fr"/,
  );
});

test("Today ranks by points, total response, completion time, and stable key with Recall-only opt-in", () => {
  const rows = [
    row("draw-only", "2026-07-17", 440, {
      displayName: "Draw Only",
      visible: false,
      totalResponseMs: 5_000,
    }),
    row("slow", "2026-07-17", 400, {
      displayName: "Slow",
      visible: true,
      totalResponseMs: 15_000,
      completedAt: "2026-07-17T08:00:00.000Z",
    }),
    row("fast-late", "2026-07-17", 400, {
      displayName: "Fast Late",
      visible: true,
      totalResponseMs: 10_000,
      completedAt: "2026-07-17T09:00:00.000Z",
    }),
    row("fast-early", "2026-07-17", 400, {
      displayName: "Fast Early",
      visible: true,
      totalResponseMs: 10_000,
      completedAt: "2026-07-17T08:30:00.000Z",
    }),
    row("stable-b", "2026-07-17", 350, {
      displayName: "Stable B",
      visible: true,
      totalResponseMs: 11_000,
      completedAt: "2026-07-17T08:45:00.000Z",
    }),
    row("stable-a", "2026-07-17", 350, {
      displayName: "Stable A",
      visible: true,
      totalResponseMs: 11_000,
      completedAt: "2026-07-17T08:45:00.000Z",
    }),
    row("viewer", "2026-07-17", 300, {
      displayName: "Viewer",
      visible: true,
    }),
  ];
  const ranking = buildRecallRanking({
    rows,
    streakDates: new Map([
      ["fast-early", ["2026-07-15", "2026-07-16", "2026-07-17"]],
      ["viewer", ["2026-07-16", "2026-07-17"]],
    ]),
    viewerSessionId: "viewer",
    viewerProfile: { displayName: "Viewer", visible: true },
    period: "today",
    now,
  });

  assert.equal(ranking.locked, false);
  assert.deepEqual(
    ranking.entries.map((entry) => [entry.rank, entry.displayName, entry.points, entry.streak]),
    [
      [1, "Fast Early", 400, 3],
      [2, "Fast Late", 400, 0],
      [3, "Slow", 400, 0],
      [4, "Stable A", 350, 0],
      [5, "Stable B", 350, 0],
      [6, "Viewer", 300, 2],
    ],
  );
  assert.equal(ranking.entries.some((entry) => entry.displayName === "Draw Only"), false);
  assert.equal(ranking.participantCount, 7);
  assert.equal(ranking.publicEntryCount, 6);
  assert.equal(ranking.viewer.privatePosition, 7);
  assert.equal(ranking.viewer.publicRank, 6);
  assert.equal(ranking.viewer.points, 300);
  assert.equal(ranking.viewer.recallRank, "Sharp Recall");
  assert.doesNotMatch(JSON.stringify(ranking), /-session|totalResponseMs|completedAt/);
});

test("Last 7 Days rewards total points, completed days, average, then earlier last completion", () => {
  const rows = [
    row("steady", "2026-07-16", 200, { displayName: "Steady", visible: true }),
    row("steady", "2026-07-17", 200, { displayName: "Steady", visible: true }),
    row("single", "2026-07-17", 400, { displayName: "Single", visible: true }),
    row("early", "2026-07-17", 300, {
      displayName: "Early",
      visible: true,
      completedAt: "2026-07-17T08:00:00.000Z",
    }),
    row("late", "2026-07-17", 300, {
      displayName: "Late",
      visible: true,
      completedAt: "2026-07-17T09:00:00.000Z",
    }),
    row("viewer", "2026-07-17", 100),
  ];
  const ranking = buildRecallRanking({
    rows,
    streakDates: new Map([
      ["steady", ["2026-07-14", "2026-07-15", "2026-07-16", "2026-07-17"]],
      ["viewer", ["2026-07-17"]],
    ]),
    viewerSessionId: "viewer",
    viewerProfile: { displayName: null, visible: false },
    period: "7-days",
    now,
  });

  assert.deepEqual(
    ranking.entries.map((entry) => ({
      name: entry.displayName,
      points: entry.points,
      average: entry.averagePoints,
      days: entry.completedDays,
      rank: entry.recallRank,
      streak: entry.streak,
    })),
    [
      { name: "Steady", points: 400, average: 200, days: 2, rank: "Fading Memory", streak: 4 },
      { name: "Single", points: 400, average: 400, days: 1, rank: "Flag Whisperer", streak: 0 },
      { name: "Early", points: 300, average: 300, days: 1, rank: "Sharp Recall", streak: 0 },
      { name: "Late", points: 300, average: 300, days: 1, rank: "Sharp Recall", streak: 0 },
    ],
  );
  assert.equal(ranking.viewer.privatePosition, 5);
  assert.equal(ranking.viewer.points, 100);
  assert.equal(ranking.viewer.completedDays, 1);
  assert.equal(ranking.viewer.recallRank, "Blink and Missed It");
});

test("public output and streak candidates cap at Top 50 while retaining private viewer placement", () => {
  const publicRows = Array.from({ length: 55 }, (_, index) =>
    row(`public-${String(index).padStart(2, "0")}`, "2026-07-17", 450 - index, {
      displayName: `Player ${String(index).padStart(2, "0")}`,
      visible: true,
    }),
  );
  const viewer = row("private-viewer", "2026-07-17", 0);
  const rows = [...publicRows, viewer];
  const candidateIds = recallRankingCandidateSessionIds(rows, "private-viewer", "today", now);
  const ranking = buildRecallRanking({
    rows,
    streakDates: new Map(),
    viewerSessionId: "private-viewer",
    viewerProfile: { displayName: null, visible: false },
    period: "today",
    now,
  });

  assert.equal(candidateIds.length, 51);
  assert.equal(candidateIds.includes("public-49"), true);
  assert.equal(candidateIds.includes("public-50"), false);
  assert.equal(candidateIds.at(-1), "private-viewer");
  assert.equal(ranking.entries.length, 50);
  assert.equal(ranking.publicEntryCount, 55);
  assert.equal(ranking.participantCount, 56);
  assert.equal(ranking.viewer.privatePosition, 56);
  assert.equal(ranking.viewer.publicRank, null);
});
