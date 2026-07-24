import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import HomePage from "@/app/page";

const STOP_WORDS = new Set([
  "a",
  "about",
  "after",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "before",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "in",
  "is",
  "it",
  "its",
  "of",
  "on",
  "or",
  "so",
  "than",
  "that",
  "the",
  "then",
  "this",
  "to",
  "what",
  "when",
  "where",
  "which",
  "while",
  "with",
  "without",
  "you",
  "your",
]);

function visibleWords(markup: string) {
  const text = markup
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  return text.match(/[a-z0-9]+(?:['’][a-z0-9]+)*/gi)?.map((word) => word.toLowerCase()) ?? [];
}

test("Vexle remains the homepage's leading meaningful keyword at 3%–5% density", () => {
  const markup = renderToStaticMarkup(createElement(HomePage));
  const words = visibleWords(markup);
  const counts = new Map<string, number>();

  for (const word of words) {
    if (word.length < 2 || STOP_WORDS.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  const rankedKeywords = [...counts].sort((left, right) => right[1] - left[1]);
  const vexleCount = counts.get("vexle") ?? 0;
  const density = (vexleCount / words.length) * 100;

  assert.equal(rankedKeywords[0]?.[0], "vexle", JSON.stringify(rankedKeywords.slice(0, 10)));
  assert.ok(
    density >= 3 && density <= 5,
    `Expected 3-5% Vexle density, received ${density.toFixed(3)}% (${vexleCount}/${words.length})`,
  );
});
