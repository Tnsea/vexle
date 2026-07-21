import type { Metadata } from "next";
import Link from "next/link";

import { EventDirectory } from "@/components/EventDirectory";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { getEventList } from "@/server/event-service";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Vexle Live Events - Temporary Flag Pack Collections",
  description:
    "Explore current, upcoming, and past Vexle flag Events with public UTC schedules and temporary access to selected Growth Packs.",
  alternates: { canonical: `${SITE_URL}/events/` },
  openGraph: {
    title: "Vexle Live Events",
    description: "Explore public Vexle Event schedules and time-limited flag Pack collections.",
    url: `${SITE_URL}/events/`,
    type: "website",
  },
};

export default function EventsPage() {
  const initial = getEventList(new Date());
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Live Events", path: "/events/" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="packs" />
      <main className="packs-shell" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Live Events</span>
        </nav>
        <header className="packs-hero">
          <p>Public UTC calendar</p>
          <h1>Live Events open a Growth Pack for a limited time.</h1>
          <div>
            <p>
              Preview upcoming collections, play while the server marks an Event live, and revisit every finished Event at its permanent URL.
            </p>
            <span>No sign-up · no purchase · ordinary Pack progress only</span>
          </div>
        </header>
        <EventDirectory initial={initial} />
      </main>
      <SiteFooter />
    </>
  );
}
