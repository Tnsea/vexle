"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

import { analyticsPagePath } from "@/lib/analytics";

interface SiteAnalyticsProps {
  measurementId: string | null;
}

export function SiteAnalytics({ measurementId }: SiteAnalyticsProps) {
  const pathname = usePathname();
  const safePath = analyticsPagePath(pathname);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!measurementId) return;
    const analyticsWindow = window as unknown as Record<string, unknown>;
    const analyticsAllowed = safePath !== null;
    analyticsWindow[`ga-disable-${measurementId}`] = !analyticsAllowed;

    if (typeof analyticsWindow.gtag === "function") {
      (analyticsWindow.gtag as (...args: unknown[]) => void)("consent", "update", {
        analytics_storage: analyticsAllowed ? "granted" : "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
    }

    if (!ready || !analyticsAllowed || typeof analyticsWindow.gtag !== "function") return;
    (analyticsWindow.gtag as (...args: unknown[]) => void)("event", "page_view", {
      page_path: safePath,
      page_location: `${window.location.origin}${safePath}`,
    });
  }, [measurementId, ready, safePath]);

  if (!measurementId || safePath === null) return null;

  return (
    <>
      <Script id="vexle-google-analytics-bootstrap" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('consent', 'default', {
            analytics_storage: 'granted',
            ad_storage: 'denied',
            ad_user_data: 'denied',
            ad_personalization: 'denied'
          });
          gtag('js', new Date());
          gtag('config', ${JSON.stringify(measurementId)}, { send_page_view: false });
        `}
      </Script>
      <Script
        id="vexle-google-analytics"
        src={`https://www.googletagmanager.com/gtag/js?id=${measurementId}`}
        strategy="afterInteractive"
        onReady={() => setReady(true)}
      />
    </>
  );
}
