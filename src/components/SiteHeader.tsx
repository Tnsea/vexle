import Image from "next/image";
import Link from "next/link";

export interface SiteHeaderProps {
  active?: "play" | "flags" | "website" | "about" | "privacy" | "terms";
}

export function SiteHeader({ active = "play" }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <nav className="primary-nav" aria-label="primary">
        <Link className="brand-link" href="/">
          <Image
            className="brand-mark"
            src="/seo/favicon.svg"
            alt=""
            width={20}
            height={20}
            aria-hidden="true"
          />
          <span>Vexle</span>
        </Link>

        <div className="nav-links">
          <Link
            className={`nav-play${active === "play" ? " nav-active" : ""}`}
            href="/"
            aria-current={active === "play" ? "page" : undefined}
          >
            Play
          </Link>
          <Link
            className={active === "flags" || active === "website" ? "nav-active" : undefined}
            href="/flags/"
            aria-current={active === "flags" ? "page" : undefined}
          >
            Flags
          </Link>
          <Link
            className={active === "about" ? "nav-active" : undefined}
            href="/about/"
            aria-current={active === "about" ? "page" : undefined}
          >
            About
          </Link>
          <Link
            className={active === "privacy" ? "nav-active" : undefined}
            href="/privacy/"
            aria-current={active === "privacy" ? "page" : undefined}
          >
            Privacy
          </Link>
          <Link
            className={active === "terms" ? "nav-active" : undefined}
            href="/terms/"
            aria-current={active === "terms" ? "page" : undefined}
          >
            Terms
          </Link>
        </div>
      </nav>
    </header>
  );
}
