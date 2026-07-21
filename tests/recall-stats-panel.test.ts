import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { RecallStatsPanel } from "@/components/RecallStatsPanel";
import { buildRecallStatsDashboard } from "@/lib/recall-stats-dashboard";

test("Recall Stats renders a dedicated 0–450 experience and local aggregate sharing", () => {
  const dashboard = buildRecallStatsDashboard(
    [
      {
        dateKey: "2026-07-18",
        mode: "daily",
        rulesVersion: "recall-v1",
        totalPoints: 421,
        completedAt: Date.parse("2026-07-18T10:00:00.000Z"),
      },
      {
        dateKey: null,
        mode: "practice",
        rulesVersion: "recall-v1",
        totalPoints: 300,
        completedAt: Date.parse("2026-07-17T10:00:00.000Z"),
      },
    ],
    "all",
    new Date("2026-07-18T12:00:00.000Z"),
  );
  const html = renderToStaticMarkup(
    createElement(RecallStatsPanel, {
      dashboard,
      isLoading: false,
      error: "",
      onModeChange: () => undefined,
      onRecallModeChange: () => undefined,
    }),
  );

  assert.match(html, /Three flashes, one honest memory record/);
  assert.match(html, /421\/450/);
  assert.match(html, /Best Recall Rank/);
  assert.match(html, /Recall Rank distribution/);
  assert.match(html, /Share Recall stats/);
  assert.match(html, /Download 1080 × 1350 PNG/);
  assert.match(html, /excludes countries, rounds, colours, response times/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 8);
  assert.match(html, /Stats family/);
  assert.match(html, /Build/);
  assert.equal((html.match(/class="stats-chart-day"/g) ?? []).length, 30);
  assert.doesNotMatch(html, /450%|All-time grade|85% flags|Sticker line|Drawn/);
});
