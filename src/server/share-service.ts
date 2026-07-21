import { createHmac, timingSafeEqual } from "node:crypto";

import { flagCodeMayEnterPublicSurface } from "@/lib/flag-assets/publication-gates";
import { findFlag } from "@/lib/flag-catalog";
import { findPack } from "@/lib/packs";
import { getDatabase, type ResultRow } from "@/server/db";
import { getStats } from "@/server/game-service";
import type {
  CreateResultShareResponse,
  PublicResultShareResponse,
} from "@/types/api";

const SHARE_TOKEN_VERSION = 1;
const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1_000;
const DEVELOPMENT_SHARE_SECRET = "vexle-local-share-secret-change-before-production";

interface ShareTokenPayload {
  v: number;
  r: number;
  e: number;
  s: number;
}

export class ShareServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function assertResultMayBeShared(flagCode: string, readingPublicLink = false) {
  if (flagCodeMayEnterPublicSurface(flagCode, "sharing")) return;
  throw new ShareServiceError(
    404,
    readingPublicLink ? "SHARE_NOT_FOUND" : "RESULT_NOT_FOUND",
    readingPublicLink
      ? "This shared result is no longer available."
      : "That result is not available to share.",
  );
}

function shareSecret() {
  const configured = process.env.VEXLE_SHARE_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_SHARE_SECRET;
  }
  throw new ShareServiceError(
    503,
    "SHARING_NOT_CONFIGURED",
    "Result sharing is not configured on this server.",
  );
}

function encodePayload(payload: ShareTokenPayload) {
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
}

function sign(encodedPayload: string) {
  return createHmac("sha256", shareSecret()).update(encodedPayload).digest("base64url");
}

function createShareToken(resultId: number, streak: number, now: Date) {
  const expiresAt = new Date(now.getTime() + SHARE_TTL_MS);
  const encodedPayload = encodePayload({
    v: SHARE_TOKEN_VERSION,
    r: resultId,
    e: Math.floor(expiresAt.getTime() / 1_000),
    s: Math.max(0, Math.floor(streak)),
  });
  return {
    token: `${encodedPayload}.${sign(encodedPayload)}`,
    expiresAt,
  };
}

function readShareToken(token: string, now: Date): ShareTokenPayload {
  const [encodedPayload, providedSignature, extra] = token.split(".");
  if (!encodedPayload || !providedSignature || extra) {
    throw new ShareServiceError(404, "SHARE_NOT_FOUND", "This result link is invalid or expired.");
  }

  const expectedSignature = sign(encodedPayload);
  const expectedBuffer = Buffer.from(expectedSignature);
  const providedBuffer = Buffer.from(providedSignature);
  if (
    expectedBuffer.length !== providedBuffer.length ||
    !timingSafeEqual(expectedBuffer, providedBuffer)
  ) {
    throw new ShareServiceError(404, "SHARE_NOT_FOUND", "This result link is invalid or expired.");
  }

  let payload: Partial<ShareTokenPayload>;
  try {
    payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8")) as Partial<ShareTokenPayload>;
  } catch {
    throw new ShareServiceError(404, "SHARE_NOT_FOUND", "This result link is invalid or expired.");
  }

  if (
    payload.v !== SHARE_TOKEN_VERSION ||
    !Number.isSafeInteger(payload.r) ||
    !Number.isSafeInteger(payload.e) ||
    !Number.isSafeInteger(payload.s) ||
    (payload.r ?? 0) < 1 ||
    (payload.e ?? 0) * 1_000 <= now.getTime() ||
    (payload.s ?? -1) < 0
  ) {
    throw new ShareServiceError(404, "SHARE_NOT_FOUND", "This result link is invalid or expired.");
  }

  return payload as ShareTokenPayload;
}

function dailyResetAt(row: ResultRow) {
  if (!row.date_key) return 0;
  return Date.parse(`${row.date_key}T00:00:00.000Z`) + 24 * 60 * 60 * 1_000;
}

