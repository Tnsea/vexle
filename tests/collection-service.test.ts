import assert from "node:assert/strict";
import test, { afterEach } from "node:test";
import sharp from "sharp";

import { packCatalog } from "@/lib/packs";
import {
  CollectionServiceError,
  equipCollectible,
  exportGallerySelection,
  getCollectibles,
  getGallery,
  getMapShare,
  getPrivateDrawing,
  getPrivateThumbnail,
  getWorldMap,
  MAX_GALLERY_EXPORT_ITEM_BYTES,
  setGalleryItemVisibility,
} from "@/server/collection-service";
import { confirmAccountMerge, createRecoveryProfile, previewAccountMerge } from "@/server/account-service";
import { ensureSession, getDatabase, resetDatabaseForTests } from "@/server/db";
import { solidPngDataUrl } from "./helpers";

process.env.VEXLE_USE_MEMORY_DB = "1";

afterEach(() => resetDatabaseForTests());

const ZIP_LOCAL_SIGNATURE = 0x0403_4b50;
const ZIP_CENTRAL_SIGNATURE = 0x0201_4b50;

function readStoredZipEntries(archive: Buffer) {
  const entries: Array<{ name: string; data: Buffer }> = [];
  let offset = 0;
  while (archive.readUInt32LE(offset) === ZIP_LOCAL_SIGNATURE) {
    const compressedSize = archive.readUInt32LE(offset + 18);
    const nameLength = archive.readUInt16LE(offset + 26);
    const extraLength = archive.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const dataStart = nameStart + nameLength + extraLength;
    entries.push({
      name: archive.subarray(nameStart, nameStart + nameLength).toString("utf8"),
      data: archive.subarray(dataStart, dataStart + compressedSize),
    });
    offset = dataStart + compressedSize;
  }
  assert.equal(archive.readUInt32LE(offset), ZIP_CENTRAL_SIGNATURE);
  return entries;
}

async function entitlementSnapshot(sessionId: string) {
  const database = getDatabase();
  const [progress, claims, grants, packProgress, trophies, archiveUnlocks] = await Promise.all([
    database.getGrowthProgress(sessionId),
    database.listGrowthClaims(sessionId),
    database.listAccessGrants(sessionId),
    database.listPackProgress(sessionId),
    Promise.all(packCatalog.map(async (pack) => ({
      packKey: pack.key,
      current: await database.hasPackTrophy(sessionId, pack.key, pack.contentVersion),
      anyVersion: await database.hasPackTrophy(sessionId, pack.key),
    }))),
    database.listArchiveUnlocks(sessionId),
  ]);
  return { progress, claims, grants, packProgress, trophies, archiveUnlocks };
}

async function insertResult(
  sessionId: string,
  input: {
    id: string;
    mode: "daily" | "practice" | "pack" | "archive" | "challenge";
    flagCode: string;
    score: number;
    createdAt: number;
    dateKey?: string;
    packKey?: string;
    drawingBase64?: string;
  },
) {
  return getDatabase().insertResult({
    session_id: sessionId,
    puzzle_id: input.id,
    date_key: input.dateKey ?? null,
    mode: input.mode,
    pack_key: input.packKey ?? null,
    pack_position: input.packKey ? 1 : null,
    flag_code: input.flagCode,
    score: input.score,
    algorithm_version: "test-v1",
    score_breakdown: null,
    drawing_timeline: null,
    drawing_png_base64: input.drawingBase64 ?? Buffer.from(`drawing:${input.id}`).toString("base64"),
    created_at: input.createdAt,
  });
}

test("World Map exposes the editorial 247 set and lights only verified Draw scores at 85 or above", async () => {
  const sessionId = "17111111-1111-4111-8111-111111111111";
  const now = new Date("2026-07-17T08:00:00.000Z");
  await ensureSession(sessionId);
  await insertResult(sessionId, { id: "practice:fr:one", mode: "practice", flagCode: "fr", score: 84, createdAt: now.getTime() });
  await insertResult(sessionId, { id: "practice:de:one", mode: "practice", flagCode: "de", score: 85, createdAt: now.getTime() + 1 });
  await insertResult(sessionId, { id: "pack:one:jp", mode: "pack", flagCode: "jp", score: 96, packKey: "open-flag-foundations", createdAt: now.getTime() + 2 });

  const map = await getWorldMap(sessionId, now);
  assert.equal(map.total, 247);
  assert.equal(map.playable, 110);
  assert.equal(map.threshold, 85);
  assert.equal(map.unlocked, 2);
  assert.equal(map.entities.find((entity) => entity.code === "fr")?.unlocked, false);
  assert.equal(map.entities.find((entity) => entity.code === "de")?.unlocked, true);
  assert.equal(map.entities.find((entity) => entity.code === "jp")?.bestScore, 96);

  const share = await getMapShare(sessionId, now);
  assert.match(share.share.text, /2 of 247/);
});

