import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PrivacyPreferences } from "@/components/PrivacyPreferences";
import { SiteAnalytics } from "@/components/SiteAnalytics";
import { adSensePublisherIdentityFromEnvironment } from "@/lib/adsense";
import { SITE_URL } from "@/lib/site";

import "./globals.css";

const adSensePublisher = adSensePublisherIdentityFromEnvironment(process.env);

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Vexle – Daily Flag Drawing Game, No Sign Up",
  description:
    "Vexle is a daily flag drawing game with no sign up required: draw a flag from memory, reveal the official answer, and compare your sketch in a quick geography challenge.",
  alternates: { canonical: "/" },
  icons: {
    icon: [
      { url: "/seo/favicon.svg", type: "image/svg+xml" },
      { url: "/seo/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    shortcut: "/seo/favicon.svg",
    apple: [{ url: "/seo/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  manifest: "/seo/site.webmanifest",
  openGraph: {
    title: "Vexle – Daily Flag Drawing Game, No Sign Up",
    description:
      "Vexle is a daily flag drawing game with no sign up required: draw a flag from memory, reveal the official answer, and compare your sketch in a quick geography challenge.",
    type: "website",
    url: "/",
    siteName: "Vexle",
    locale: "en_US",
    images: [{ url: "/seo/og-image.svg", alt: "Vexle daily flag drawing game preview" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Vexle – Daily Flag Drawing Game, No Sign Up",
    description:
      "Vexle is a daily flag drawing game with no sign up required: draw a flag from memory, reveal the official answer, and compare your sketch in a quick geography challenge.",
    images: ["/seo/og-image.svg"],
  },
  robots: { index: true, follow: true },
  ...(adSensePublisher
    ? { other: { "google-adsense-account": adSensePublisher.accountId } }
    : {}),
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  const configuredAnalyticsId = process.env.VEXLE_GA_ID?.trim() ?? "";
  const analyticsId = /^G-[A-Z0-9]+$/.test(configuredAnalyticsId)
    ? configuredAnalyticsId
    : null;

  return (
    <html lang="en" data-theme="vexle" data-scroll-behavior="smooth">
      <body>
        <SiteAnalytics measurementId={analyticsId} />
        <PrivacyPreferences />
        {children}
      </body>
    </html>
  );
}
