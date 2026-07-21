import type { Metadata } from "next";

import { PartyInviteLanding } from "@/components/PartyInviteLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Party Flag Game — Vexle",
  description: "Open a private Vexle Party Draw, Recall, or Spy invitation.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface PartyInvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function PartyInvitePage({ params }: PartyInvitePageProps) {
  const { token } = await params;
  return (
    <>
      <SiteHeader active="party" />
      <main className="party-private-page-shell" id="main-content">
        <PartyInviteLanding key={token} token={token} />
      </main>
      <SiteFooter />
    </>
  );
}
