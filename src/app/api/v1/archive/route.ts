import { NextResponse } from "next/server";

import {
  ArchiveServiceError,
  getArchiveList,
  type ArchiveBrowseQuery,
} from "@/server/archive-service";
import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { getOrCreateSessionId } from "@/server/session";
import type { ArchiveListResponse } from "@/types/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_QUERY_KEYS = new Set(["q", "month", "status", "cursor", "limit"]);

function privateResponse<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return privateNoStoreNoReferrer(response);
}

function invalidQuery(message = "Archive filters are invalid.") {
  return privateResponse(apiError(400, "INVALID_ARCHIVE_FILTERS", message));
}

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  for (const key of searchParams.keys()) {
    if (!ALLOWED_QUERY_KEYS.has(key) || searchParams.getAll(key).length !== 1) {
      return invalidQuery();
    }
  }
  const rawLimit = searchParams.get("limit");
  if (rawLimit !== null && !/^\d{1,2}$/.test(rawLimit)) {
    return invalidQuery("Archive page size is invalid.");
  }
  const query: ArchiveBrowseQuery = {
    query: searchParams.get("q") ?? undefined,
    month: searchParams.get("month") ?? undefined,
    status: searchParams.get("status") as ArchiveBrowseQuery["status"] ?? undefined,
    cursor: searchParams.get("cursor") ?? undefined,
    limit: rawLimit === null ? undefined : Number(rawLimit),
  };
  if ((query.query?.length ?? 0) > 256 || (query.cursor?.length ?? 0) > 2_048) {
    return invalidQuery();
  }
  try {
    const sessionId = await getOrCreateSessionId();
    return privateResponse(NextResponse.json<ArchiveListResponse>(
      await getArchiveList(sessionId, query),
    ));
  } catch (error) {
    if (error instanceof ArchiveServiceError) {
      return privateResponse(apiError(error.status, error.code, error.message));
    }
    console.error("Archive discovery request failed", error);
    return privateResponse(apiError(500, "ARCHIVE_UNAVAILABLE", "Archive could not be loaded."));
  }
}
