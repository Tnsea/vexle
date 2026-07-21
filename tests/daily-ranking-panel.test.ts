import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  DailyRankingBoard,
  ViewerRankingSummary,
} from "@/components/DailyRankingBoard";
import type { DailyRankingResponse } from "@/types/api";

test("Daily Ranking renders privacy, Top 100, refresh, and loading semantics before client data", async () => {
  const source = await readFile(
    new URL("../src/components/DailyRankingBoard.tsx", import.meta.url),
    "utf8",
  );
  const gameSource = await readFile(
    new URL("../src/components/FlagGame.tsx", import.meta.url),
    "utf8",
  );
  const html = renderToStaticMarkup(createElement(DailyRankingBoard));
  assert.match(html, /id="daily-ranking"/);
  assert.match(html, /<h2 id="daily-ranking-title">/);
  assert.doesNotMatch(html, /<h1/);
  assert.match(html, /ranking-sidebar/);
  assert.match(html, /Today&#x27;s Top 100/);
  assert.doesNotMatch(html, /privacy-first competition|Public names are always opt-in/i);
  assert.doesNotMatch(html, /Open Recall ranking|Server-scored results only|Practice never changes this board/i);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 0);
  assert.match(html, /aria-label="Refresh ranking"/);
  assert.doesNotMatch(html, /Last 7 Days/);
  assert.match(html, /aria-label="Loading Daily ranking"/);
  assert.doesNotMatch(html, /session ID[^<]*[0-9a-f]{8}-/i);
  assert.match(source, /resetDeadlineRef/);
  assert.match(source, /setData\(null\);\s*void loadRanking\(\)/);
  assert.doesNotMatch(source, /compact|ranking-hero|<section className="ranking-profile/);
  assert.doesNotMatch(source, /Daily ranking locked|Finish today&apos;s Daily to unlock/);
  assert.doesNotMatch(source, /\/api\/v1\/rankings\/daily\/profile/);
  assert.match(source, /addEventListener\("vexle:daily-ranking-refresh"/);
  assert.match(gameSource, /dispatchEvent\(new Event\("vexle:daily-ranking-refresh"\)\)/);
});

test("Daily Ranking shows the viewer's private rank even outside the public Top 100", () => {
  const data: DailyRankingResponse = {
    generatedAt: "2026-07-20T08:00:00.000Z",
    nextDailyAt: "2026-07-21T00:00:00.000Z",
    period: "today",
    window: { startsOn: "2026-07-20", endsOn: "2026-07-20" },
    locked: false,
    puzzle: { dateKey: "2026-07-20", country: "Poland" },
    participantCount: 150,
    publicEntryCount: 120,
    entries: [],
    viewer: {
      displayName: "Private player",
      visible: true,
      completedToday: true,
      privatePosition: 101,
      score: 44,
      grade: "D",
      streak: 1,
      completedDays: 1,
      publicRank: null,
    },
  };

  const html = renderToStaticMarkup(createElement(ViewerRankingSummary, { data }));
  assert.match(html, /Your rank/);
  assert.match(html, /#101/);
  assert.match(html, /44% · Grade D/);

  const incompleteHtml = renderToStaticMarkup(createElement(ViewerRankingSummary, {
    data: {
      ...data,
      viewer: {
        ...data.viewer,
        completedToday: false,
        privatePosition: null,
        score: null,
        grade: null,
      },
    },
  }));
  assert.equal(incompleteHtml, "");
});
