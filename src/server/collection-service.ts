import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import sharp from "sharp";

import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { findFlag } from "@/lib/flag-catalog";
import { findPack, packCatalog } from "@/lib/packs";
import { createStoredZip } from "@/lib/zip-archive";
import {
  MAP_GEOGRAPHY_VERSION,
  MAP_SCORE_THRESHOLD,
  WORLD_MAP_ENTITY_COUNT,
  WORLD_MAP_PLAYABLE_COUNT,
  worldMapEntities,
} from "@/lib/world-map";
import { DatabaseConflictError, getDatabase } from "@/server/db";
import type {
  CollectiblesResponse,
  GalleryResponse,
  GalleryVisibility,
  GalleryVisibilityResponse,
  GameMode,
  MapShareResponse,
  StickerCollectible,
  WorldMapResponse,
} from "@/types/api";

export class CollectionServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function stickerId(packKey: string, flagCode: string) {
  return `${packKey}~${flagCode}`;
}

function parseStickerId(id: string) {
  const match = /^([a-z0-9-]{3,80})~([a-z]{2})$/.exec(id);
  return match ? { packKey: match[1], flagCode: match[2] } : null;
}

export async function getCollectibles(
  sessionId: string,
  now = new Date(),
): Promise<CollectiblesResponse> {
  const database = getDatabase();
  const [progress, equipped, trophyStates] = await Promise.all([
    database.listPackProgress(sessionId),
    database.getEquippedSticker(sessionId),
    Promise.all(packCatalog.map(async (pack) => ({
      pack,
      earned: await database.hasPackTrophy(sessionId, pack.key, pack.contentVersion),
    }))),
  ]);
  const stickers = progress.flatMap<StickerCollectible>((row) => {
    if (row.sticker_earned_at === null) return [];
    const pack = findPack(row.pack_key);
    const flag = findFlag(row.flag_code);
    if (!pack || !flag) return [];
    return [{
      id: stickerId(row.pack_key, row.flag_code),
      packKey: row.pack_key,
      packTitle: pack.title,
      flagCode: row.flag_code,
      country: flag.country,
      earnedAt: new Date(row.sticker_earned_at).toISOString(),
      equipped:
        equipped?.pack_key === row.pack_key && equipped.flag_code === row.flag_code,
    }];
  }).sort((left, right) => right.earnedAt.localeCompare(left.earnedAt));
  return {
    serverNow: now.toISOString(),
    stickers,
    trophies: trophyStates.flatMap(({ pack, earned }) =>
      earned ? [{
        packKey: pack.key,
        packSlug: pack.slug,
        packTitle: pack.title,
        flagCount: pack.flagCodes.length,
      }] : [],
    ),
    equipped: stickers.find((sticker) => sticker.equipped) ?? null,
  };
}

export async function equipCollectible(
  sessionId: string,
  collectibleId: string,
  now = new Date(),
) {
  const parsed = collectibleId === "none" ? null : parseStickerId(collectibleId);
  if (collectibleId !== "none" && !parsed) {
    throw new CollectionServiceError(400, "INVALID_COLLECTIBLE", "That Sticker ID is invalid.");
  }
  try {
    await getDatabase().equipSticker(
      sessionId,
      parsed ? { pack_key: parsed.packKey, flag_code: parsed.flagCode } : null,
      now.getTime(),
    );
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      throw new CollectionServiceError(
        403,
        "STICKER_NOT_EARNED",
        "Only a Sticker earned through valid Pack play can be equipped.",
      );
    }
    throw error;
  }
  return getCollectibles(sessionId, now);
}

const DEFAULT_GALLERY_PAGE_SIZE = 12;
const MAX_GALLERY_PAGE_SIZE = 24;
const GALLERY_CURSOR_VERSION = 2;
export const GALLERY_EXPORT_RULES_VERSION = "gallery-export-v1" as const;
export const MAX_GALLERY_EXPORT_ITEMS = 24;
export const MAX_GALLERY_EXPORT_BYTES = 48 * 1024 * 1024;
export const MAX_GALLERY_EXPORT_ITEM_BYTES = 3 * 1024 * 1024;

