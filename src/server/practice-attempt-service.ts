import { createHash, createHmac, timingSafeEqual } from "node:crypto";

import { findFlag } from "@/lib/flag-catalog";
import {
  resolveFlagModel,
  type CanonicalAssetHash,
  type FlagModelVersion,
} from "@/lib/flag-model";
import {
  DatabaseValidationError,
  getDatabase,
} from "@/server/db";
import type { PracticeAttemptTimelineResponse } from "@/types/api";

const DEFAULT_PAGE_SIZE = 8;
const MAX_PAGE_SIZE = 24;
const CURSOR_VERSION = 1;
const DEVELOPMENT_CURSOR_SECRET =
  "vexle-local-practice-history-secret-change-before-production";

export interface PracticeAttemptQuery {
  country?: string;
  cursor?: string;
  limit?: number;
}

interface PracticeAttemptCursorPayload {
  v: 1;
  snapshotAt: number;
  createdAt: number;
  id: number;
  queryHash: string;
}

export class PracticeAttemptServiceError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

function cursorSecret() {
  const configured = process.env.VEXLE_PRACTICE_HISTORY_SECRET;
  if (configured && configured.length >= 32) return configured;
  if (process.env.NODE_ENV !== "production" || process.env.VEXLE_USE_MEMORY_DB === "1") {
    return DEVELOPMENT_CURSOR_SECRET;
  }
  throw new PracticeAttemptServiceError(
    503,
    "PRACTICE_HISTORY_NOT_CONFIGURED",
    "Private Practice history is not configured on this server.",
  );
}

function queryHash(country: string | undefined, pageSize: number) {
  return createHash("sha256")
    .update(JSON.stringify({ country: country ?? null, pageSize }))
    .digest("base64url")
    .slice(0, 18);
}

function signature(ownerSessionId: string, payload: string) {
  return createHmac("sha256", cursorSecret())
    .update(`practice-attempt-cursor-v1:${ownerSessionId}:${payload}`)
    .digest("base64url");
}

function encodeCursor(ownerSessionId: string, cursor: PracticeAttemptCursorPayload) {
  const payload = Buffer.from(JSON.stringify(cursor)).toString("base64url");
  return `${payload}.${signature(ownerSessionId, payload)}`;
}

function invalidCursor(): never {
  throw new PracticeAttemptServiceError(
    400,
    "INVALID_PRACTICE_ATTEMPT_CURSOR",
    "This private Practice history page is invalid or belongs to a different view. Reload the timeline.",
  );
}

function decodeCursor(
  ownerSessionId: string,
  value: string,
  expectedQueryHash: string,
  now: Date,
) {
  try {
    const [payload, providedSignature, extra] = value.split(".");
    if (!payload || !providedSignature || extra) invalidCursor();
    const expected = Buffer.from(signature(ownerSessionId, payload));
    const received = Buffer.from(providedSignature);
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
      invalidCursor();
    }
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<PracticeAttemptCursorPayload>;
    if (
      parsed.v !== CURSOR_VERSION ||
      !Number.isSafeInteger(parsed.snapshotAt) ||
      Number(parsed.snapshotAt) < 0 ||
      Number(parsed.snapshotAt) > now.getTime() + 5_000 ||
      !Number.isSafeInteger(parsed.createdAt) ||
      Number(parsed.createdAt) < 0 ||
      Number(parsed.createdAt) > Number(parsed.snapshotAt) ||
      !Number.isSafeInteger(parsed.id) ||
      Number(parsed.id) < 1 ||
      parsed.queryHash !== expectedQueryHash
    ) {
      invalidCursor();
    }
    return parsed as PracticeAttemptCursorPayload;
  } catch (error) {
    if (error instanceof PracticeAttemptServiceError) throw error;
    invalidCursor();
  }
}

function validCountry(country: string | undefined) {
  if (country === undefined) return undefined;
  if (!/^[a-z]{2}$/.test(country) || !findFlag(country)) {
    throw new PracticeAttemptServiceError(
      400,
      "INVALID_PRACTICE_ATTEMPT_FILTERS",
      "The private Practice history filter is invalid.",
    );
  }
  return country;
}

