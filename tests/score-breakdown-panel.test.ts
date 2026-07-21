import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ScoreBreakdownPanel } from "@/components/ScoreBreakdownPanel";
import type { ScoreBreakdown } from "@/lib/score-breakdown";

const breakdown: ScoreBreakdown = {
  version: "score-breakdown-v2",
  components: [
    { key: "placement", score: 71, weight: 35 },
    { key: "palette", score: 88, weight: 20 },
    { key: "proportion", score: 67, weight: 15 },
    { key: "edges", score: 54, weight: 15 },
    { key: "motif", score: 42, weight: 15 },
  ],
};

test("score breakdown keeps the weighted explanation accessible through progressive disclosure", () => {
  const html = renderToStaticMarkup(
    createElement(ScoreBreakdownPanel, {
      breakdown,
      algorithmVersion: "spatial-colour-v2",
    }),
  );
  assert.match(html, /<details/);
  assert.doesNotMatch(html, /<details[^>]*open=""/);
  assert.match(html, /Why this score\?/);
  assert.match(html, /Next focus: key symbol · 42%/);
  assert.equal((html.match(/<progress/g) ?? []).length, 5);
  assert.match(html, /aria-label="Placement: 71 out of 100, weighted 35 percent"/);
  assert.match(html, /spatial-colour-v2 · score-breakdown-v2/);
});

test("v3 breakdowns distinguish required structure from a key emblem", () => {
  const modern: ScoreBreakdown = {
    version: "score-breakdown-v3",
    components: [
      { key: "placement", score: 91, weight: 31 },
      { key: "palette", score: 94, weight: 14 },
      { key: "proportion", score: 89, weight: 14 },
      { key: "edges", score: 82, weight: 10 },
      { key: "structure", score: 77, weight: 20 },
      { key: "emblem", score: 68, weight: 11 },
    ],
  };
  const html = renderToStaticMarkup(
    createElement(ScoreBreakdownPanel, {
      breakdown: modern,
      algorithmVersion: "spatial-colour-v4",
    }),
  );
  assert.match(html, /Core structure/);
  assert.match(html, /Key emblem/);
  assert.match(html, /decorative marks do not affect the score/);
  assert.match(html, /spatial-colour-v4 · score-breakdown-v3/);
});

test("legacy results preserve their version without inventing a breakdown", () => {
  const html = renderToStaticMarkup(
    createElement(ScoreBreakdownPanel, {
      breakdown: null,
      algorithmVersion: "pixel-distance-v1",
    }),
  );
  assert.match(html, /pixel-distance-v1/);
  assert.match(html, /original score is preserved unchanged/);
  assert.doesNotMatch(html, /<progress/);
});
