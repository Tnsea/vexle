import Link from "next/link";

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
          <Link href="/about/">About</Link>
          <Link href="/privacy/">Privacy</Link>
          <Link href="/terms/">Terms</Link>
        </nav>
      </div>
      <div className="footer-meta">
        <span>© 2026 Vexle</span>
        <span>Daily puzzle · No account required</span>
      </div>
    </footer>
  );
}
