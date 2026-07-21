import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { PrivateGallery } from "@/components/PrivateGallery";
import type { CollectiblesResponse, GalleryResponse } from "@/types/api";

const gallery: GalleryResponse = {
  serverNow: "2026-07-17T12:00:00.000Z",
  privacy: "private",
  visibility: "visible",
  visibilityCounts: { visible: 3, hidden: 0 },
  total: 3,
  items: [
    {
      id: 3,
      mode: "practice",
      country: "France",
      flagCode: "fr",
      score: 91,
      grade: "A+",
      dateKey: null,
      packKey: null,
      packTitle: null,
      createdAt: "2026-07-17T11:00:00.000Z",
      hiddenAt: null,
      thumbnailUrl: "/api/v1/gallery/items/3/thumbnail",
      drawingUrl: "/api/v1/gallery/items/3/drawing",
    },
    {
      id: 2,
      mode: "pack",
      country: "Germany",
      flagCode: "de",
      score: 87,
      grade: "A",
      dateKey: null,
      packKey: "open-flag-foundations",
      packTitle: "Flag Foundations",
      createdAt: "2026-07-17T10:00:00.000Z",
      hiddenAt: null,
      thumbnailUrl: "/api/v1/gallery/items/2/thumbnail",
      drawingUrl: "/api/v1/gallery/items/2/drawing",
    },
  ],
  pagination: {
    pageSize: 2,
    returned: 2,
    hasMore: true,
    nextCursor: "signed-gallery-cursor-value",
    snapshotAt: "2026-07-17T12:00:00.000Z",
  },
  filters: {
    modes: ["daily", "practice", "pack", "archive"],
    countries: [{ code: "fr", name: "France" }, { code: "de", name: "Germany" }],
    packs: [{ key: "open-flag-foundations", title: "Flag Foundations" }],
  },
};

const collectibles: CollectiblesResponse = {
  serverNow: "2026-07-17T12:00:00.000Z",
  stickers: [],
  trophies: [],
  equipped: null,
};

const earnedCollectibles: CollectiblesResponse = {
  serverNow: "2026-07-19T12:00:00.000Z",
  stickers: [
    {
      id: "open-flag-foundations~fr",
      packKey: "open-flag-foundations",
      packTitle: "Flag Foundations",
      flagCode: "fr",
      country: "France",
      earnedAt: "2026-07-19T11:00:00.000Z",
      equipped: true,
    },
    {
      id: "open-flag-foundations~de",
      packKey: "open-flag-foundations",
      packTitle: "Flag Foundations",
      flagCode: "de",
      country: "Germany",
      earnedAt: "2026-07-19T10:00:00.000Z",
      equipped: false,
    },
  ],
  trophies: [
    {
      packKey: "open-flag-foundations",
      packSlug: "flag-foundations",
      packTitle: "Flag Foundations",
      flagCount: 10,
    },
  ],
  equipped: null,
};
earnedCollectibles.equipped = earnedCollectibles.stickers[0]!;

const gallerySource = readFileSync(
  new URL("../src/components/PrivateGallery.tsx", import.meta.url),
  "utf8",
);
const galleryStyles = readFileSync(
  new URL("../src/app/globals.css", import.meta.url),
  "utf8",
);

test("Private Gallery renders private thumbnails and accessible cursor pagination", () => {
  const html = renderToStaticMarkup(createElement<NonNullable<Parameters<typeof PrivateGallery>[0]>>(PrivateGallery, {
    initial: gallery,
    initialCollectibles: collectibles,
  }));
  assert.match(html, /Private by default/);
  assert.match(html, /Showing 2 of 3 saved drawings/);
  assert.match(html, /Load more/);
  assert.match(html, /aria-controls="gallery-grid"/);
  assert.match(html, /role="tab" aria-selected="true" aria-controls="gallery-results"/);
  assert.match(html, /Visible · 3/);
  assert.match(html, /Hidden · 0/);
  assert.match(html, /Select loaded/);
  assert.match(html, /Export selected/);
  assert.match(html, /Select France drawing for export/);
  assert.match(html, />Hide</);
  assert.match(html, /\/api\/v1\/gallery\/items\/3\/thumbnail/);
  assert.doesNotMatch(html, /src="\/api\/v1\/gallery\/items\/3\/drawing"/);
  assert.doesNotMatch(html, /price|payment|subscription|checkout/i);
});

