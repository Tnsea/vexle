import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { LongTermStatsTrends } from "@/components/LongTermStatsTrends";
import { buildLongTermStatsTrend } from "@/lib/long-term-stats-trends";

test("long-term trend panel uses accessible daisyUI data components without actions or sharing", () => {
  const trend = buildLongTermStatsTrend([
    { dateKey: "2025-07-04", primary: 40, secondary: 40 },
    { dateKey: "2026-07-04", primary: 80, secondary: 80 },
  ], "draw", "all", new Date("2026-07-19T12:00:00.000Z"));
  const html = renderToStaticMarkup(createElement(LongTermStatsTrends, { trend }));

  assert.match(html, /card card-border stats-long-term/);
  assert.match(html, /stats stats-horizontal stats-long-term-summary/);
  assert.match(html, /overflow-x-auto stats-long-term-table-wrap/);
  assert.match(html, /class="table table-sm"/);
  assert.match(html, /See whether the practice is carrying forward/);
  assert.match(html, /long-term-trends-v1/);
  assert.match(html, /Month-to-date, year over year/);
  assert.match(html, /Private read only/);
  assert.equal((html.match(/class="stats-long-term-month"/g) ?? []).length, 12);
  assert.equal((html.match(/<tbody>/g) ?? []).length, 1);
  assert.equal((html.match(/<tr>/g) ?? []).length, 13);
  assert.equal((html.match(/<h2/g) ?? []).length, 1);
  assert.doesNotMatch(html, /<button|<a |<form|Share stats|Download|Copy/);
});

test("empty trend panel announces absence without fabricating a value", () => {
  const trend = buildLongTermStatsTrend([], "recall", "packs", new Date("2026-07-19T12:00:00.000Z"));
  const html = renderToStaticMarkup(createElement(LongTermStatsTrends, { trend }));
  assert.match(html, /alert alert-info alert-soft stats-long-term-empty/);
  assert.match(html, /No verified runs exist in this view yet/);
  assert.match(html, /Months stay empty rather than implying a trend/);
  assert.match(html, /Needs activity in both 90-day windows/);
  assert.doesNotMatch(html, /NaN|Infinity|undefined/);
});

test("Archive long-term labels retain the selected Stats family", () => {
  for (const [family, label] of [
    ["draw", "Archive Draw"],
    ["recall", "Archive Recall"],
    ["build", "Archive Build"],
  ] as const) {
    const trend = buildLongTermStatsTrend([], family, "archive", new Date("2026-07-19T12:00:00.000Z"));
    const html = renderToStaticMarkup(createElement(LongTermStatsTrends, { trend }));
    assert.match(html, new RegExp(`${label} · long-term-trends-v1`));
  }
});

test("long-term UI is embedded in every Stats family and remains internally overflow-safe", async () => {
  const [draw, recall, build, css, projector] = await Promise.all([
    readFile(new URL("../src/components/StatsDashboard.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/RecallStatsPanel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/components/BuildStatsPanel.tsx", import.meta.url), "utf8"),
    readFile(new URL("../src/app/globals.css", import.meta.url), "utf8"),
    readFile(new URL("../src/lib/long-term-stats-trends.ts", import.meta.url), "utf8"),
  ]);
  for (const source of [draw, recall, build]) {
    assert.match(source, /<LongTermStatsTrends trend=\{dashboard\.longTerm\} \/>/);
  }
  assert.match(css, /\.stats-long-term-table-wrap \.table[\s\S]*min-width: 650px/);
  assert.match(css, /@media \(max-width: 720px\)[\s\S]*\.stats-long-term-summary\.stats[\s\S]*grid-auto-flow: row[\s\S]*grid-template-columns: minmax\(0, 1fr\)/);
  assert.doesNotMatch(projector, /@\/server|fetch\(|Growth|reward|share/i);
});
