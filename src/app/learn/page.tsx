import type { Metadata } from "next";
import Link from "next/link";

import { FlagLearningArticle } from "@/components/FlagLearningArticle";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  colourFacets,
  structureFacets,
} from "@/content/flag-learning.server";
import {
  flagLearningArticles,
  flagLearningHub,
} from "@/content/flag-learning";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: flagLearningHub.title,
  description: flagLearningHub.description,
  alternates: { canonical: `${SITE_URL}/learn` },
  openGraph: {
    title: flagLearningHub.title,
    description: flagLearningHub.description,
    url: `${SITE_URL}/learn`,
    type: "website",
    images: [{ url: "/seo/og-image.svg", alt: flagLearningHub.h1 }],
  },
  twitter: {
    card: "summary_large_image",
    title: flagLearningHub.title,
    description: flagLearningHub.description,
    images: ["/seo/og-image.svg"],
  },
};

function FacetSection({
  id,
  title,
  intro,
  facets,
}: {
  id: string;
  title: string;
  intro: string;
  facets: typeof colourFacets | typeof structureFacets;
}) {
  return (
    <section className="border-t border-base-content/20 py-10 sm:py-14" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="font-serif text-3xl sm:text-4xl">{title}</h2>
      <p className="mt-4 max-w-3xl leading-7 text-base-content/75">{intro}</p>
      <div className="mt-7 grid gap-4 lg:grid-cols-2">
        {facets.map((facet) => (
          <article key={facet.id} id={facet.id} className="card card-border bg-base-100 shadow-none">
            <div className="card-body gap-4 p-5 sm:p-6">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="card-title font-serif text-2xl">{facet.name}</h3>
                  <span className="badge badge-outline">{facet.countries.length} guides</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-base-content/70">{facet.description}</p>
              </div>
              <ul className="flex flex-wrap gap-2" aria-label={`${facet.name} country guides`}>
                {facet.countries.map((country) => (
                  <li key={country.slug}>
                    <Link className="btn btn-ghost btn-sm border border-base-content/15" href={`/flags/${country.slug}`}>
                      {country.country}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function FlagLearningHubPage() {
  const structuredData = createSchemaGraph([
    {
      "@type": "CollectionPage",
      "@id": `${SITE_URL}/learn#webpage`,
      name: flagLearningHub.h1,
      description: flagLearningHub.description,
      url: `${SITE_URL}/learn`,
      inLanguage: "en-US",
      dateModified: flagLearningHub.reviewedAt,
      isPartOf: { "@id": `${SITE_URL}/#website` },
      hasPart: flagLearningArticles.map((article) => ({
        "@type": "Article",
        name: article.h1,
        url: `${SITE_URL}/learn/${article.slug}`,
      })),
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Learning", path: "/learn" },
    ]),
  ]);

  const browseSections = (
    <>
      <section className="border-t border-base-content/20 py-10 sm:py-14" aria-labelledby="deep-guides-title">
        <h2 id="deep-guides-title" className="font-serif text-3xl sm:text-4xl">
          Deep Comparison Guides
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-base-content/75">
          These long-form lessons turn recurring country-page observations into complete comparison
          systems. Each guide is independently structured, source-linked, and designed to end with
          a drawing exercise rather than passive recognition.
        </p>
        <div className="mt-7 grid gap-4 lg:grid-cols-3">
          {flagLearningArticles.map((article) => (
            <Link
              key={article.slug}
              className="card card-border bg-base-100 shadow-none transition-colors hover:bg-base-200"
              href={`/learn/${article.slug}`}
            >
              <div className="card-body gap-3 p-6">
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-base-content/55">
                  {article.eyebrow}
                </p>
                <h3 className="card-title font-serif text-2xl">{article.h1}</h3>
                <p className="text-sm leading-6 text-base-content/70">{article.description}</p>
                <div className="card-actions mt-auto pt-2">
                  <span className="btn btn-outline btn-sm">Read the guide</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <FacetSection
        id="colour-browser"
        title="Browse Flags by Colour"
        intro="Colour groups are intentionally overlapping: a flag belongs in every family present in its reviewed model. Use colour to narrow the field, then open a country guide to verify construction, shade context, history, and proportions."
        facets={colourFacets}
      />
      <FacetSection
        id="shape-browser"
        title="Browse Flags by Shape and Construction"
        intro="Structure groups describe the dominant drawing problem rather than forcing every national design into one exclusive label. Complex flags may appear in both a band family and an emblem family because both decisions matter on the canvas."
        facets={structureFacets}
      />
    </>
  );

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="flags" />
      <main id="main-content" className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-16">
        <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb">
          <ul>
            <li><Link href="/">Home</Link></li>
            <li aria-current="page">Flag Learning</li>
          </ul>
        </nav>
        <FlagLearningArticle page={flagLearningHub} beforeRelated={browseSections} />
      </main>
      <SiteFooter />
    </>
  );
}
