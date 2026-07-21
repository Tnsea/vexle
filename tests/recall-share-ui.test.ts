import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { RecallShareCenter } from "@/components/RecallShareCenter";
import {
  fallbackRecallShareText,
  RECALL_CARD_HEIGHT,
  RECALL_CARD_SITE_HOST,
  RECALL_CARD_WIDTH,
  recallCardFilename,
} from "@/lib/recall-share-card";

test("Recall Share Center exposes every required fallback action and states zero entitlement effects", () => {
  const html = renderToStaticMarkup(createElement(RecallShareCenter, {
    runId: "00000000-0000-4000-8000-000000000026",
    mode: "daily",
    packTitle: null,
    dateKey: "2026-07-18",
    totalPoints: 412,
    rank: "Memory Architect",
    streak: 7,
  }));

  assert.match(html, /Share Recall/);
  assert.match(html, /Copy Recall result/);
  assert.match(html, /Copy public link/);
  assert.match(html, /Download PNG/);
  assert.match(html, /Countries, flags and colours stay hidden/);
  assert.match(html, /never change access, rewards, probability or guarantee progress/);
  assert.match(html, /modal-backdrop/);
});

test("Recall card contract is 1080×1350 and Daily fallback copy is spoiler-safe", () => {
  assert.equal(RECALL_CARD_WIDTH, 1080);
  assert.equal(RECALL_CARD_HEIGHT, 1350);
  assert.equal(RECALL_CARD_SITE_HOST, "vexle.net");
  const text = fallbackRecallShareText({
    mode: "daily",
    packTitle: null,
    dateKey: "2026-07-18",
    totalPoints: 412,
    rank: "Memory Architect",
    streak: 7,
  });
  assert.match(text, /412\/450/);
  assert.match(text, /7-day Recall Streak/);
  assert.match(text, /No spoilers until the UTC reset/);
  assert.equal(recallCardFilename({ mode: "daily", packTitle: null, dateKey: "2026-07-18" }), "vexle-daily-2026-07-18-recall.png");
});

test("Recall PNG consumes the server-sanitized card and the public page stays noindex", async () => {
  const root = process.cwd();
  const centerSource = await readFile(join(root, "src/components/RecallShareCenter.tsx"), "utf8");
  const pageSource = await readFile(join(root, "src/app/share/recall/[token]/page.tsx"), "utf8");
  const sitemapSource = await readFile(join(root, "src/app/sitemap.ts"), "utf8");

  assert.match(centerSource, /asCardDetails\(payload\.card\)/);
  assert.doesNotMatch(centerSource, /RecallRunView/);
  assert.match(pageSource, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false,\s*nocache:\s*true\s*\}/);
  assert.match(pageSource, /referrer:\s*"no-referrer"/);
  assert.match(pageSource, /notFound\(\)/);
  assert.doesNotMatch(sitemapSource, /share\/recall/);
});
