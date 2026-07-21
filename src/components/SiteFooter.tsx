import Link from "next/link";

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
  return (
    <footer className="site-footer">
      <div className="footer-main">
        <div className="footer-brand">
          <Link href="/">Vexle</Link>
          <p>Draw the world from memory, one flag at a time.</p>
        </div>
        <nav className="footer-nav" aria-label="footer">
          <Link href="/">Play</Link>
          <Link href="/flags/">Flag Drawing</Link>
          <Link href="/flag-drawing-website/">Drawing Website</Link>
          <Link href="/about/">About</Link>
          <Link href="/privacy/">Privacy</Link>
          <Link href="/terms/">Terms</Link>
        </nav>
      </div>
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
                rel="noopener"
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
