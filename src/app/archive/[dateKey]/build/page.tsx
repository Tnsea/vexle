import type { Metadata } from "next";
import Link from "next/link";

import { ArchiveBuildMode } from "@/components/ArchiveBuildMode";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Historical Classic Build | Vexle Archive",
  description: "Build an unlocked historical Vexle Daily without affecting Growth or current competition.",
  alternates: { canonical: null },
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function ArchiveBuildPage({
  params,
}: {
  params: Promise<{ dateKey: string }>;
}) {
  const { dateKey } = await params;
  return (
    <>
      <SiteHeader active="archive" />
      <main id="main-content" className="archive-play-shell archive-build-shell">
        <nav className="breadcrumbs pack-breadcrumbs" aria-label="Breadcrumb">
          <ul>
            <li><Link href="/archive/">Archive</Link></li>
            <li><Link href={`/archive/${encodeURIComponent(dateKey)}/`}>{dateKey}</Link></li>
            <li><span aria-current="page">Build</span></li>
          </ul>
        </nav>
        <ArchiveBuildMode dateKey={dateKey} />
      </main>
      <SiteFooter />
    </>
  );
}