test("an empty map cannot be shared and another session cannot read a private drawing", async () => {
  const owner = "17222222-2222-4222-8222-222222222222";
  const outsider = "17333333-3333-4333-8333-333333333333";
  await ensureSession(owner);
  await ensureSession(outsider);
  await assert.rejects(
    () => getMapShare(owner),
    (error) => error instanceof CollectionServiceError && error.code === "MAP_EMPTY",
  );
  const result = await insertResult(owner, { id: "practice:fr", mode: "practice", flagCode: "fr", score: 90, createdAt: Date.now() });
  const challenge = await insertResult(owner, { id: "challenge:fr", mode: "challenge", flagCode: "fr", score: 91, createdAt: Date.now() + 1 });
  assert.equal((await getPrivateDrawing(owner, result.id)).toString(), "drawing:practice:fr");
  await assert.rejects(
    () => getPrivateDrawing(outsider, result.id),
    (error) => error instanceof CollectionServiceError && error.code === "DRAWING_NOT_FOUND",
  );
  await assert.rejects(
    () => getPrivateDrawing(owner, challenge.id),
    (error) => error instanceof CollectionServiceError && error.code === "DRAWING_NOT_FOUND",
  );
});

test("Gallery keeps the latest Practice and Pack drawing per context while preserving Daily and Archive days", async () => {
  const sessionId = "17444444-4444-4444-8444-444444444444";
  const start = Date.parse("2026-07-15T08:00:00.000Z");
  await ensureSession(sessionId);
  await insertResult(sessionId, { id: "practice:fr:old", mode: "practice", flagCode: "fr", score: 70, createdAt: start });
  const latestPractice = await insertResult(sessionId, { id: "practice:fr:new", mode: "practice", flagCode: "fr", score: 91, createdAt: start + 1 });
  await insertResult(sessionId, { id: "pack:fr:old", mode: "pack", flagCode: "fr", score: 72, packKey: "open-flag-foundations", createdAt: start + 2 });
  const latestPack = await insertResult(sessionId, { id: "pack:fr:new", mode: "pack", flagCode: "fr", score: 88, packKey: "open-flag-foundations", createdAt: start + 3 });
  await insertResult(sessionId, { id: "daily:2026-07-15", mode: "daily", flagCode: "de", score: 80, dateKey: "2026-07-15", createdAt: start + 4 });
  await insertResult(sessionId, { id: "archive:2026-07-14", mode: "archive", flagCode: "it", score: 86, dateKey: "2026-07-14", createdAt: start + 5 });

  const gallery = await getGallery(sessionId);
  assert.equal(gallery.privacy, "private");
  assert.equal(gallery.total, 4);
  assert.ok(gallery.items.some((item) => item.id === latestPractice.id));
  assert.ok(gallery.items.some((item) => item.id === latestPack.id));
  const filtered = await getGallery(sessionId, { mode: "pack", minimumScore: 85 });
  assert.deepEqual(filtered.items.map((item) => item.id), [latestPack.id]);
});

