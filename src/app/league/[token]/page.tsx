import type { Metadata } from "next";

import { PrivateLeagueInviteLanding } from "@/components/PrivateLeagueInviteLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private League Invite — Vexle",
  description: "Open a private Vexle League invitation.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface LeagueInvitePageProps { params: Promise<{ token: string }> }

export default async function LeagueInvitePage({ params }: LeagueInvitePageProps) {
  const { token } = await params;
  return (
    <>
      <SiteHeader />
      <main id="main-content">
        <PrivateLeagueInviteLanding key={token} token={token} />
      </main>
      <SiteFooter />
    </>
  );
}
