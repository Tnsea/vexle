import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { EventDetailClient } from "@/components/EventDetailClient";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { findLiveEventBySlug, liveEventManifest } from "@/lib/events";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { getLiveEventBySlug } from "@/server/event-service";

interface EventPageProps {
  params: Promise<{ slug: string }>;
}

export const revalidate = 60;

export function generateStaticParams() {
  return liveEventManifest.map((event) => ({ slug: event.slug }));
}

export async function generateMetadata({ params }: EventPageProps): Promise<Metadata> {
  const { slug } = await params;
  const event = findLiveEventBySlug(slug);
  if (!event) return {};
  const url = `${SITE_URL}/events/${event.slug}/`;
  return {
    title: `${event.title} - Vexle Flag Event`,
    description: event.teaser,
    alternates: { canonical: url },
    openGraph: {
      title: `${event.title} | Vexle Live Events`,
      description: event.teaser,
      url,
      type: "website",
    },
  };
}

export default async function EventPage({ params }: EventPageProps) {
  const { slug } = await params;
  const serverNow = new Date();
  const event = getLiveEventBySlug(slug, serverNow);
  if (!event) notFound();

  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Live Events", path: "/events/" },
      { name: event.title, path: `/events/${event.slug}/` },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="packs" />
      <main className="pack-detail-shell" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href="/events/">Events</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{event.title}</span>
        </nav>

        <header className="pack-detail-hero" data-accent={event.pack.accent}>
          <div>
            <p>Vexle Event · {event.phase === "live" ? "Live" : event.phase === "upcoming" ? "Coming soon" : "History"}</p>
            <h1>{event.title}</h1>
          </div>
          <div>
            <p>{event.description}</p>
            <span className="pack-detail-coverage">
              {event.pack.flagCount} flags · {event.pack.title} · {event.rulesVersion}
            </span>
            <ul aria-label={`${event.pack.title} included countries`}>
              {event.pack.countries.map((country) => <li key={country}>{country}</li>)}
            </ul>
          </div>
        </header>

        <EventDetailClient initial={event} initialServerNow={serverNow.toISOString()} />
      </main>
      <SiteFooter />
    </>
  );
}
