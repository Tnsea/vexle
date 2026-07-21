import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { PackLibrary } from "@/components/PackLibrary";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  packCatalog,
  packCountries,
  packTemplateFamilies,
  packTemplateIds,
} from "@/lib/packs";
import { PRACTICE_FLAG_CODES_V1 } from "@/lib/flag-catalog";
import { FLAG_TEMPLATE_SET_V1_IDS } from "@/lib/flag-templates";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";
import { getEventList } from "@/server/event-service";
import type { PackListResponse, PackSummary } from "@/types/api";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Vexle Flag Packs - Free Draw, Recall and Build Collections",
  description:
    "Explore free Vexle flag Packs, search by country, collect 85% Stickers, and unlock Growth Packs by playing Draw, Recall, and Build.",
  alternates: { canonical: `${SITE_URL}/packs/` },
  openGraph: {
    title: "Vexle Flag Packs",
    description: "Play themed flag collections and earn Stickers through free play.",
    url: `${SITE_URL}/packs/`,
    type: "website",
  },
};

export default function PacksPage() {
  const serverNow = new Date();
  const eventList = getEventList(serverNow);
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Packs", path: "/packs/" },
    ]),
  ]);
  const packs: PackSummary[] = packCatalog.map((pack) => {
    const packEvents = eventList.events.filter((event) => event.pack.key === pack.key);
    const selectedEvent = packEvents.find((event) => event.phase === "live")
      ?? packEvents.find((event) => event.phase === "upcoming")
      ?? packEvents.filter((event) => event.phase === "ended").at(-1)
      ?? null;
    const event = selectedEvent
      ? {
          key: selectedEvent.key,
          slug: selectedEvent.slug,
          title: selectedEvent.title,
          teaser: selectedEvent.teaser,
          phase: selectedEvent.phase,
          startsAt: selectedEvent.startsAt,
          endsAt: selectedEvent.endsAt,
        }
      : null;

    return {
      key: pack.key,
      slug: pack.slug,
      title: pack.title,
      shortDescription: pack.shortDescription,
      story: pack.story,
      accent: pack.accent,
      accessType: pack.accessType,
      accessStatus: pack.accessType === "open" ? "open" : event?.phase === "live" ? "event" : "locked",
      flagCount: pack.flagCodes.length,
      structureCount: packTemplateIds(pack).length,
      structureFamilies: packTemplateFamilies(pack),
      countries: packCountries(pack).map((flag) => flag.country),
      contentVersion: pack.contentVersion,
      accessEndsAt: null,
      event,
      progress: {
        packKey: pack.key,
        flagCount: pack.flagCodes.length,
        playedCount: 0,
        stickerCount: 0,
        completionPercent: 0,
        trophyEarned: false,
        legacyTrophyEarned: false,
        nextPosition: 1,
        latestStickerEarned: false,
        latestTrophyEarned: false,
      },
    };
  });
  const initial: PackListResponse = {
    serverNow: eventList.serverNow,
    packs,
    sections: [
      { key: "event", title: "Live Events", packs: packs.filter((pack) => pack.event?.phase === "live") },
      { key: "open", title: "Open Packs", packs: packs.filter((pack) => pack.accessType === "open") },
      { key: "upcoming", title: "Coming Soon", packs: packs.filter((pack) => pack.event?.phase === "upcoming") },
      {
        key: "growth",
        title: "Growth Collection",
        packs: packs.filter((pack) => pack.accessType === "growth" && (!pack.event || pack.event.phase === "ended")),
      },
    ],
  };
  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="packs" />
      <main className="packs-shell" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">Flag Packs</span>
        </nav>
        <header className="packs-hero">
          <p>Draw · Recall · Build</p>
          <h1>Flag Packs turn practice into a collection.</h1>
          <div>
            <p>
              Search themed collections, play every flag in three memory modes, and score 85% or
              above to add its Sticker to your book.
            </p>
            <span>
              {FLAG_TEMPLATE_SET_V1_IDS.length} shared structures · {PRACTICE_FLAG_CODES_V1.length} complete gameplay flag models ·{" "}
              {packCatalog.filter((pack) => pack.accessType === "open").length} open Packs
            </span>
            <p className="mt-4">
              Prefer an open country selector? Start with{" "}
              <Link className="link font-bold" href="/flags">practice flag drawing</Link>.
            </p>
          </div>
        </header>
        <PackLibrary initial={initial} />
      </main>
      <SiteFooter />
    </>
  );
}
