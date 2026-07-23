import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FlagGame } from "@/components/FlagGame";
import { FlagConstructionLesson } from "@/components/FlagConstructionLesson";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  countryFlagPageIsAccessible,
  countryFlagPageIsPublic,
  findCountryFlagPage,
  publishedCountryFlagPages,
} from "@/content/country-flags/index.server";
import { flagLearningArticles } from "@/content/flag-learning";
import {
  findFlagByCountrySlug,
  flagCatalog,
  flagCountrySlug,
  type FlagCatalogEntry,
} from "@/lib/flag-catalog";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return flagCatalog.map((flag) => ({ country: flagCountrySlug(flag.country) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ country: string }>;
}): Promise<Metadata> {
  const slug = (await params).country;
  const flag = findFlagByCountrySlug(slug);
  if (!flag) notFound();
  const page = findCountryFlagPage(slug);
  const canonical = `${SITE_URL}/flags/${slug}`;
  if (!page || !countryFlagPageIsAccessible(page)) {
    const title = `${flag.country} Flag Drawing Practice | Vexle`;
    const description = `Draw the ${flag.country} flag from memory in Vexle, reveal the reviewed reference, compare your accuracy score, and retry the same country free in your browser.`;
    return {
      title,
      description,
      alternates: { canonical },
      robots: {
        index: false,
        follow: false,
        googleBot: { index: false, follow: false },
      },
      openGraph: {
        title,
        description,
        url: canonical,
        type: "website",
        images: [{ url: "/seo/og-image.svg", alt: `Draw the ${flag.country} flag from memory in Vexle` }],
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images: ["/seo/og-image.svg"],
      },
    };
  }
  const isPublic = countryFlagPageIsPublic(page);
  return {
    title: page.metadata.title,
    description: page.metadata.description,
    alternates: { canonical },
    robots: isPublic
      ? { index: true, follow: true }
      : { index: false, follow: false, googleBot: { index: false, follow: false } },
    openGraph: {
      title: page.metadata.ogTitle,
      description: page.metadata.ogDescription,
      url: canonical,
      type: "website",
      images: [{ url: "/seo/og-image.svg", alt: `Draw the ${page.country} flag from memory in Vexle` }],
    },
    twitter: {
      card: "summary_large_image",
      title: page.metadata.ogTitle,
      description: page.metadata.ogDescription,
      images: ["/seo/og-image.svg"],
    },
  };
}

const sectionClass = "border-t border-base-content/20 py-10 sm:py-14";

function GenericCountryFlagPage({
  flag,
  slug,
}: {
  flag: FlagCatalogEntry;
  slug: string;
}) {
  const canonicalPath = `/flags/${slug}`;
  const structuredData = createSchemaGraph([
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}${canonicalPath}#webpage`,
      name: `${flag.country} flag drawing practice`,
      description: `Draw the ${flag.country} flag from memory and compare the result.`,
      url: `${SITE_URL}${canonicalPath}`,
      inLanguage: "en-US",
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}${canonicalPath}#practice`,
      name: `${flag.country} flag drawing practice`,
      url: `${SITE_URL}${canonicalPath}`,
      applicationCategory: "GameApplication",
      operatingSystem: "Web Browser",
      browserRequirements: "Requires a modern browser with Canvas support.",
      isAccessibleForFree: true,
      description: `Draw the ${flag.country} national flag from memory and compare the result.`,
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Drawing", path: "/flags" },
      { name: flag.country, path: canonicalPath },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="flags" />
      <main id="main-content" className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-16">
        <article data-editorial={`country-flag-${flag.code}`}>
          <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb">
            <ul>
              <li><Link href="/">Home</Link></li>
              <li><Link href="/flags">Flag Drawing</Link></li>
              <li aria-current="page">{flag.country}</li>
            </ul>
          </nav>

          <header className="hero min-h-0 border border-base-content bg-base-100">
            <div className="hero-content block w-full max-w-none px-5 py-8 sm:px-10 sm:py-12">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">
                Country flag practice · Reviewed model
              </p>
              <h1 className="mt-3 max-w-4xl font-serif text-[2.45rem] leading-[0.98] sm:text-6xl">
                Draw the {flag.country} Flag From Memory
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-base-content/75 sm:text-lg sm:leading-8">
                Rebuild the {flag.country} flag without seeing the reference, then reveal the reviewed
                model, compare your accuracy score, and retry the same country while the pattern is fresh.
              </p>
            </div>
          </header>

          <section id="country-practice" className="py-10 sm:py-14" aria-labelledby="country-practice-title">
            <div className="mb-6 max-w-3xl">
              <h2 id="country-practice-title" className="font-serif text-3xl sm:text-4xl">
                Start the {flag.country} Flag Practice
              </h2>
              <p className="mt-4 leading-7 text-base-content/75">
                The canvas stays locked to {flag.country}. The answer remains hidden until submission,
                so the round measures visual recall instead of copying.
              </p>
            </div>
            <div className="alert alert-info alert-soft mb-5" role="note">
              <span>The reviewed reference stays hidden until you submit. Vexle scores on its shared 300×180 normalized canvas.</span>
            </div>
            <FlagGame
              practice={{
                initialFlagCode: flag.code,
                focused: true,
                lockedFlagCode: flag.code,
                countryPage: { slug, country: flag.country, related: [] },
              }}
            />
          </section>

          <section className="card card-border bg-base-200 shadow-none" aria-labelledby="generic-country-next-title">
            <div className="card-body gap-4 p-6 sm:p-9">
              <h2 id="generic-country-next-title" className="card-title font-serif text-3xl">
                Keep Practising Country Flags
              </h2>
              <p className="max-w-3xl leading-7 text-base-content/75">
                Retry {flag.country} after reviewing the comparison, or return to the complete flag
                drawing collection for another country.
              </p>
              <div className="card-actions">
                <a className="btn btn-primary min-h-11" href="#country-practice">Return to {flag.country} practice</a>
                <Link className="btn btn-outline min-h-11" href="/flags">Browse all flags</Link>
              </div>
            </div>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}

