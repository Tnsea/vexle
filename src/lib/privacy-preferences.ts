export const ANALYTICS_CONSENT_STORAGE_KEY = "vexle:analytics-consent-v1";
export const ANALYTICS_CONSENT_EVENT = "vexle:analytics-consent";
export const PRIVACY_PREFERENCES_OPEN_EVENT = "vexle:privacy-preferences-open";

export type AnalyticsConsent = "granted" | "denied";

export function parseAnalyticsConsent(value: unknown): AnalyticsConsent | null {
  return value === "granted" || value === "denied" ? value : null;
}
