import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { RecallRankingBoard } from "@/components/RecallRankingBoard";

test("Recall Ranking renders separate-consent, period, and loading semantics before client data", () => {
  const html = renderToStaticMarkup(createElement(RecallRankingBoard));
  assert.match(html, /Compare what memory kept/);
  assert.match(html, /separate choice from the Draw ranking/);
  assert.match(html, /Open Draw ranking/);
  assert.equal((html.match(/role="tab"/g) ?? []).length, 2);
  assert.match(html, /Up to 450 points/);
  assert.match(html, /aria-label="Loading Recall ranking"/);
  assert.doesNotMatch(html, /session ID[^<]*[0-9a-f]{8}-/i);
});
