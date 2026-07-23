"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { analyticsPagePath } from "@/lib/analytics";
import {
  ANALYTICS_CONSENT_EVENT,
  ANALYTICS_CONSENT_STORAGE_KEY,
  type AnalyticsConsent,
  parseAnalyticsConsent,
  PRIVACY_PREFERENCES_OPEN_EVENT,
} from "@/lib/privacy-preferences";

function dispatchAnalyticsConsent(consent: AnalyticsConsent) {
  window.dispatchEvent(new CustomEvent(ANALYTICS_CONSENT_EVENT, { detail: consent }));
}

export function PrivacyPreferences() {
  const pathname = usePathname();
  const safePath = analyticsPagePath(pathname);
  const [consent, setConsent] = useState<AnalyticsConsent | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    let storedConsent: AnalyticsConsent | null = null;
    try {
      storedConsent = parseAnalyticsConsent(window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY));
    } catch {
      storedConsent = null;
    }
    setConsent(storedConsent);
    setOpen(storedConsent === null);
    setLoaded(true);

    const openPreferences = () => setOpen(true);
    window.addEventListener(PRIVACY_PREFERENCES_OPEN_EVENT, openPreferences);
    return () => window.removeEventListener(PRIVACY_PREFERENCES_OPEN_EVENT, openPreferences);
  }, []);

  function saveConsent(nextConsent: AnalyticsConsent) {
    try {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, nextConsent);
    } catch {
      // Keep the in-memory decision for this tab when browser storage is unavailable.
    }
    setConsent(nextConsent);
    setOpen(false);
    dispatchAnalyticsConsent(nextConsent);
  }

  if (!loaded || safePath === null || (!open && consent !== null)) return null;

  return (
    <div className="toast toast-bottom toast-center z-50 w-full max-w-2xl px-4 pb-4">
      <div
        className="alert alert-vertical border border-base-content/25 bg-base-100 shadow-lg sm:alert-horizontal"
        role="dialog"
        aria-labelledby="privacy-preferences-title"
        aria-describedby="privacy-preferences-description"
      >
        <div className="min-w-0 flex-1">
          <h2 id="privacy-preferences-title" className="font-bold">Privacy choices</h2>
          <p id="privacy-preferences-description" className="mt-1 text-sm text-base-content/75">
            Optional Google Analytics stays off until you allow it. Vexle does not currently load advertising.
            Read the{" "}
            <Link className="link" href="/privacy">privacy policy</Link>.
          </p>
        </div>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <button className="btn btn-outline btn-sm" type="button" onClick={() => saveConsent("denied")}>
            Decline
          </button>
          <button className="btn btn-sm" type="button" onClick={() => saveConsent("granted")}>
            Allow analytics
          </button>
        </div>
      </div>
    </div>
  );
}

export function PrivacyChoicesButton() {
  return (
    <button
      className="link cursor-pointer"
      type="button"
      onClick={() => window.dispatchEvent(new Event(PRIVACY_PREFERENCES_OPEN_EVENT))}
    >
      Privacy choices
    </button>
  );
}
