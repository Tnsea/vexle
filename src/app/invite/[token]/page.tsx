import type { Metadata } from "next";

import { FriendInviteLanding } from "@/components/FriendInviteLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Private Friend Invite · Vexle",
  description: "Accept a private Vexle Friend Invite and keep shared Challenge activity together.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface FriendInvitePageProps {
  params: Promise<{ token: string }>;
}

export default async function FriendInvitePage({ params }: FriendInvitePageProps) {
  const { token } = await params;

  return (
    <>
      <SiteHeader />
      <main className="friend-invite-page-shell" id="main-content">
        <FriendInviteLanding key={token} token={token} />
      </main>
      <SiteFooter />
    </>
  );
}