test("Gallery deduplicates before visibility, supports hide and restore, and rejects stale cursors", async () => {
  const sessionId = "17444444-4444-4444-8444-444444444445";
  const start = Date.parse("2026-07-18T08:00:00.000Z");
  await ensureSession(sessionId);
  const oldPractice = await insertResult(sessionId, {
    id: "practice:fr:hidden-old",
    mode: "practice",
    flagCode: "fr",
    score: 72,
    createdAt: start,
  });
  const latestPractice = await insertResult(sessionId, {
    id: "practice:fr:hidden-latest",
    mode: "practice",
    flagCode: "fr",
    score: 94,
    createdAt: start + 1,
  });
  const other = await insertResult(sessionId, {
    id: "practice:de:visible",
    mode: "practice",
    flagCode: "de",
    score: 88,
    createdAt: start + 2,
  });

  const firstPage = await getGallery(sessionId, { limit: 1 }, new Date(start + 10));
  assert.ok(firstPage.pagination.nextCursor);
  const hidden = await setGalleryItemVisibility(
    sessionId,
    latestPractice.id,
    true,
    new Date(start + 20),
  );
  assert.equal(hidden.hidden, true);
  assert.equal(hidden.hiddenAt, new Date(start + 20).toISOString());
  await assert.rejects(
    () => getGallery(sessionId, {
      limit: 1,
      cursor: firstPage.pagination.nextCursor ?? undefined,
    }, new Date(start + 30)),
    (error) => error instanceof CollectionServiceError && error.code === "STALE_GALLERY_CURSOR",
  );

  const visibleGallery = await getGallery(sessionId, {}, new Date(start + 30));
  assert.deepEqual(visibleGallery.items.map((item) => item.id), [other.id]);
  assert.equal(visibleGallery.items.some((item) => item.id === oldPractice.id), false);
  assert.deepEqual(visibleGallery.visibilityCounts, { visible: 1, hidden: 1 });
  const hiddenGallery = await getGallery(
    sessionId,
    { visibility: "hidden" },
    new Date(start + 30),
  );
  assert.deepEqual(hiddenGallery.items.map((item) => item.id), [latestPractice.id]);
  assert.equal(hiddenGallery.items[0]?.hiddenAt, new Date(start + 20).toISOString());

  const restored = await setGalleryItemVisibility(
    sessionId,
    latestPractice.id,
    false,
    new Date(start + 40),
  );
  assert.deepEqual(restored, { resultId: latestPractice.id, hidden: false, hiddenAt: null });
  const refreshed = await getGallery(sessionId, {}, new Date(start + 50));
  assert.deepEqual(refreshed.items.map((item) => item.id), [other.id, latestPractice.id]);
  assert.equal(refreshed.items.some((item) => item.id === oldPractice.id), false);
  assert.deepEqual(refreshed.visibilityCounts, { visible: 2, hidden: 0 });
});

test("a new Practice result is visible and supersedes the previously hidden context result", async () => {
  const sessionId = "17444444-4444-4444-8444-444444444446";
  const start = Date.parse("2026-07-18T09:00:00.000Z");
  await ensureSession(sessionId);
  const hiddenOld = await insertResult(sessionId, {
    id: "practice:it:hidden",
    mode: "practice",
    flagCode: "it",
    score: 78,
    createdAt: start,
  });
  await setGalleryItemVisibility(sessionId, hiddenOld.id, true, new Date(start + 1));
  assert.equal(
    (await getGallery(sessionId, { visibility: "hidden" }, new Date(start + 1))).total,
    1,
  );

  const visibleNew = await insertResult(sessionId, {
    id: "practice:it:new",
    mode: "practice",
    flagCode: "it",
    score: 91,
    createdAt: start + 2,
  });
  const visibleGallery = await getGallery(sessionId, {}, new Date(start + 3));
  const hiddenGallery = await getGallery(sessionId, { visibility: "hidden" }, new Date(start + 3));
  assert.deepEqual(visibleGallery.items.map((item) => item.id), [visibleNew.id]);
  assert.deepEqual(visibleGallery.visibilityCounts, { visible: 1, hidden: 0 });
  assert.equal(hiddenGallery.total, 0);
  assert.deepEqual(hiddenGallery.items, []);
});

