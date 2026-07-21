import type { Metadata } from "next";

import { PublicProfileLanding } from "@/components/PublicProfileLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Public Vexle Profile",
  description: "Open a user-published aggregate Vexle progress Profile.",
  robots: { index: false, follow: false, nocache: true },
  alternates: { canonical: null },
  referrer: "no-referrer",
};

interface PublicProfilePageProps {
  params: Promise<{ profileKey: string }>;
}

export default async function PublicProfilePage({ params }: PublicProfilePageProps) {
  const { profileKey } = await params;
  return (
    <>
      <SiteHeader />
      <main className="public-profile-page-shell" id="main-content">
        <PublicProfileLanding key={profileKey} profileKey={profileKey} />
      </main>
      <SiteFooter />
    </>
  );
}