function shareCopy(row: ResultRow, streak: number) {
  const flag = findFlag(row.flag_code);
  const isDaily = row.mode === "daily";
  const isPack = row.mode === "pack";
  const isArchive = row.mode === "archive";
  const pack = row.pack_key ? findPack(row.pack_key) : null;
  const title = isDaily
    ? "My Vexle daily result"
    : isPack
      ? `My ${pack?.title ?? "Vexle Pack"} result`
      : isArchive
        ? `My Vexle Archive result · ${row.date_key}`
      : `My ${flag?.country ?? "flag"} practice result`;
  const identity = isDaily
    ? `Vexle Daily · ${row.date_key}`
    : isPack
      ? `Vexle Pack · ${pack?.title ?? "Collection"} · ${flag?.country ?? "Flag"}`
      : isArchive
        ? `Vexle Archive · ${row.date_key} · ${flag?.country ?? "Flag"}`
      : `Vexle Practice · ${flag?.country ?? "Flag"}`;
  const streakCopy = isDaily ? ` · ${streak}-day streak` : "";
  const spoilerCopy = isDaily ? "\nNo spoilers until the daily reset." : "";
  return {
    title,
    text: `${identity}\n${row.score}% · Grade ${row.grade_label}${streakCopy}${spoilerCopy}\nCan you beat it?`,
  };
}

export async function createResultShare(
  sessionId: string,
  resultId: number,
  publicOrigin: string,
  now = new Date(),
): Promise<CreateResultShareResponse> {
  const row = await getDatabase().findResultById(resultId);
  if (!row || row.session_id !== sessionId) {
    throw new ShareServiceError(404, "RESULT_NOT_FOUND", "That result is not available to share.");
  }
  if (row.mode === "challenge" || row.mode === "bounty") {
    throw new ShareServiceError(
      404,
      "RESULT_NOT_FOUND",
      "This private drawing is not available to share.",
    );
  }
  assertResultMayBeShared(row.flag_code);

  const stats = await getStats(sessionId, now);
  const equipped = await getDatabase().getEquippedSticker(sessionId);
  const { token, expiresAt } = createShareToken(row.id, stats.streak, now);
  const copy = shareCopy(row, stats.streak);
  const sticker = equipped ? findFlag(equipped.flag_code) : null;
  return {
    share: {
      ...copy,
      text: sticker ? `${copy.text}\nEquipped Sticker: ${sticker.country}` : copy.text,
      url: new URL(`/share/${token}`, publicOrigin).toString(),
      expiresAt: expiresAt.toISOString(),
    },
  };
}

export async function getPublicResultShare(
  token: string,
  now = new Date(),
): Promise<PublicResultShareResponse> {
  const payload = readShareToken(token, now);
  const row = await getDatabase().findResultById(payload.r);
  if (!row || row.mode === "challenge" || row.mode === "bounty") {
    throw new ShareServiceError(404, "SHARE_NOT_FOUND", "This shared result is no longer available.");
  }
  assertResultMayBeShared(row.flag_code, true);

  const spoilerHidden = row.mode === "daily" && now.getTime() < dailyResetAt(row);
  const flag = findFlag(row.flag_code);
  const equipped = await getDatabase().getEquippedSticker(row.session_id);
  const sticker = equipped ? findFlag(equipped.flag_code) : null;
  return {
    share: {
      mode: row.mode,
      score: row.score,
      grade: row.grade_label,
      country: spoilerHidden ? null : (flag?.country ?? row.flag_code.toUpperCase()),
      dateKey: row.date_key,
      spoilerHidden,
      drawingDataUrl: spoilerHidden ? null : `data:image/png;base64,${row.drawing_png_base64}`,
      createdAt: new Date(row.created_at).toISOString(),
      expiresAt: new Date(payload.e * 1_000).toISOString(),
      streak: payload.s,
      sticker: sticker ? { flagCode: sticker.code, country: sticker.country } : null,
    },
  };
}