export async function getPracticeAttemptTimeline(
  sessionId: string,
  query: PracticeAttemptQuery = {},
  now = new Date(),
): Promise<PracticeAttemptTimelineResponse> {
  const country = validCountry(query.country);
  const pageSize = Math.max(
    1,
    Math.min(MAX_PAGE_SIZE, query.limit ?? DEFAULT_PAGE_SIZE),
  );
  const database = getDatabase();
  const ownerSessionId = await database.resolveSessionId(sessionId);
  const expectedQueryHash = queryHash(country, pageSize);
  const cursor = query.cursor
    ? decodeCursor(ownerSessionId, query.cursor, expectedQueryHash, now)
    : null;
  const snapshotAt = cursor?.snapshotAt ?? now.getTime();
  let page;
  try {
    page = await database.getPracticeAttemptPage(ownerSessionId, {
      country,
      snapshotAt,
      cursorCreatedAt: cursor?.createdAt,
      cursorId: cursor?.id,
      limit: pageSize,
    });
  } catch (error) {
    if (
      error instanceof DatabaseValidationError &&
      error.message.includes("INVALID_PRACTICE_ATTEMPT_CURSOR")
    ) {
      invalidCursor();
    }
    throw error;
  }

  const items = page.rows.map((row) => {
    const flag = findFlag(row.flag_code);
    if (
      !flag ||
      !Number.isSafeInteger(row.id) ||
      row.id < 1 ||
      !Number.isInteger(row.score) ||
      row.score < 0 ||
      row.score > 100 ||
      !Number.isSafeInteger(row.created_at) ||
      row.created_at < 0 ||
      row.created_at > snapshotAt
    ) {
      throw new PracticeAttemptServiceError(
        500,
        "INVALID_PRACTICE_ATTEMPT",
        "A saved Practice attempt could not be verified.",
      );
    }
    const flagModelVersion = (row.flag_model_version ?? null) as FlagModelVersion | null;
    const canonicalAssetHash = (row.canonical_asset_hash ?? null) as CanonicalAssetHash | null;
    const referenceExact = Boolean(resolveFlagModel(
      row.flag_code,
      flagModelVersion,
      canonicalAssetHash,
    ));
    return {
      id: row.id,
      flagCode: row.flag_code,
      country: flag.country,
      score: row.score,
      grade: row.grade_label,
      gradeConfigVersion: row.grade_config_version,
      algorithmVersion: row.algorithm_version,
      flagModelVersion,
      canonicalAssetHash,
      scoreBreakdown: row.score_breakdown,
      drawingTimelineAvailable: row.drawing_timeline_available,
      referenceExact,
      createdAt: new Date(row.created_at).toISOString(),
      thumbnailUrl: `/api/v1/gallery/items/${row.id}/thumbnail`,
    };
  });
  const lastRow = page.rows.at(-1);
  if (page.hasMore && !lastRow) {
    throw new PracticeAttemptServiceError(
      500,
      "INVALID_PRACTICE_ATTEMPT_PAGE",
      "The private Practice history page could not be verified.",
    );
  }

  return {
    serverNow: now.toISOString(),
    privacy: "private",
    activeCountry: country ?? null,
    items,
    pagination: {
      pageSize,
      returned: items.length,
      total: page.total,
      hasMore: page.hasMore,
      nextCursor: page.hasMore && lastRow
        ? encodeCursor(ownerSessionId, {
            v: CURSOR_VERSION,
            snapshotAt,
            createdAt: lastRow.created_at,
            id: lastRow.id,
            queryHash: expectedQueryHash,
          })
        : null,
      snapshotAt: new Date(snapshotAt).toISOString(),
    },
    filters: {
      countries: page.countryCodes.flatMap((code) => {
        const flag = findFlag(code);
        return flag ? [{ code, name: flag.country }] : [];
      }).sort((left, right) => left.name.localeCompare(right.name)),
    },
  };
}
