import { NextResponse } from "next/server";

import { apiError, privateNoStoreNoReferrer } from "@/server/http";
import { PartyServiceError } from "@/server/party-service";

export function partyPrivate<ResponseType extends Response>(response: ResponseType) {
  privateNoStoreNoReferrer(response);
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

export function partyError(status: number, code: string, message: string) {
  return partyPrivate(apiError(status, code, message));
}

export function partyServiceFailure(error: unknown, fallback: string) {
  if (error instanceof PartyServiceError) {
    return partyError(error.status, error.code, error.message);
  }
  return partyError(500, "INTERNAL_ERROR", fallback);
}

export function partyJsonRequired(request: Request) {
  return request.headers.get("content-type")?.toLowerCase().startsWith("application/json")
    ? null
    : partyError(415, "JSON_REQUIRED", "The request must use application/json.");
}

export function partyJson<ResponseBody>(body: ResponseBody, status = 200) {
  return partyPrivate(NextResponse.json(body, { status }));
}

export function partyPublic<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  response.headers.delete("Set-Cookie");
  return response;
}
