import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { RecallDeepAnalysisPanel } from "@/components/RecallDeepAnalysisPanel";

const componentSource = readFileSync(
  new URL("../src/components/RecallDeepAnalysisPanel.tsx", import.meta.url),
  "utf8",
);
const stylesSource = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);

test("Recall deep analysis keeps its private loading contract before client data arrives", () => {
  const html = renderToStaticMarkup(
    createElement(RecallDeepAnalysisPanel, { mode: "all" }),
  );

  assert.match(html, /Private deep analysis/);
  assert.match(html, /See what held, what faded, and where to practise next/);
  assert.match(html, /Visible only to this browser or your linked recovery profile/);
  assert.match(html, /Private · no rewards/);
  assert.match(html, /role="status">Loading private Recall detail…/);
  assert.match(html, /aria-busy="true"/);
});

test("Recall deep analysis source locks dimensions, responsive history, and privacy wording", () => {
  const tabs = [...componentSource.matchAll(/^\s+(rounds|flags|packs|history): "([^"]+)",$/gm)]
    .map((match) => [match[1], match[2]]);
  assert.deepEqual(tabs, [
    ["rounds", "By round"],
    ["flags", "By flag"],
    ["packs", "By Pack"],
    ["history", "Run history"],
  ]);

  assert.match(componentSource, /Private · no rewards/);
  assert.match(
    componentSource,
    /Countries and exact response times stay out of public rankings and share cards\./,
  );
  assert.match(componentSource, /Load more runs/);
  assert.match(componentSource, /<details className="collapse collapse-arrow recall-analysis-run"/);
  assert.match(componentSource, /<summary className="collapse-title">/);
  assert.match(componentSource, /<table className="table/);
  assert.match(componentSource, /className="list recall-analysis-mobile-list"/);
  assert.match(componentSource, /onKeyDown=\{\(event\) => \{/);
  assert.match(componentSource, /event\.key === "Enter" \|\| event\.key === " "/);
  assert.match(componentSource, /tabIndex=\{activeView === view \? 0 : -1\}/);
  assert.match(componentSource, /const panelId = "recall-analysis-panel"/);
  assert.match(componentSource, /aria-controls=\{panelId\}/);
  assert.match(componentSource, /"ArrowLeft", "ArrowRight", "Home", "End"/);
  assert.match(componentSource, /formatCompletedAt\(flag\.lastSeenAt\)/);
  assert.match(componentSource, /pack\.packKey} · \{pack\.contentVersion \?\? "legacy version"/);
  assert.match(componentSource, /focusAfterLoadRef/);
  assert.match(componentSource, /paginationStatusRef\.current\?\.focus\(\)/);
  assert.match(componentSource, /All \{data\.pagination\.total} runs loaded\./);
  assert.match(componentSource, /aria-disabled=\{isLoading\}/);
  assert.match(componentSource, /aria-disabled=\{isLoadingMore \|\| !data\.pagination\.nextCursor\}/);
  assert.doesNotMatch(componentSource, /(?:^|\s)disabled=\{isLoading(?:More)?/m);
  assert.match(stylesSource, /\.recall-analysis-summary\.stats \{[\s\S]*?grid-auto-flow: row;/);
  assert.match(stylesSource, /\.recall-analysis-mobile-list \.list-row \{[\s\S]*?--list-grid-cols: minmax\(0, 1fr\) auto;[\s\S]*?grid-auto-flow: row;/);
  assert.match(stylesSource, /\.recall-analysis-mobile-list \.list-row > \* \{\s*grid-row-start: auto;/);

  assert.doesNotMatch(
    componentSource,
    /price|payment|subscription|checkout|purchase|premium|paywall|advertis|sponsor/i,
  );
  assert.doesNotMatch(
    componentSource,
    /(?:share|sharing)[^.\n]{0,80}(?:reward|growth|unlock|entitlement|access rights?)/i,
  );
});

test("Recall deep analysis fetches one fixed private collection path without run IDs", () => {
  assert.match(
    componentSource,
    /fetch\(`\/api\/v1\/stats\/recall\/analysis\?\$\{query\.toString\(\)\}`/,
  );
  assert.match(componentSource, /query\.set\("cursor", cursor\)/);
  assert.doesNotMatch(componentSource, /\/api\/v1\/stats\/recall\/analysis\/\$\{/);
  assert.doesNotMatch(componentSource, /[?&]runI[dD]=|query\.set\("runI[dD]"|\.runI[dD]\b/);
});