test("Gallery export preserves request order and hidden state without changing entitlements", async () => {
  const sessionId = "17444444-4444-4444-8444-444444444447";
  const start = Date.parse("2026-07-18T10:00:00.000Z");
  const exportedAt = new Date(start + 100);
  await ensureSession(sessionId);
  const firstBytes = Buffer.from("first private drawing", "utf8");
  const first = await insertResult(sessionId, {
    id: "practice:fr:export",
    mode: "practice",
    flagCode: "fr",
    score: 93,
    createdAt: start,
    drawingBase64: firstBytes.toString("base64"),
  });
  const secondBytes = Buffer.from("second private drawing", "utf8");
  const second = await insertResult(sessionId, {
    id: "pack:de:export",
    mode: "pack",
    flagCode: "de",
    score: 87,
    packKey: "open-flag-foundations",
    createdAt: start + 1,
    drawingBase64: secondBytes.toString("base64"),
  });
  const before = await entitlementSnapshot(sessionId);
  await setGalleryItemVisibility(sessionId, first.id, true, new Date(start + 50));

  const exported = await exportGallerySelection(sessionId, [second.id, first.id], exportedAt);
  assert.equal(exported.fileName, "vexle-gallery-2026-07-18.zip");
  assert.equal(exported.itemCount, 2);
  const entries = readStoredZipEntries(exported.archive);
  assert.deepEqual(entries.map((entry) => entry.name), [
    "manifest.json",
    "drawing-01-de-pack.png",
    "drawing-02-fr-practice.png",
  ]);
  assert.deepEqual(entries[1]?.data, secondBytes);
  assert.deepEqual(entries[2]?.data, firstBytes);

  const manifest = JSON.parse(entries[0]!.data.toString("utf8")) as {
    rulesVersion: string;
    exportedAt: string;
    itemCount: number;
    items: Array<Record<string, unknown>>;
  };
  assert.equal(manifest.rulesVersion, "gallery-export-v1");
  assert.equal(manifest.exportedAt, exportedAt.toISOString());
  assert.equal(manifest.itemCount, 2);
  assert.deepEqual(manifest.items.map((item) => item.fileName), [
    "drawing-01-de-pack.png",
    "drawing-02-fr-practice.png",
  ]);
  assert.deepEqual(manifest.items.map((item) => item.hidden), [false, true]);
  assert.equal("id" in manifest.items[0]!, false);
  assert.equal("resultId" in manifest.items[0]!, false);
  assert.doesNotMatch(JSON.stringify(manifest), /session|drawing_png_base64/i);

  await setGalleryItemVisibility(sessionId, first.id, false, new Date(start + 200));
  assert.deepEqual(await entitlementSnapshot(sessionId), before);
});

test("Gallery ownership failures are generic and a mixed-owner export fails as one batch", async () => {
  const owner = "17444444-4444-4444-8444-444444444448";
  const outsider = "17444444-4444-4444-8444-444444444449";
  const start = Date.parse("2026-07-18T11:00:00.000Z");
  await ensureSession(owner);
  await ensureSession(outsider);
  const owned = await insertResult(owner, {
    id: "practice:fr:owned-export",
    mode: "practice",
    flagCode: "fr",
    score: 90,
    createdAt: start,
  });
  const foreign = await insertResult(outsider, {
    id: "practice:de:foreign-export",
    mode: "practice",
    flagCode: "de",
    score: 89,
    createdAt: start + 1,
  });

  await assert.rejects(
    () => setGalleryItemVisibility(outsider, owned.id, true, new Date(start + 2)),
    (error) =>
      error instanceof CollectionServiceError &&
      error.status === 404 &&
      error.code === "GALLERY_ITEM_NOT_FOUND",
  );
  await assert.rejects(
    () => exportGallerySelection(owner, [owned.id, foreign.id], new Date(start + 3)),
    (error) =>
      error instanceof CollectionServiceError &&
      error.status === 404 &&
      error.code === "GALLERY_EXPORT_NOT_FOUND",
  );
  await assert.rejects(
    () => exportGallerySelection(owner, [owned.id, owned.id], new Date(start + 3)),
    (error) =>
      error instanceof CollectionServiceError &&
      error.status === 400 &&
      error.code === "INVALID_GALLERY_EXPORT",
  );
  assert.equal((await exportGallerySelection(owner, [owned.id], new Date(start + 4))).itemCount, 1);
});

test("Gallery export rejects an oversized original before creating an archive", async () => {
  const sessionId = "17444444-4444-4444-8444-444444444440";
  const now = new Date("2026-07-18T11:30:00.000Z");
  await ensureSession(sessionId);
  const oversized = await insertResult(sessionId, {
    id: "practice:fr:oversized-export",
    mode: "practice",
    flagCode: "fr",
    score: 90,
    createdAt: now.getTime(),
    drawingBase64: Buffer.alloc(MAX_GALLERY_EXPORT_ITEM_BYTES + 1, 7).toString("base64"),
  });

  await assert.rejects(
    () => exportGallerySelection(sessionId, [oversized.id], now),
    (error) =>
      error instanceof CollectionServiceError &&
      error.status === 413 &&
      error.code === "GALLERY_EXPORT_TOO_LARGE",
  );
});

