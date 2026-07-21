import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { BuildStatsPanel } from "@/components/BuildStatsPanel";
import { buildBuildStatsDashboard } from "@/lib/build-stats-dashboard";

test("Build Stats renders a dedicated solve/attempt experience, history, and aggregate sharing", () => {
  const dashboard = buildBuildStatsDashboard(
    [
      {
        dateKey: "2026-07-18",
        mode: "daily",
        status: "won",
        attemptsUsed: 2,
        bestScore: 100,
        finalScore: 100,
        completedAt: Date.parse("2026-07-18T10:00:00.000Z"),
      },
      {
        dateKey: null,
        mode: "practice",
        status: "failed",
        attemptsUsed: 6,
        bestScore: 81,
        finalScore: 70,
        completedAt: Date.parse("2026-07-17T10:00:00.000Z"),
      },
    ],
    "all",
    new Date("2026-07-18T12:00:00.000Z"),
  );
  const html = renderToStaticMarkup(
    createElement(BuildStatsPanel, {
      dashboard,
      isLoading: false,
      error: "Latest scope failed.",
      onModeChange: () => undefined,
      onBuildModeChange: () => undefined,
      onRetry: () => undefined,
    }),
  );

  assert.match(html, /Six tries, one clearer way to build/);
  assert.match(html, /50%/);
  assert.match(html, /Average tries/);
  assert.match(html, /Attempt distribution/);
  assert.match(html, /Private history/);
  assert.match(html, /Share Build stats/);
  assert.match(html, /Download 1080 × 1350 PNG/);
  assert.match(html, /Private · no rewards/);
  assert.match(html, /Latest scope failed\. Showing the last loaded view/);
  assert.match(html, /Try again/);
  assert.match(html, /href="\/\?mode=build"/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 8);
  assert.match(html, /Archive Build/);
  assert.equal((html.match(/class="stats-chart-day"/g) ?? []).length, 30);
  assert.doesNotMatch(html, /All-time grade|Recall Rank|Sticker line|450|Growth Pack/);
});

test("Build Stats keeps its mobile navigation and table projections inside the page width", () => {
  const css = readFileSync(`${process.cwd()}/src/app/globals.css`, "utf8");
  const panel = readFileSync(`${process.cwd()}/src/components/BuildStatsPanel.tsx`, "utf8");
  const history = readFileSync(`${process.cwd()}/src/components/BuildStatsHistory.tsx`, "utf8");

  assert.match(css, /\.stats-family-tabs\.tabs\s*\{[\s\S]*?grid-template-columns:\s*repeat\(3,/);
  assert.match(css, /\.stats-scope-tabs\.tabs\s*\{[\s\S]*?overflow-x:\s*auto/);
  assert.match(css, /\.stats-scope-tabs\.tabs\s*\{[\s\S]*?flex-wrap:\s*nowrap/);
  assert.match(css, /\.stats-scope-tabs\.tabs\s*\{[\s\S]*?min-height:\s*48px/);
  assert.match(css, /@media \(min-width:\s*721px\) and \(max-width:\s*900px\)[\s\S]*?\.build-overview-stats\.stats\s*\{[\s\S]*?repeat\(3,/);
  assert.match(css, /\.build-recent-list,\s*\.build-history-list\s*\{\s*display:\s*none/);
  assert.match(
    css,
    /@media[^{}]*\{[\s\S]*?\.build-history-table,\s*\.build-recent-table\s*\{\s*display:\s*none[\s\S]*?\.build-history-list,\s*\.build-recent-list\s*\{\s*display:\s*block/,
  );
  assert.match(panel, /overflow-x-auto stats-chart-scroll/);
  assert.match(panel, /build-recent-table/);
  assert.match(panel, /build-recent-list/);
  assert.match(history, /build-history-table/);
  assert.match(history, /build-history-list/);
  assert.match(history, /setFailedCursor\(cursor \?\? null\)/);
  assert.match(history, /load\(failedCursor \?\? undefined\)/);
  assert.match(history, /All history loaded/);
});