export interface GalleryQuery {
  visibility?: GalleryVisibility;
  mode?: GameMode;
  country?: string;
  pack?: string;
  minimumScore?: number;
  maximumScore?: number;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

interface GalleryCursorPayload {
  v: 2;
  snapshotAt: number;
  revision: number;
  createdAt: number;
  id: number;
  queryHash: string;
}

function galleryQueryHash(query: GalleryQuery, pageSize: number) {
  return createHash("sha256").update(JSON.stringify({
    visibility: query.visibility ?? "visible",
    mode: query.mode ?? null,
    country: query.country ?? null,
    pack: query.pack ?? null,
    minimumScore: query.minimumScore ?? null,
    maximumScore: query.maximumScore ?? null,
    from: query.from ?? null,
    to: query.to ?? null,
    pageSize,
  })).digest("base64url").slice(0, 16);
}

function cursorSignature(sessionId: string, payload: string) {
  return createHmac("sha256", sessionId).update(`gallery-cursor-v2:${payload}`).digest("base64url");
}

function encodeGalleryCursor(sessionId: string, cursor: GalleryCursorPayload) {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return `${payload}.${cursorSignature(sessionId, payload)}`;
}

function decodeGalleryCursor(sessionId: string, value: string, expectedQueryHash: string) {
  try {
    const [payload, signature, extra] = value.split(".");
    if (!payload || !signature || extra) throw new Error("Malformed cursor");
    const expected = Buffer.from(cursorSignature(sessionId, payload));
    const received = Buffer.from(signature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      throw new Error("Invalid cursor signature");
    }
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<GalleryCursorPayload>;
    if (
      parsed.v !== GALLERY_CURSOR_VERSION ||
      !Number.isSafeInteger(parsed.snapshotAt) || Number(parsed.snapshotAt) < 0 ||
      !Number.isSafeInteger(parsed.revision) || Number(parsed.revision) < 0 ||
      !Number.isSafeInteger(parsed.createdAt) || Number(parsed.createdAt) < 0 ||
      !Number.isSafeInteger(parsed.id) || Number(parsed.id) < 1 ||
      parsed.queryHash !== expectedQueryHash
    ) {
      throw new Error("Invalid cursor payload");
    }
    return parsed as GalleryCursorPayload;
  } catch {
    throw new CollectionServiceError(
      400,
      "INVALID_GALLERY_CURSOR",
      "This Gallery page link is invalid or belongs to different filters. Reload the Gallery.",
    );
  }
}

export async function getGallery(
  sessionId: string,
  query: GalleryQuery = {},
  now = new Date(),
): Promise<GalleryResponse> {
  const pageSize = Math.max(1, Math.min(MAX_GALLERY_PAGE_SIZE, query.limit ?? DEFAULT_GALLERY_PAGE_SIZE));
  const visibility = query.visibility ?? "visible";
  const queryHash = galleryQueryHash(query, pageSize);
  const cursor = query.cursor ? decodeGalleryCursor(sessionId, query.cursor, queryHash) : null;
  const snapshotAt = cursor?.snapshotAt ?? now.getTime();
  let page;
  try {
    page = await getDatabase().getGalleryPage(sessionId, {
      visibility,
      expectedRevision: cursor?.revision,
      mode: query.mode,
      country: query.country,
      pack: query.pack,
      minimumScore: query.minimumScore,
      maximumScore: query.maximumScore,
      from: query.from,
      to: query.to,
      snapshotAt,
      cursorCreatedAt: cursor?.createdAt,
      cursorId: cursor?.id,
      limit: pageSize,
    });
  } catch (error) {
    if (error instanceof DatabaseConflictError && error.message.includes("STALE_GALLERY_CURSOR")) {
      throw new CollectionServiceError(
        409,
        "STALE_GALLERY_CURSOR",
        "Gallery visibility changed while you were browsing. Refresh the Gallery and try again.",
      );
    }
    throw error;
  }
  const items = page.rows.map((row) => {
    const flag = findFlag(row.flag_code);
    const pack = row.pack_key ? findPack(row.pack_key) : null;
    return {
      id: row.id,
      mode: row.mode,
      country: flag?.country ?? row.flag_code.toUpperCase(),
      flagCode: row.flag_code,
      score: row.score,
      grade: row.grade_label,
      dateKey: row.date_key,
      packKey: row.pack_key,
      packTitle: pack?.title ?? null,
      createdAt: new Date(row.created_at).toISOString(),
      hiddenAt:
        row.gallery_hidden_at === null ? null : new Date(row.gallery_hidden_at).toISOString(),
      thumbnailUrl: `/api/v1/gallery/items/${row.id}/thumbnail`,
      drawingUrl: `/api/v1/gallery/items/${row.id}/drawing`,
    };
  });
  const lastItem = page.rows.at(-1);
  return {
    serverNow: now.toISOString(),
    privacy: "private",
    visibility,
    visibilityCounts: page.visibilityCounts,
    total: page.total,
    items,
    pagination: {
      pageSize,
      returned: items.length,
      hasMore: page.hasMore,
      nextCursor: page.hasMore && lastItem
        ? encodeGalleryCursor(sessionId, {
            v: GALLERY_CURSOR_VERSION,
            snapshotAt,
            revision: page.revision,
            createdAt: lastItem.created_at,
            id: lastItem.id,
            queryHash,
          })
        : null,
      snapshotAt: new Date(snapshotAt).toISOString(),
    },
    filters: {
      modes: ["daily", "practice", "pack", "archive"],
      countries: page.countryCodes.map((code) => {
        const flag = findFlag(code);
        return { code, name: flag?.country ?? code.toUpperCase() };
      }).sort((left, right) => left.name.localeCompare(right.name)),
      packs: packCatalog.map((pack) => ({ key: pack.key, title: pack.title })),
    },
  };
}

export async function setGalleryItemVisibility(
  sessionId: string,
  resultId: number,
  hidden: boolean,
  now = new Date(),
): Promise<GalleryVisibilityResponse> {
  try {
    const result = await getDatabase().setGalleryItemVisibility({
      sessionId,
      resultId,
      hidden,
      now: now.getTime(),
    });
    return {
      resultId: result.resultId,
      hidden: result.hiddenAt !== null,
      hiddenAt: result.hiddenAt === null ? null : new Date(result.hiddenAt).toISOString(),
    };
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      throw new CollectionServiceError(
        404,
        "GALLERY_ITEM_NOT_FOUND",
        "That private Gallery item was not found.",
      );
    }
    throw error;
  }
}

