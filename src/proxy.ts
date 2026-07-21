import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import {
  isAdvancedSurfacePath,
  isAlwaysDisabledSurfacePath,
} from "@/lib/release-scope";

function unavailable(request: NextRequest) {
  const headers = {
    "Cache-Control": "private, no-store",
    "Referrer-Policy": "no-referrer",
    "Vary": "Cookie",
    "X-Robots-Tag": "noindex, nofollow, noarchive, nosnippet",
  };
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json(
      { error: { code: "NOT_FOUND", message: "Not found." } },
      { status: 404, headers },
    );
  }
  return new NextResponse("Not found.", {
    status: 404,
    headers: { ...headers, "Content-Type": "text/plain; charset=utf-8" },
  });
}

export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (isAlwaysDisabledSurfacePath(pathname)) return unavailable(request);
  if (
    process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES === "0" &&
    isAdvancedSurfacePath(pathname)
  ) {
    return unavailable(request);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/archive/:path*",
    "/bounties/:path*",
    "/challenge/:path*",
    "/events/:path*",
    "/gallery/:path*",
    "/growth/:path*",
    "/invite/:path*",
    "/league/:path*",
    "/map/:path*",
    "/ops/:path*",
    "/packs/:path*",
    "/party/:path*",
    "/profile/:path*",
    "/rankings/:path*",
    "/share/:path*",
    "/stats/:path*",
    "/api/v1/account/merge-anonymous/:path*",
    "/api/v1/account/merge-preview/:path*",
    "/api/v1/account/oauth/:path*",
    "/api/v1/account/recovery/:path*",
    "/api/v1/activity/:path*",
    "/api/v1/archive/:path*",
    "/api/v1/bounties/:path*",
    "/api/v1/build/:path*",
    "/api/v1/challenges/:path*",
    "/api/v1/collectibles/:path*",
    "/api/v1/events/:path*",
    "/api/v1/friend-invites/:path*",
    "/api/v1/gallery/:path*",
    "/api/v1/growth/:path*",
    "/api/v1/leagues/:path*",
    "/api/v1/map/:path*",
    "/api/v1/ops/:path*",
    "/api/v1/packs/:path*",
    "/api/v1/party/:path*",
    "/api/v1/practice/attempts/:path*",
    "/api/v1/profiles/:path*",
    "/api/v1/rankings/recall/:path*",
    "/api/v1/recall/:path*",
    "/api/v1/shares/:path*",
    "/api/v1/social-safety/:path*",
    "/api/v1/stats/:path*",
  ],
};