export default async function CountryFlagPage({
  params,
}: {
  params: Promise<{ country: string }>;
}) {
  const slug = (await params).country;
  const flag = findFlagByCountrySlug(slug);
  if (!flag) notFound();
  const page = findCountryFlagPage(slug);
  if (!page || !countryFlagPageIsAccessible(page)) {
    return <GenericCountryFlagPage flag={flag} slug={slug} />;
  }

  const canonicalPath = `/flags/${page.slug}`;
  const related = page.relatedSlugs.flatMap((slug) => {
    const relatedPage = publishedCountryFlagPages.find((candidate) => candidate.slug === slug);
    return relatedPage ? [{ slug, country: relatedPage.country }] : [];
  });
  const learningGuide = flagLearningArticles.find((article) =>
    article.relatedFlagSlugs.includes(page.slug),
  );
  const structuredData = createSchemaGraph([
    {
      "@type": "WebPage",
      "@id": `${SITE_URL}${canonicalPath}#webpage`,
      name: page.metadata.title,
      description: page.metadata.description,
      url: `${SITE_URL}${canonicalPath}`,
      inLanguage: "en-US",
      dateModified: page.reviewedAt,
      isPartOf: { "@id": `${SITE_URL}/#website` },
    },
    {
      "@type": "WebApplication",
      "@id": `${SITE_URL}${canonicalPath}#practice`,
      name: `${page.country} flag drawing practice`,
      url: `${SITE_URL}${canonicalPath}`,
      applicationCategory: "GameApplication",
      operatingSystem: "Web Browser",
      browserRequirements: "Requires a modern browser with Canvas support.",
      isAccessibleForFree: true,
      description: `Draw the ${page.country} national flag from memory and compare the result.`,
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Drawing", path: "/flags" },
      { name: page.country, path: canonicalPath },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="flags" />
      <main id="main-content" className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-16">
        <article data-editorial={`country-flag-${page.code}`}>
          <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb" data-editorial-exclude>
            <ul>
              <li><Link href="/">Home</Link></li>
              <li><Link href="/flags">Flag Drawing</Link></li>
              <li aria-current="page">{page.country}</li>
            </ul>
          </nav>

          <header className="hero min-h-0 border border-base-content bg-base-100">
            <div className="hero-content block w-full max-w-none px-5 py-8 sm:px-10 sm:py-12">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55" data-editorial-exclude>
                Country flag guide · {page.wave === "canary" ? "Canary" : "Wave 2"}
              </p>
              <h1 className="mt-3 max-w-4xl font-serif text-[2.45rem] leading-[0.98] sm:text-6xl">
                {page.metadata.h1}
              </h1>
              <p className="mt-5 max-w-3xl text-base leading-7 text-base-content/75 sm:text-lg sm:leading-8">
                {page.heroDek}
              </p>
              {!countryFlagPageIsPublic(page) ? (
                <div className="alert alert-warning alert-soft mt-6 max-w-3xl" role="status" data-editorial-exclude>
                  <span>Preview only. Independent human review is still required, so this page is noindex and unavailable in production.</span>
                </div>
              ) : null}
            </div>
          </header>

          <section id="country-practice" className="py-10 sm:py-14" aria-labelledby="country-practice-title">
            <div className="mb-6 max-w-3xl">
              <h2 id="country-practice-title" className="font-serif text-3xl sm:text-4xl">{page.practiceHeading}</h2>
              {page.practiceIntro.map((paragraph) => (
                <p key={paragraph} className="mt-4 leading-7 text-base-content/75">{paragraph}</p>
              ))}
            </div>
            <div className="alert alert-info alert-soft mb-5" role="note" data-editorial-exclude>
              <span>The reference stays hidden until you submit. Vexle scores on its shared 300×180 normalized canvas.</span>
            </div>
            <FlagGame
              practice={{
                initialFlagCode: page.code,
                focused: true,
                lockedFlagCode: page.code,
                countryPage: {
                  slug: page.slug,
                  country: page.country,
                  related,
                },
              }}
            />
          </section>

          <FlagConstructionLesson
            code={page.code}
            country={page.country}
          />

          {page.sections.map((section) => (
            <section key={section.id} id={section.id} className={sectionClass} aria-labelledby={`${section.id}-title`}>
              <div className="grid gap-6 lg:grid-cols-[0.68fr_1.32fr]">
                <h2 id={`${section.id}-title`} className="font-serif text-3xl leading-tight sm:text-4xl">{section.heading}</h2>
                <div className="max-w-3xl">
                  {section.paragraphs.map((paragraph) => (
                    <p key={paragraph} className="mb-4 leading-7 text-base-content/75 last:mb-0">{paragraph}</p>
                  ))}
                  {section.bullets.length > 0 ? (
                    <ul className="mt-5 list-disc space-y-2 pl-5 text-base-content/75">
                      {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                    </ul>
                  ) : null}
                </div>
              </div>
            </section>
          ))}

          {learningGuide ? (
            <aside className="card card-border my-10 bg-secondary text-secondary-content shadow-none" aria-labelledby="field-guide-title">
              <div className="card-body gap-3 p-6 sm:p-8">
                <p className="text-xs font-bold uppercase tracking-[0.18em] opacity-65">Compare the pattern</p>
                <h2 id="field-guide-title" className="card-title font-serif text-3xl">
                  Place This {page.primaryKeyword} in a Wider Visual Family
                </h2>
                <p className="max-w-3xl leading-7 opacity-80">
                  The field guide compares this construction with nearby national designs, explains
                  the deciding differences, and ends with a deliberate drawing sequence.
                </p>
                <div className="card-actions">
                  <Link className="btn btn-neutral min-h-11" href={`/learn/${learningGuide.slug}`}>
                    Read {learningGuide.h1}
                  </Link>
                </div>
              </div>
            </aside>
          ) : null}

          <section className={sectionClass} aria-labelledby="related-guides-title">
            <h2 id="related-guides-title" className="font-serif text-3xl sm:text-4xl">{page.relatedHeading}</h2>
            <p className="mt-4 max-w-3xl leading-7 text-base-content/75">{page.relatedIntro}</p>
            {related.length > 0 ? (
              <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3" data-editorial-exclude>
                {related.map((item) => (
                  <Link key={item.slug} className="card card-border bg-base-100 shadow-none transition-colors hover:bg-base-200" href={`/flags/${item.slug}`}>
                    <div className="card-body p-5">
                      <h3 className="card-title font-serif text-xl">{item.country}</h3>
                      <p className="text-sm text-base-content/65">Open the published guide and locked practice.</p>
                    </div>
                  </Link>
                ))}
              </div>
            ) : null}
          </section>

          <section className={sectionClass} aria-labelledby="country-faq-title">
            <h2 id="country-faq-title" className="font-serif text-3xl sm:text-4xl">{page.faqHeading}</h2>
            <div className="mt-6 divide-y divide-base-content/20 border-y border-base-content/20">
              {page.faqs.map((faq) => (
                <details key={faq.question} className="collapse collapse-arrow rounded-none">
                  <summary className="collapse-title min-h-11 py-4 text-base font-bold">{faq.question}</summary>
                  <div className="collapse-content"><p className="pb-4 leading-7 text-base-content/75">{faq.answer}</p></div>
                </details>
              ))}
            </div>
          </section>

          <section className={sectionClass} aria-labelledby="sources-title">
            <h2 id="sources-title" className="font-serif text-3xl sm:text-4xl">{page.sourcesHeading}</h2>
            <p className="mt-4 max-w-3xl leading-7 text-base-content/75">{page.sourcesIntro}</p>
            <ul className="mt-5 grid gap-3 sm:grid-cols-2">
              {page.sources.map((source) => (
                <li key={source.url} className="card card-border bg-base-100 shadow-none">
                  <div className="card-body gap-1 p-5">
                    <a className="link font-bold" href={source.url} rel="noreferrer" target="_blank">{source.title}</a>
                    <span className="text-sm text-base-content/65">{source.publisher}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card card-border mt-10 bg-base-200 shadow-none" aria-labelledby="final-cta-title">
            <div className="card-body gap-4 p-6 sm:p-9">
              <h2 id="final-cta-title" className="card-title font-serif text-3xl">{page.finalCta.heading}</h2>
              <p className="max-w-3xl leading-7 text-base-content/75">{page.finalCta.body}</p>
              <div className="card-actions" data-editorial-exclude>
                <a className="btn btn-primary min-h-11" href="#country-practice">Return to {page.country} practice</a>
                <Link className="btn btn-outline min-h-11" href="/flags">Browse all published guides</Link>
              </div>
            </div>
          </section>
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
