import type { Metadata } from "next";
import Link from "next/link";

import { FlagGame } from "@/components/FlagGame";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Historical Daily | Vexle Archive",
  description: "Play or review an unlocked historical Vexle Daily flag drawing.",
  robots: { index: false, follow: false },
};

export default async function ArchiveDailyPage({
  params,
}: {
  params: Promise<{ dateKey: string }>;
}) {
  const { dateKey } = await params;
  return (
    <>
      <SiteHeader active="archive" />
      <main id="main-content" className="archive-play-shell">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/archive/">Archive</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{dateKey}</span>
        </nav>
        <FlagGame archive={{ dateKey }} />
      </main>
      <SiteFooter />
    </>
  );
}
