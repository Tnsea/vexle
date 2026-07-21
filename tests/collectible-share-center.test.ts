import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CollectibleShareCenter } from "@/components/CollectibleShareCenter";
import type { CollectibleShareItem } from "@/lib/collectible-share-card";

const sticker: CollectibleShareItem = {
  kind: "sticker",
  country: "France",
  flagCode: "fr",
  packKey: "open-flag-foundations",
  packSlug: "flag-foundations",
  packTitle: "Flag Foundations",
  equipped: true,
};

const trophy: CollectibleShareItem = {
  kind: "trophy",
  packKey: "open-flag-foundations",
  packSlug: "flag-foundations",
  packTitle: "Flag Foundations",
  flagCount: 10,
};

test("Sticker Share Center exposes local sharing without a public profile or reward side effect", () => {
  const html = renderToStaticMarkup(createElement(CollectibleShareCenter, { item: sticker }));
  assert.match(html, /Share Sticker/);
  assert.match(html, /Sticker share center · Flag Foundations/);
  assert.match(html, /Share the collectible, not your private play/);
  assert.match(html, /France Sticker/);
  assert.match(html, /Currently equipped/);
  assert.match(html, /Copy summary/);
  assert.match(html, /Download 1080 × 1350 PNG/);
  assert.match(html, /generated on this device/i);
  assert.doesNotMatch(html, /System share/);
  assert.doesNotMatch(html, /price|payment|subscription|checkout|purchase|premium|advertis|sponsor/i);
});

test("Trophy Share Center labels every dialog uniquely and reports the current Pack size", () => {
  const html = renderToStaticMarkup(createElement("div", null,
    createElement(CollectibleShareCenter, { item: trophy }),
    createElement(CollectibleShareCenter, { item: { ...trophy, packKey: "open-world-symbols", packSlug: "world-symbols", packTitle: "World Symbols", flagCount: 12 } }),
  ));
  assert.match(html, /Share Trophy/);
  assert.match(html, /Pack Trophy complete/);
  assert.match(html, /10 flags collected/);
  const labelledBy = [...html.matchAll(/aria-labelledby="([^"]+)"/g)].map((match) => match[1]);
  const describedBy = [...html.matchAll(/aria-describedby="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(labelledBy.length, 2);
  assert.equal(new Set(labelledBy).size, 2);
  assert.equal(describedBy.length, 2);
  assert.equal(new Set(describedBy).size, 2);
});

test("Collectible Share Center keeps system fallback, preview cleanup and native dialog behavior", async () => {
  const source = await readFile(
    new URL("../src/components/CollectibleShareCenter.tsx", import.meta.url),
    "utf8",
  );
  assert.match(source, /navigator\.share/);
  assert.match(source, /navigator\.canShare\?\.\(\{ files: \[file\] \}\)/);
  assert.match(source, /navigator\.clipboard\?\.writeText/);
  assert.match(source, /setManualCopy\(text\)/);
  assert.match(source, /manualCopyRef\.current\?\.select\(\)/);
  assert.match(source, /URL\.revokeObjectURL\(previewUrlRef\.current\)/);
  assert.match(source, /window\.setTimeout\(\(\) => URL\.revokeObjectURL\(objectUrl\), 1_000\)/);
  assert.match(source, /modalBoxRef\.current\?\.scrollTo\(\{ top: 0 \}\)/);
  assert.match(source, /event\.target === event\.currentTarget/);
  assert.match(source, /<form method="dialog" className="modal-backdrop">/);
  assert.doesNotMatch(source, /fetch\(|sendBeacon|analytics|gtag|process_growth|grant|claim/i);
});
