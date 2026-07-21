import type { Metadata } from "next";

import { PartyLanding } from "@/components/PartyLanding";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";

export const metadata: Metadata = {
  title: "Party Flag Games — Draw, Recall & Spy | Vexle",
  description:
    "Create a private Vexle Party room for Draw, Recall, or four-player Spy flag games without publishing drawings or ballots.",
  alternates: { canonical: "/party/" },
  openGraph: {
    title: "Party Flag Games — Draw, Recall & Spy | Vexle",
    description: "Play private flag Draw, Recall, or four-player Spy games with friends.",
    type: "website",
    url: "/party/",
  },
};

export default function PartyPage() {
  return (
    <>
      <SiteHeader active="party" />
      <main className="party-page-shell" id="main-content">
        <PartyLanding />
      </main>
      <SiteFooter />
    </>
  );
}