export async function exportGallerySelection(
  sessionId: string,
  resultIds: readonly number[],
  now = new Date(),
) {
  const uniqueIds = new Set(resultIds);
  if (
    resultIds.length < 1 ||
    resultIds.length > MAX_GALLERY_EXPORT_ITEMS ||
    uniqueIds.size !== resultIds.length ||
    resultIds.some((resultId) => !Number.isSafeInteger(resultId) || resultId < 1)
  ) {
    throw new CollectionServiceError(
      400,
      "INVALID_GALLERY_EXPORT",
      `Choose between 1 and ${MAX_GALLERY_EXPORT_ITEMS} different Gallery drawings.`,
    );
  }

  let rows;
  try {
    rows = await getDatabase().listGalleryResultsByIds(sessionId, resultIds);
  } catch (error) {
    if (error instanceof DatabaseConflictError) {
      if (error.message.includes("GALLERY_EXPORT_TOO_LARGE")) {
        throw new CollectionServiceError(
          413,
          "GALLERY_EXPORT_TOO_LARGE",
          "That selection is too large to export together. Choose fewer drawings.",
        );
      }
      throw new CollectionServiceError(
        404,
        "GALLERY_EXPORT_NOT_FOUND",
        "One or more selected private Gallery drawings were not found.",
      );
    }
    throw error;
  }
  const rowsById = new Map(rows.map((row) => [row.id, row]));
  if (rowsById.size !== resultIds.length || resultIds.some((resultId) => !rowsById.has(resultId))) {
    throw new CollectionServiceError(
      404,
      "GALLERY_EXPORT_NOT_FOUND",
      "One or more selected private Gallery drawings were not found.",
    );
  }

  const ordered = resultIds.map((resultId, index) => {
    const row = rowsById.get(resultId)!;
    const flag = findFlag(row.flag_code);
    const pack = row.pack_key ? findPack(row.pack_key) : null;
    const fileName = `drawing-${String(index + 1).padStart(2, "0")}-${row.flag_code}-${row.mode}.png`;
    return {
      row,
      fileName,
      drawing: Buffer.from(row.drawing_png_base64, "base64"),
      manifest: {
        fileName,
        country: flag?.country ?? row.flag_code.toUpperCase(),
        flagCode: row.flag_code,
        mode: row.mode,
        score: row.score,
        grade: row.grade_label,
        dateKey: row.date_key,
        packTitle: pack?.title ?? null,
        createdAt: new Date(row.created_at).toISOString(),
        hidden: row.gallery_hidden_at !== null,
      },
    };
  });
  const manifest = Buffer.from(JSON.stringify({
    rulesVersion: GALLERY_EXPORT_RULES_VERSION,
    exportedAt: now.toISOString(),
    itemCount: ordered.length,
    items: ordered.map((item) => item.manifest),
  }, null, 2));
  const uncompressedBytes = manifest.byteLength + ordered.reduce(
    (sum, item) => sum + item.drawing.byteLength,
    0,
  );
  if (
    ordered.some((item) => item.drawing.byteLength > MAX_GALLERY_EXPORT_ITEM_BYTES) ||
    uncompressedBytes > MAX_GALLERY_EXPORT_BYTES
  ) {
    throw new CollectionServiceError(
      413,
      "GALLERY_EXPORT_TOO_LARGE",
      "That selection is too large to export together. Choose fewer drawings.",
    );
  }

  return {
    archive: createStoredZip([
      { name: "manifest.json", data: manifest },
      ...ordered.map((item) => ({ name: item.fileName, data: item.drawing })),
    ], now),
    fileName: `vexle-gallery-${now.toISOString().slice(0, 10)}.zip`,
    itemCount: ordered.length,
    uncompressedBytes,
  };
}

