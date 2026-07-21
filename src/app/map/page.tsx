import type { Metadata } from "next";
import Link from "next/link";

import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WorldMapExperience } from "@/components/WorldMapExperience";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Vexle World Map - Light Countries by Drawing Flags",
  description:
    "Explore a 247-place Vexle World Map. Score 85% or higher in a verified flag Draw game to light each playable country or territory.",
  alternates: { canonical: `${SITE_URL}/map/` },
};

export default function MapPage() {
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "World Map", path: "/map/" },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="map" />
      <main className="collection-page" id="main-content">
        <nav className="pack-breadcrumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">World Map</span>
        </nav>
        <header className="collection-hero">
          <p>Draw the world, one flag at a time</p>
          <h1>Your Vexle World Map</h1>
          <p>
            Every verified Draw score of 85% or higher lights that place. Daily, Practice,
            Pack Draw, and Archive Draw all count; Recall, Build, Party, sharing, and profile
            actions do not.
          </p>
        </header>
        <WorldMapExperience />
        <section className="collection-explainer" aria-labelledby="map-rules-title">
          <div><p>One durable rule</p><h2 id="map-rules-title">Progress comes from drawing</h2></div>
          <div className="collection-explainer-grid">
            <article><span>01</span><h3>Choose a Draw mode</h3><p>Play today’s flag, practise, draw inside a Pack, or revisit an unlocked Archive day.</p></article>
            <article><span>02</span><h3>Reach 85%</h3><p>Your best server-verified score becomes the record for that map entity.</p></article>
            <article><span>03</span><h3>Keep the light</h3><p>Later attempts cannot reduce progress. A Vexle account unifies lights across browsers.</p></article>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
