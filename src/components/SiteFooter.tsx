import Link from "next/link";

import { PrivacyChoicesButton } from "@/components/PrivacyPreferences";
import { currentCommunityLinks } from "@/lib/community";
import { ADVANCED_SURFACES_ENABLED } from "@/lib/release-scope";

const featuredDirectories = [
  {
    name: "DailyPings",
    href: "https://dailypings.com",
    image: "/assets/badges/dailypings.svg",
    width: 179,
    height: 32,
  },
  {
    name: "Neeed Directory",
    href: "https://neeed.directory",
    image: "/assets/badges/neeed.svg",
    width: 139,
    height: 44,
  },
  {
    name: "LaunchBuff",
    href: "https://launchbuff.com",
    image: "/assets/badges/launchbuff.svg",
    width: 256,
    height: 80,
  },
  {
    name: "MarketingDB",
    href: "https://marketingdb.live",
    image: "https://marketingdb.live/badge.svg",
    width: 190,
    height: 44,
  },
  {
    name: "SaaSTool",
    href: "https://saastool.site/item/vexle-vexlenet",
    image: "https://saastool.site/badges/saastool-light.svg",
    width: 180,
    height: 54,
  },
  {
    name: "Findly.tools",
    href: "https://findly.tools/vexle-1?utm_source=vexle-1",
    image: "https://findly.tools/badges/findly-tools-badge-light.svg",
    width: 175,
    height: 55,
  },
] as const;

export function SiteFooter() {
  const communityLinks = currentCommunityLinks();

  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link href="/">Vexle</Link>
          <p>Draw the world from memory, one flag at a time.</p>
        </div>
        <nav className="footer-nav" aria-label="footer">
          <Link href="/">Play</Link>
          <Link href="/flags">Flag Drawing</Link>
          <Link href="/learn">Flag Learning</Link>
          <Link href="/flag-drawing-website">Drawing Website</Link>
          {ADVANCED_SURFACES_ENABLED && (
            <>
              <Link href="/party/">Party Games</Link>
              <Link href="/packs/">Packs</Link>
              <Link href="/events/">Events</Link>
              <Link href="/bounties/">Daily Bounties</Link>
              <Link href="/growth/">Growth</Link>
              <Link href="/archive/">Archive</Link>
              <Link href="/map/">Map</Link>
              <Link href="/gallery/">Gallery</Link>
              <Link href="/stats/">Stats</Link>
            </>
          )}
          <Link href="/#daily-ranking">Ranking</Link>
          <Link href="/account/">Account</Link>
          <Link href="/changelog">Changelog</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/about">About</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/terms">Terms</Link>
          <PrivacyChoicesButton />
        </nav>
      </div>
      {communityLinks.length > 0 ? (
        <div className="footer-meta footer footer-vertical border-t border-neutral-content/15 py-5 sm:footer-horizontal">
          <nav className="w-full" aria-labelledby="official-community-title">
            <h2 id="official-community-title" className="footer-title mb-3 text-xs tracking-[0.16em] text-neutral-content/60">
              Official community
            </h2>
            <div className="flex flex-wrap gap-4">
              {communityLinks.map((link) => (
                <a
                  className="link inline-flex min-h-11 items-center"
                  href={link.href}
                  key={link.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                >
                  {link.label}
                </a>
              ))}
            </div>
          </nav>
        </div>
      ) : null}
      <div className="footer-meta footer footer-vertical border-y border-neutral-content/15 py-5 sm:footer-horizontal">
        <nav className="w-full" aria-labelledby="featured-directories-title">
          <h2
            id="featured-directories-title"
            className="footer-title mb-3 text-xs tracking-[0.16em] text-neutral-content/60"
          >
            Featured on
          </h2>
          <div className="flex flex-wrap items-center gap-3">
            {featuredDirectories.map((directory) => (
              <a
                key={directory.name}
                className="link inline-flex min-h-11 items-center opacity-80 transition-opacity hover:opacity-100"
                href={directory.href}
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                aria-label={`Featured on ${directory.name}`}
              >
                <img
                  className="h-10 w-auto max-w-48 object-contain"
                  src={directory.image}
                  width={directory.width}
                  height={directory.height}
                  alt={`Featured on ${directory.name}`}
                  loading="lazy"
                />
              </a>
            ))}
          </div>
        </nav>
      </div>
      <div className="footer-meta">
        <span>© 2026 Vexle</span>
        <span>Daily puzzle · No account required</span>
      </div>
    </footer>
  );
}
