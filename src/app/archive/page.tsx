import type { Metadata } from "next";

import { ArchiveLibrary } from "@/components/ArchiveLibrary";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Your Vexle Archive - Recover Historical Daily Flags",
  description:
    "Browse historical Vexle Daily dates by month, search countries already unlocked in this browser, and recover one with a play-earned Archive Key.",
  robots: { index: false, follow: false },
};

export default function ArchivePage() {
  return (
    <>
      <SiteHeader active="archive" />
      <main className="archive-shell" id="main-content">
        <header className="archive-hero">
          <div>
            <p>Play-earned access / this browser</p>
            <h1>Return to a Daily you missed.</h1>
          </div>
          <div>
            <p>Every five valid plays earns one Archive Key. Choose a historical date, unlock it once, and keep the result in your Gallery-ready history.</p>
            <span>Play-earned · No expiry · No Daily ranking changes</span>
          </div>
        </header>
        <ArchiveLibrary />
      </main>
      <SiteFooter />
    </>
  );
}
