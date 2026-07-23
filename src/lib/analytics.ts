import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  parseAnalyticsConsent,
} from "@/lib/privacy-preferences";

export function analyticsPagePath(pathname: string): string | null {
  const safePath = pathname.split(/[?#]/, 1)[0] || "/";
  if (safePath === "/ops" || safePath.startsWith("/ops/")) return null;
  if (safePath === "/account" || safePath.startsWith("/account/")) return null;
  if (safePath === "/share" || safePath.startsWith("/share/")) return null;
  if (safePath === "/challenge" || safePath.startsWith("/challenge/")) return null;
  if (safePath === "/invite" || safePath.startsWith("/invite/")) return null;
  if (safePath === "/league" || safePath.startsWith("/league/")) return null;
  if (safePath === "/profile" || safePath.startsWith("/profile/")) return null;
  if (safePath === "/archive" || safePath.startsWith("/archive/")) return null;
  if (safePath === "/gallery" || safePath.startsWith("/gallery/")) return null;
  if (safePath === "/growth" || safePath.startsWith("/growth/")) return null;
  if (safePath === "/map" || safePath.startsWith("/map/")) return null;
  if (safePath === "/stats" || safePath.startsWith("/stats/")) return null;
  if (safePath !== "/party" && safePath !== "/party/" && safePath.startsWith("/party/")) return null;
  return safePath.startsWith("/") ? safePath : `/${safePath}`;
}

export const COUNTRY_PRACTICE_ANALYTICS_EVENTS = [
  "country_practice_start",
  "country_practice_submit",
  "country_practice_result",
  "country_practice_retry",
  "country_practice_continue",
] as const;

export type CountryPracticeAnalyticsEvent =
  (typeof COUNTRY_PRACTICE_ANALYTICS_EVENTS)[number];
export type CountryPracticeDestination =
  | "same-country"
  | "daily"
  | "all-flags"
  | "related-country";

export function trackCountryPracticeEvent(
  event: CountryPracticeAnalyticsEvent,
  input: { flagCode: string; destinationCategory?: CountryPracticeDestination },
) {
  if (typeof window === "undefined" || !/^[a-z]{2}$/.test(input.flagCode)) return;
  try {
    if (parseAnalyticsConsent(window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)) !== "granted") return;
  } catch {
    return;
  }
  const analyticsWindow = window as unknown as Record<string, unknown>;
  if (typeof analyticsWindow.gtag !== "function") return;
  const params: Record<string, string> = { flag_code: input.flagCode };
  if (input.destinationCategory) {
    params.destination_category = input.destinationCategory;
  }
  (analyticsWindow.gtag as (...args: unknown[]) => void)("event", event, params);
}
