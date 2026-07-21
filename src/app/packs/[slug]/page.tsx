import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { JsonLd } from "@/components/JsonLd";
import { PackDetailClient } from "@/components/PackDetailClient";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { findPack, packCatalog, packCountries, packTemplateIds } from "@/lib/packs";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

interface PackPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return packCatalog.map((pack) => ({ slug: pack.slug }));
}

export async function generateMetadata({ params }: PackPageProps): Promise<Metadata> {
  const { slug } = await params;
  const pack = findPack(slug);
  if (!pack) return {};
  const url = `${SITE_URL}/packs/${pack.slug}/`;
  return {
    title: `${pack.title} Flag Pack - Draw, Recall and Build | Vexle`,
    description: `${pack.shortDescription} Play ${pack.flagCodes.length} flags in Draw, Recall, and Build and earn Stickers at 85%.`,
    alternates: { canonical: url },
    openGraph: {
      title: `${pack.title} | Vexle Flag Packs`,
      description: pack.shortDescription,
      url,
      type: "website",
    },
  };
}

export default async function PackPage({ params }: PackPageProps) {
  const { slug } = await params;
  const pack = findPack(slug);
  if (!pack) notFound();
  const countries = packCountries(pack);
  const structuredData = createSchemaGraph([
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Packs", path: "/packs/" },
      { name: pack.title, path: `/packs/${pack.slug}/` },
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
          <Link href="/packs/">Packs</Link>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{pack.title}</span>
        </nav>
        <header className="pack-detail-hero" data-accent={pack.accent}>
          <div>
            <p>{pack.accessType === "open" ? "Open Pack" : "Growth Collection"}</p>
            <h1>{pack.title}</h1>
          </div>
          <div>
            <p>{pack.story}</p>
            <span className="pack-detail-coverage">
              {countries.length} flags · {packTemplateIds(pack).length} shared Build/Recall structures
            </span>
            <ul aria-label={`${pack.title} included countries`}>
              {countries.map((flag) => <li key={flag.code}>{flag.country}</li>)}
            </ul>
          </div>
        </header>
        <section className="pack-rules" aria-label="Pack rules">
          <div><span>01</span><strong>Choose a mode</strong><p>Freehand Draw, flash Recall, or six-attempt Build.</p></div>
          <div><span>02</span><strong>Reach 85%</strong><p>Your best server score earns that flag’s Sticker.</p></div>
          <div><span>03</span><strong>Complete the book</strong><p>Every Sticker finishes the Pack Trophy.</p></div>
        </section>
        <PackDetailClient slug={pack.slug} title={pack.title} />
      </main>
      <SiteFooter />
    </>
  );
}
