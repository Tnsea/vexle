export const ADVANCED_SURFACES_ENABLED =
  process.env.NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES !== "0";

const ADVANCED_PAGE_PREFIXES = [
  "/archive",
  "/bounties",
  "/challenge",
  "/events",
  "/gallery",
  "/growth",
  "/invite",
  "/league",
  "/map",
  "/ops",
  "/packs",
  "/party",
  "/profile",
  "/rankings/recall",
  "/share",
  "/stats",
] as const;

const ADVANCED_API_PREFIXES = [
  "/api/v1/account/merge-anonymous",
  "/api/v1/account/merge-preview",
  "/api/v1/account/recovery",
  "/api/v1/activity",
  "/api/v1/archive",
  "/api/v1/bounties",
  "/api/v1/build",
  "/api/v1/challenges",
  "/api/v1/collectibles",
  "/api/v1/events",
  "/api/v1/friend-invites",
  "/api/v1/gallery",
  "/api/v1/growth",
  "/api/v1/leagues",
  "/api/v1/map",
  "/api/v1/ops",
  "/api/v1/packs",
  "/api/v1/party",
  "/api/v1/practice/attempts",
  "/api/v1/profiles",
  "/api/v1/rankings/recall",
  "/api/v1/recall",
  "/api/v1/shares",
  "/api/v1/social-safety",
  "/api/v1/stats",
] as const;

const ALWAYS_DISABLED_PREFIXES = [
  "/rankings/daily",
  "/api/v1/account/oauth",
] as const;

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isAdvancedSurfacePath(pathname: string) {
  return [...ADVANCED_PAGE_PREFIXES, ...ADVANCED_API_PREFIXES]
    .some((prefix) => matchesPrefix(pathname, prefix));
}

export function isAlwaysDisabledSurfacePath(pathname: string) {
  return ALWAYS_DISABLED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}
