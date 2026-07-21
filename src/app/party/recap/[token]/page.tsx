import type { Metadata } from "next";

import { PartyRecapLanding } from "@/components/PartyRecapLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Party Recap — Vexle",
  description: "Open a consented, unindexed Vexle Party recap.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface PartyRecapPageProps {
  params: Promise<{ token: string }>;
}

export default async function PartyRecapPage({ params }: PartyRecapPageProps) {
  const { token } = await params;
  return (
    <>
      <SiteHeader active="party" />
      <main className="party-private-page-shell" id="main-content">
        <PartyRecapLanding key={token} token={token} />
      </main>
      <SiteFooter />
    </>
  );
}
