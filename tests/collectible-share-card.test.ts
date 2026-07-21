import assert from "node:assert/strict";
import test from "node:test";

import {
  COLLECTIBLE_SHARE_RULES_VERSION,
  COLLECTIBLE_SHARE_CARD_HEIGHT,
  COLLECTIBLE_SHARE_CARD_WIDTH,
  COLLECTIBLE_SHARE_MOSAIC_LIMIT,
  collectibleShareFilename,
  collectibleShareText,
  toStickerShareItem,
  toTrophyShareItem,
} from "@/lib/collectible-share-card";
import type { StickerCollectible, TrophyCollectible } from "@/types/api";

const sticker: StickerCollectible = {
  id: "open-flag-foundations~fr",
  packKey: "open-flag-foundations",
  packTitle: "Flag Foundations",
  flagCode: "fr",
  country: "France",
  earnedAt: "2026-07-19T09:00:00.000Z",
  equipped: true,
};

const trophy: TrophyCollectible = {
  packKey: "open-flag-foundations",
  packSlug: "flag-foundations",
  packTitle: "Flag Foundations",
  flagCount: 10,
};

test("collectible cards use the frozen portrait contract and stable public filenames", () => {
  assert.equal(COLLECTIBLE_SHARE_RULES_VERSION, "collectible-share-v1");
  assert.equal(COLLECTIBLE_SHARE_CARD_WIDTH, 1080);
  assert.equal(COLLECTIBLE_SHARE_CARD_HEIGHT, 1350);
  assert.equal(COLLECTIBLE_SHARE_MOSAIC_LIMIT, 12);
  assert.equal(collectibleShareFilename(toStickerShareItem(sticker)), "vexle-sticker-fr.png");
  assert.equal(
    collectibleShareFilename(toTrophyShareItem(trophy)),
    "vexle-trophy-flag-foundations.png",
  );
});

test("Sticker share projection drops private collection fields and uses the canonical Pack URL", () => {
  const item = toStickerShareItem(sticker);
  assert.deepEqual(item, {
    kind: "sticker",
    country: "France",
    flagCode: "fr",
    packKey: "open-flag-foundations",
    packSlug: "flag-foundations",
    packTitle: "Flag Foundations",
    equipped: true,
  });
  const text = collectibleShareText(item);
  assert.equal(
    text,
    "I earned the France Sticker in Flag Foundations on Vexle.\nEarned through valid Pack play.\nhttps://vexle.net/packs/flag-foundations/",
  );
  assert.doesNotMatch(
    JSON.stringify(item) + text,
    /2026-|open-flag-foundations~fr|score|grade|drawing|session|account|recovery|growth|probability|guarantee|archive key/i,
  );
});

test("Trophy share projection contains only bounded public catalog facts", () => {
  const item = toTrophyShareItem(trophy);
  assert.deepEqual(item, {
    kind: "trophy",
    packKey: "open-flag-foundations",
    packSlug: "flag-foundations",
    packTitle: "Flag Foundations",
    flagCount: 10,
  });
  const text = collectibleShareText(item);
  assert.equal(
    text,
    "I completed the Flag Foundations Trophy on Vexle.\nEarned through valid Pack play.\nhttps://vexle.net/packs/flag-foundations/",
  );
  assert.doesNotMatch(
    JSON.stringify(item) + text,
    /score|progress row|completion time|session|account|recovery|growth|probability|guarantee|archive key/i,
  );
});

test("Sticker share projection fails closed when the server collectible references no current Pack", () => {
  assert.throws(
    () => toStickerShareItem({ ...sticker, packKey: "missing-pack" }),
    /current Pack catalog/,
  );
});