test("Gallery cursor keeps a stable revision, binds filters, and pages without duplicate results", async () => {
  const sessionId = "17888888-8888-4888-8888-888888888888";
  const start = Date.parse("2026-07-17T06:00:00.000Z");
  const snapshot = new Date(start + 10_000);
  const flagCodes = ["fr", "de", "it", "jp", "se", "no", "fi", "dk", "nl", "be", "ie", "pl", "at", "ch", "es"];
  await ensureSession(sessionId);
  for (const [index, flagCode] of flagCodes.entries()) {
    await insertResult(sessionId, {
      id: `practice:${flagCode}:cursor`,
      mode: "practice",
      flagCode,
      score: 70 + (index % 20),
      createdAt: start + index,
    });
  }

  const first = await getGallery(sessionId, { limit: 6 }, snapshot);
  assert.equal(first.total, 15);
  assert.equal(first.items.length, 6);
  assert.equal(first.pagination.hasMore, true);
  assert.ok(first.pagination.nextCursor);
  assert.match(first.items[0]?.thumbnailUrl ?? "", /\/thumbnail$/);

  const second = await getGallery(sessionId, {
    limit: 6,
    cursor: first.pagination.nextCursor ?? undefined,
  }, new Date(snapshot.getTime() + 2));
  assert.equal(second.total, 15);
  assert.equal(second.items.length, 6);
  assert.equal(new Set([...first.items, ...second.items].map((item) => item.id)).size, 12);
  assert.equal(second.items.some((item) => item.flagCode === "us"), false);

  const third = await getGallery(sessionId, {
    limit: 6,
    cursor: second.pagination.nextCursor ?? undefined,
  }, new Date(snapshot.getTime() + 3));
  assert.equal(third.items.length, 3);
  assert.equal(third.pagination.hasMore, false);
  assert.equal(new Set([...first.items, ...second.items, ...third.items].map((item) => item.id)).size, 15);

  await insertResult(sessionId, {
    id: "practice:us:after-snapshot",
    mode: "practice",
    flagCode: "us",
    score: 99,
    createdAt: snapshot.getTime() + 1,
  });
  await assert.rejects(
    () => getGallery(sessionId, {
      limit: 6,
      cursor: first.pagination.nextCursor ?? undefined,
    }, new Date(snapshot.getTime() + 4)),
    (error) => error instanceof CollectionServiceError && error.code === "STALE_GALLERY_CURSOR",
  );
  const refreshed = await getGallery(sessionId, { limit: 6 }, new Date(snapshot.getTime() + 4));
  assert.equal(refreshed.total, 16);
  assert.equal(refreshed.items[0]?.flagCode, "us");
  await assert.rejects(
    () => getGallery(sessionId, { mode: "pack", cursor: first.pagination.nextCursor ?? undefined }, snapshot),
    (error) => error instanceof CollectionServiceError && error.code === "INVALID_GALLERY_CURSOR",
  );
  await assert.rejects(
    () => getGallery(sessionId, { limit: 7, cursor: first.pagination.nextCursor ?? undefined }, snapshot),
    (error) => error instanceof CollectionServiceError && error.code === "INVALID_GALLERY_CURSOR",
  );
  await assert.rejects(
    () => getGallery(sessionId, { cursor: `${first.pagination.nextCursor}x` }, snapshot),
    (error) => error instanceof CollectionServiceError && error.code === "INVALID_GALLERY_CURSOR",
  );
});

test("private Gallery thumbnails are resized WebP assets and keep full drawing ownership", async () => {
  const owner = "17999999-9999-4999-8999-999999999999";
  const outsider = "17000000-0000-4000-8000-000000000000";
  await ensureSession(owner);
  await ensureSession(outsider);
  const drawingBase64 = solidPngDataUrl(900, 540, 30, 70, 120).split(",")[1];
  const result = await insertResult(owner, {
    id: "practice:fr:thumbnail",
    mode: "practice",
    flagCode: "fr",
    score: 90,
    createdAt: Date.parse("2026-07-17T10:00:00.000Z"),
    drawingBase64,
  });
  const thumbnail = await getPrivateThumbnail(owner, result.id);
  const metadata = await sharp(thumbnail).metadata();
  assert.equal(metadata.format, "webp");
  assert.equal(metadata.width, 480);
  assert.equal(metadata.height, 288);
  assert.ok(thumbnail.byteLength < Buffer.from(drawingBase64, "base64").byteLength);
  await assert.rejects(
    () => getPrivateThumbnail(outsider, result.id),
    (error) => error instanceof CollectionServiceError && error.code === "DRAWING_NOT_FOUND",
  );
});

