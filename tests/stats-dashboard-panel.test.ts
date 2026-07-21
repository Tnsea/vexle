import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { StatsDashboard } from "@/components/StatsDashboard";
import { buildApiStats, buildStatsDashboard, type StatsSourceResult } from "@/lib/stats-dashboard";

const now = new Date("2026-07-17T08:00:00.000Z");
const results: StatsSourceResult[] = [
  {
    dateKey: "2026-07-17",
    score: 88,
    mode: "daily",
    flagCode: "ie",
    createdAt: Date.parse("2026-07-17T07:00:00.000Z"),
  },
  {
    dateKey: null,
    score: 92,
    mode: "practice",
    flagCode: "jp",
    createdAt: Date.parse("2026-07-16T07:00:00.000Z"),
  },
];

test("Stats uses a family-neutral first frame before the requested dashboard loads", () => {
  const html = renderToStaticMarkup(createElement(StatsDashboard));

  assert.match(html, /A clear record of what you remember/);
  assert.match(html, /Loading private Draw, Recall and Build progress/);
  assert.match(html, /Loading your anonymous results/);
  assert.equal((html.match(/<h1/g) ?? []).length, 1);
  assert.doesNotMatch(html, /All-time grade|Recall Rank|Solve rate|role="tab"/);
});

test("visitor Stats renders filters, summaries, 30-day data, week progress and sharing", () => {
  const html = renderToStaticMarkup(
    createElement(StatsDashboard, {
      initialData: {
        stats: buildApiStats(results, now),
        dashboard: buildStatsDashboard(results, "all", now),
      },
    }),
  );
  assert.match(html, /A clear record of what you remember/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 8);
  assert.match(html, /aria-label="Recall, 0 results"/);
  assert.match(html, /aria-label="Build, 0 results"/);
  assert.match(html, /aria-label="Archive, 0 results"/);
  assert.match(html, /All-time grade/);
  assert.match(html, />2<\/div><div class="stat-desc">Results in this mode/);
  assert.equal((html.match(/class="stats-chart-day"/g) ?? []).length, 30);
  assert.match(html, /Private weekly goal · All Draw/);
  assert.match(html, /aria-label="2 of 5 elapsed UTC days were active in All Draw"/);
  assert.match(html, /Active days each UTC week/);
  assert.match(html, /Long view \/ twelve UTC months/);
  assert.match(html, /See whether the practice is carrying forward/);
  assert.match(html, /long-term-trends-v1/);
  assert.equal((html.match(/class="stats-long-term-month"/g) ?? []).length, 12);
  assert.match(html, /Share stats/);
  assert.match(html, /Share the progress, not personal data/);
  assert.match(html, /Download 1080 × 1350 PNG/);
  assert.match(html, /Stats sharing options/);
  assert.doesNotMatch(html, /Stats card preview/);
  assert.match(html, /class="table table-sm"/);
});
