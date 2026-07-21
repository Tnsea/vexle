import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { FlagRegionPainter } from "@/components/FlagRegionPainter";
import { RecallMode } from "@/components/RecallMode";
import { practiceRecallRounds } from "@/lib/recall-mode";

test("Recall intro states server-timed Daily and Practice rules without leaking a country", () => {
  const html = renderToStaticMarkup(
    createElement(RecallMode, {
      onSwitchToDraw: () => undefined,
      onSwitchToBuild: () => undefined,
    }),
  );
  assert.match(html, /Three flags\. One blink each\./);
  assert.match(html, /2\.6 sec/);
  assert.match(html, /2\.1 sec/);
  assert.match(html, /1\.7 sec/);
  assert.match(html, /×1\.5/);
  assert.match(html, /Start Practice Recall/);
  assert.match(html, /Start Daily Recall/);
  assert.match(html, /Scores, Recall Streak, and growth steps come from the server/);
  assert.match(html, /recall-v1/);
  for (const round of practiceRecallRounds("nl")) {
    assert.doesNotMatch(html, new RegExp(round.flag.country));
  }
});

test("Shared region painter exposes numbered regions, active state, and all eight colours", () => {
  const html = renderToStaticMarkup(
    createElement(FlagRegionPainter, {
      templateId: "vertical-3",
      colorsByRegion: { "region-1": "#13338b" },
      activeRegionId: "region-2",
      onRegionSelect: () => undefined,
      onColorSelect: () => undefined,
      previewLabel: "Test structured flag",
    }),
  );
  assert.match(html, /Region 1: Left, filled/);
  assert.match(html, /Region 2: Centre, empty/);
  assert.match(html, /Region 2 · Centre/);
  assert.match(html, /Select a region, then choose a colour/);
  assert.equal((html.match(/for active region/g) ?? []).length, 8);
  assert.equal((html.match(/build-region-marker/g) ?? []).length, 3);
});
