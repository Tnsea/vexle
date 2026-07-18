import type { Metadata } from "next";
import type { ReactNode } from "react";

import { SITE_URL } from "@/lib/site";

import "./globals.css";

const GOOGLE_ANALYTICS_ID = "G-WRX89X8LF1";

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
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="en" data-theme="vexle">
      <head>
        <script
          async
          src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_ANALYTICS_ID}`}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());
              gtag('config', '${GOOGLE_ANALYTICS_ID}');
            `,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