test("only earned Pack Stickers can be equipped and unequipped", async () => {
  const sessionId = "17555555-5555-4555-8555-555555555555";
  const now = new Date("2026-07-17T09:00:00.000Z");
  await ensureSession(sessionId);
  await assert.rejects(
    () => equipCollectible(sessionId, "open-flag-foundations~fr", now),
    (error) => error instanceof CollectionServiceError && error.code === "STICKER_NOT_EARNED",
  );
  await getDatabase().recordPackScore({
    sessionId,
    packKey: "open-flag-foundations",
    flagCode: "fr",
    score: 90,
    activity: "draw",
    sourceKey: "collection-sticker-fr",
    stickerThreshold: 85,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    now: now.getTime(),
  });
  const equipped = await equipCollectible(sessionId, "open-flag-foundations~fr", now);
  assert.equal(equipped.equipped?.country, "France");
  assert.equal((await getCollectibles(sessionId, now)).stickers.length, 1);
  const cleared = await equipCollectible(sessionId, "none", now);
  assert.equal(cleared.equipped, null);
});

test("collectibles project current-version Trophy share facts only after the full Pack is earned", async () => {
  const sessionId = "17565656-5656-4565-8565-565656565656";
  const now = new Date("2026-07-19T09:00:00.000Z");
  await ensureSession(sessionId);
  const pack = packCatalog.find((candidate) => candidate.key === "open-flag-foundations")!;
  const before = await getCollectibles(sessionId, now);
  assert.deepEqual(before.trophies, []);
  for (const [index, flagCode] of pack.flagCodes.entries()) {
    await getDatabase().recordPackScore({
      sessionId,
      packKey: pack.key,
      flagCode,
      score: 85,
      activity: "draw",
      sourceKey: `collection-trophy-${flagCode}`,
      stickerThreshold: 85,
      packFlagCount: pack.flagCodes.length,
      contentVersion: pack.contentVersion,
      now: now.getTime() + index,
    });
  }
  const after = await getCollectibles(sessionId, now);
  assert.deepEqual(after.trophies, [{
    packKey: "open-flag-foundations",
    packSlug: "flag-foundations",
    packTitle: "Flag Foundations",
    flagCount: 10,
  }]);
  assert.equal(after.stickers.length, 10);
  const entitlementBeforeRead = await entitlementSnapshot(sessionId);
  await getCollectibles(sessionId, new Date(now.getTime() + 60_000));
  assert.deepEqual(await entitlementSnapshot(sessionId), entitlementBeforeRead);
});

test("equipped Stickers follow the canonical recovery profile without overriding its existing choice", async () => {
  const target = "17666666-6666-4666-8666-666666666666";
  const source = "17777777-7777-4777-8777-777777777777";
  const now = new Date("2026-07-17T10:00:00.000Z");
  await ensureSession(target);
  await ensureSession(source);
  await getDatabase().recordPackScore({
    sessionId: source,
    packKey: "open-flag-foundations",
    flagCode: "de",
    score: 93,
    activity: "draw",
    sourceKey: "merge-sticker-de",
    stickerThreshold: 85,
    packFlagCount: 10,
    contentVersion: "pack-content-v2",
    now: now.getTime(),
  });
  await equipCollectible(source, "open-flag-foundations~de", now);
  const recovery = await createRecoveryProfile(target, now);
  const preview = await previewAccountMerge(source, recovery.recoveryCode, now);
  await confirmAccountMerge(source, preview.mergeToken, now);
  assert.deepEqual(await getDatabase().getEquippedSticker(target), {
    pack_key: "open-flag-foundations",
    flag_code: "de",
  });
  assert.equal(await getDatabase().getEquippedSticker(source), undefined);
});