test("Private Gallery hidden view explains retention and offers restore without monetization", () => {
  const hiddenGallery: GalleryResponse = {
    ...gallery,
    visibility: "hidden",
    visibilityCounts: { visible: 2, hidden: 1 },
    total: 1,
    items: [{
      ...gallery.items[0]!,
      hiddenAt: "2026-07-17T11:30:00.000Z",
    }],
    pagination: {
      ...gallery.pagination,
      returned: 1,
      hasMore: false,
      nextCursor: null,
    },
  };
  const html = renderToStaticMarkup(createElement<NonNullable<Parameters<typeof PrivateGallery>[0]>>(PrivateGallery, {
    initial: hiddenGallery,
    initialCollectibles: collectibles,
  }));

  assert.match(html, /Visible · 2/);
  assert.match(html, /Hidden · 1/);
  assert.match(html, /Hidden from Gallery · result retained/);
  assert.match(html, />Restore</);
  assert.match(html, /1 hidden drawing/);
  assert.doesNotMatch(html, /price|payment|subscription|checkout|upgrade/i);
});

test("Private Gallery exposes an independent Share Center for every earned Sticker and Trophy", () => {
  const html = renderToStaticMarkup(createElement<NonNullable<Parameters<typeof PrivateGallery>[0]>>(PrivateGallery, {
    initial: gallery,
    initialCollectibles: earnedCollectibles,
  }));
  assert.match(html, /aria-label="Earned Stickers"/);
  assert.match(html, /Share France Sticker/);
  assert.match(html, /Share Germany Sticker/);
  assert.match(html, /Currently equipped/);
  assert.match(html, /aria-label="Completed Pack Trophies"/);
  assert.match(html, /Share Flag Foundations Trophy/);
  assert.match(html, /10 flags collected/);
  assert.match(html, /Sharing never changes Growth, chances, guarantees, Archive Keys, Pack access, Stickers or Trophies/);
  assert.doesNotMatch(html, /price|payment|subscription|checkout|purchase|premium|advertis|sponsor/i);
});

test("Private Gallery keeps visibility, export, cards, and dialogs inside the mobile width", () => {
  assert.match(
    galleryStyles,
    /\.gallery-experience \.btn,[\s\S]*?\.gallery-experience \.select \{\s*min-height:\s*44px;/,
  );
  assert.match(
    galleryStyles,
    /@media \(max-width:\s*860px\)[\s\S]*?\.gallery-bulk-toolbar \{\s*grid-template-columns:\s*auto minmax\(0, 1fr\);[\s\S]*?\.gallery-grid \{\s*grid-template-columns:\s*repeat\(2,/,
  );
  assert.match(
    galleryStyles,
    /@media \(max-width:\s*560px\)[\s\S]*?\.gallery-grid,[\s\S]*?\.gallery-filters \{\s*grid-template-columns:\s*1fr;[\s\S]*?\.gallery-visibility \{[\s\S]*?flex-direction:\s*column;/,
  );
  assert.match(
    galleryStyles,
    /@media \(max-width:\s*560px\)[\s\S]*?\.gallery-bulk-toolbar \{\s*grid-template-columns:\s*1fr;[\s\S]*?\.gallery-dialog \.modal-action \{\s*display:\s*grid;\s*grid-template-columns:\s*1fr;/,
  );
  assert.match(
    galleryStyles,
    /\.collectible-list-row\.list-row \{[\s\S]*?grid-template-columns:\s*88px minmax\(0, 1fr\) auto;[\s\S]*?\.collectible-share-trigger\.btn \{\s*min-width:\s*126px;/,
  );
  assert.match(galleryStyles, /\.sticker-shelf > \.card-body \{/);
  assert.doesNotMatch(galleryStyles, /\.sticker-shelf \.card-body \{/);
  assert.match(
    galleryStyles,
    /@media \(max-width:\s*560px\)[\s\S]*?\.collectible-list-row\.list-row \{\s*grid-template-columns:\s*72px minmax\(0, 1fr\);[\s\S]*?\.collectible-list-row \.collectible-share-trigger \{\s*grid-column:\s*1 \/ -1;\s*width:\s*100%;/,
  );
  assert.match(gallerySource, /MAX_SELECTED_EXPORT_ITEMS = 24/);
  assert.match(gallerySource, /error\.code === "STALE_GALLERY_CURSOR"/);
  assert.match(gallerySource, /refreshed from the beginning/);
  assert.doesNotMatch(
    gallerySource,
    /price|payment|subscription|checkout|purchase|premium|paywall|advertis|sponsor/i,
  );
});
