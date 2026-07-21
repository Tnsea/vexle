import type { Metadata } from "next";
import Link from "next/link";

import { ArchiveRecallMode } from "@/components/ArchiveRecallMode";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Historical Recall | Vexle Archive",
  description: "Recall an unlocked historical Vexle Daily without affecting Daily streaks or rankings.",
  alternates: { canonical: null },
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function ArchiveRecallPage({
  params,
}: {
  params: Promise<{ dateKey: string }>;
}) {
  const { dateKey } = await params;
  return (
    <>
      <SiteHeader active="archive" />
      <main id="main-content" className="archive-play-shell archive-recall-shell">
        <nav className="breadcrumbs pack-breadcrumbs" aria-label="Breadcrumb">
          <ul>
            <li><Link href="/archive/">Archive</Link></li>
            <li><Link href={`/archive/${encodeURIComponent(dateKey)}/`}>{dateKey}</Link></li>
            <li><span aria-current="page">Recall</span></li>
          </ul>
        </nav>
        <ArchiveRecallMode dateKey={dateKey} />
      </main>
      <SiteFooter />
    </>
  );
}