export async function getPrivateDrawing(sessionId: string, resultId: number) {
  const row = await getDatabase().findResultById(resultId);
  if (
    !row ||
    row.session_id !== sessionId ||
    row.mode === "challenge" ||
    row.mode === "bounty"
  ) {
    throw new CollectionServiceError(404, "DRAWING_NOT_FOUND", "That private drawing was not found.");
  }
  return Buffer.from(row.drawing_png_base64, "base64");
}

export async function getPrivateThumbnail(sessionId: string, resultId: number) {
  const drawing = await getPrivateDrawing(sessionId, resultId);
  try {
    return await sharp(drawing, { limitInputPixels: 12_000_000 })
      .resize(480, 288, {
        fit: "contain",
        background: { r: 243, g: 240, b: 232, alpha: 1 },
      })
      .webp({ quality: 78, effort: 4 })
      .toBuffer();
  } catch {
    throw new CollectionServiceError(
      422,
      "THUMBNAIL_UNAVAILABLE",
      "A private preview could not be generated for this drawing. Open the full result instead.",
    );
  }
}

export async function getWorldMap(
  sessionId: string,
  now = new Date(),
): Promise<WorldMapResponse> {
  const [results, collectibles] = await Promise.all([
    getDatabase().listResultsForSession(sessionId),
    getCollectibles(sessionId, now),
  ]);
  const bestByFlag = new Map<string, number>();
  for (const result of results) {
    if (result.mode === "challenge") continue;
    if (!flagCodeMayEnterPublicSurface(result.flag_code, "map")) continue;
    bestByFlag.set(result.flag_code, Math.max(result.score, bestByFlag.get(result.flag_code) ?? 0));
  }
  const entities = worldMapEntities.map((entity) => {
    const bestScore = bestByFlag.get(entity.code) ?? null;
    return {
      code: entity.code,
      name: entity.name,
      playable: entity.playable,
      unlocked: bestScore !== null && bestScore >= MAP_SCORE_THRESHOLD,
      bestScore,
    };
  });
  const unlocked = entities.filter((entity) => entity.unlocked).length;
  return {
    serverNow: now.toISOString(),
    geographyVersion: MAP_GEOGRAPHY_VERSION,
    threshold: MAP_SCORE_THRESHOLD,
    total: WORLD_MAP_ENTITY_COUNT,
    playable: WORLD_MAP_PLAYABLE_COUNT,
    unlocked,
    progressPercent: Math.round((unlocked / WORLD_MAP_ENTITY_COUNT) * 10_000) / 100,
    entities,
    equippedSticker: collectibles.equipped,
  };
}

export async function getMapShare(
  sessionId: string,
  now = new Date(),
): Promise<MapShareResponse> {
  const map = await getWorldMap(sessionId, now);
  if (map.unlocked === 0) {
    throw new CollectionServiceError(
      409,
      "MAP_EMPTY",
      `Score ${MAP_SCORE_THRESHOLD}% or higher in Draw mode to light your first place.`,
    );
  }
  return {
    share: {
      title: "My Vexle World Map",
      text: `I have lit ${map.unlocked} of ${map.total} places on my Vexle World Map.`,
      unlocked: map.unlocked,
      total: map.total,
      progressPercent: map.progressPercent,
      geographyVersion: map.geographyVersion,
    },
  };
}
