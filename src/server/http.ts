import { NextResponse } from "next/server";

import type { ApiErrorResponse } from "@/types/api";

export function apiError(status: number, code: string, message: string) {
  return NextResponse.json<ApiErrorResponse>({ error: { code, message } }, { status });
}

export function rejectCrossOriginMutation(request: Request) {
  const origin = request.headers.get("origin");
  if (!origin) return null;
  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const requestHost = forwardedHost || request.headers.get("host") || new URL(request.url).host;
  try {
    return new URL(origin).host === requestHost
      ? null
      : apiError(403, "ORIGIN_NOT_ALLOWED", "Cross-origin requests are not allowed.");
  } catch {
    return apiError(403, "ORIGIN_NOT_ALLOWED", "Cross-origin requests are not allowed.");
  }
}
