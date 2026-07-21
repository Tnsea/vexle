import { NextResponse } from "next/server";

import type { ApiErrorResponse } from "@/types/api";

export type BoundedJsonResult =
  | { ok: true; value: unknown }
  | { ok: false; reason: "invalid_json" | "payload_too_large" };

/**
 * Read JSON through a hard byte ceiling even when Content-Length is omitted or
 * the request uses chunked transfer encoding. This keeps validation limits
 * ahead of JSON parsing and object allocation.
 */
export async function readBoundedJson(
  request: Request,
  maxBytes: number,
): Promise<BoundedJsonResult> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
    throw new TypeError("maxBytes must be a positive safe integer.");
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    if (!/^\d+$/.test(declaredLength) || Number(declaredLength) > maxBytes) {
      return { ok: false, reason: "payload_too_large" };
    }
  }

  const reader = request.body?.getReader();
  if (!reader) return { ok: false, reason: "invalid_json" };
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        return { ok: false, reason: "payload_too_large" };
      }
      chunks.push(value);
    }
  } catch {
    return { ok: false, reason: "invalid_json" };
  }

  const payload = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    payload.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(payload);
    return { ok: true, value: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}

export function apiError(status: number, code: string, message: string) {
  return NextResponse.json<ApiErrorResponse>({ error: { code, message } }, { status });
}

export function privateNoStore<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "private, no-store");
  const vary = response.headers.get("Vary");
  const variesByCookie = vary
    ?.split(",")
    .some((value) => value.trim().toLowerCase() === "cookie");
  if (!variesByCookie) {
    response.headers.set("Vary", vary ? `${vary}, Cookie` : "Cookie");
  }
  return response;
}

export function privateNoStoreNoReferrer<ResponseType extends Response>(response: ResponseType) {
  privateNoStore(response);
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}

export function publicNoStoreNoReferrer<ResponseType extends Response>(response: ResponseType) {
  response.headers.set("Cache-Control", "public, no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  const vary = response.headers.get("Vary");
  if (vary) {
    const values = vary
      .split(",")
      .map((value) => value.trim())
      .filter((value) => value && value.toLowerCase() !== "cookie");
    if (values.length > 0) response.headers.set("Vary", values.join(", "));
    else response.headers.delete("Vary");
  }
  return response;
}

export function rejectCrossOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  try {
    return new URL(origin).origin === requestOrigin(request)
      ? null
      : apiError(403, "ORIGIN_NOT_ALLOWED", "Cross-origin requests are not allowed.");
  } catch {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "Cross-origin requests are not allowed.");
  }
}

export function requireSameOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) {
    return apiError(403, "ORIGIN_REQUIRED", "A same-origin request is required.");
  }
  return rejectCrossOriginMutation(request);
}

export function requestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host") || requestUrl.host;
  const forwardedProtocol = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwardedProtocol === "http" || forwardedProtocol === "https"
    ? forwardedProtocol
    : requestUrl.protocol.slice(0, -1);

  try {
    return new URL(`${protocol}://${host}`).origin;
  } catch {
    return requestUrl.origin;
  }
}
