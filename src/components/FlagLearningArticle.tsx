import Link from "next/link";
import type { ReactNode } from "react";

import { publishedCountryFlagPages } from "@/content/country-flags/index.server";
import type { FlagLearningPage } from "@/content/flag-learning";

const sectionClass = "border-t border-base-content/20 py-10 sm:py-14";

export function FlagLearningArticle({
  page,
  beforeRelated,
}: {
  page: FlagLearningPage;
  beforeRelated?: ReactNode;
}) {
  const relatedFlags = page.relatedFlagSlugs.flatMap((slug) => {
    const guide = publishedCountryFlagPages.find((candidate) => candidate.slug === slug);
    return guide ? [{ slug: guide.slug, country: guide.country }] : [];
  });

  return (
    <article data-editorial={`flag-learning-${page.slug}`}>
      <header className="hero min-h-0 border border-base-content bg-base-100">
        <div className="hero-content block w-full max-w-none px-5 py-8 sm:px-10 sm:py-12">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-base-content/55">
            {page.eyebrow}
          </p>
          <h1 className="mt-3 max-w-5xl font-serif text-[2.45rem] leading-[0.98] sm:text-6xl">
            {page.h1}
          </h1>
          <p className="mt-5 max-w-3xl text-base leading-7 text-base-content/75 sm:text-lg sm:leading-8">
            {page.dek}
          </p>
        </div>
      </header>

      <section className="py-10 sm:py-14" aria-label="Introduction">
        <div className="max-w-3xl">
          {page.intro.map((paragraph) => (
            <p key={paragraph} className="mb-4 leading-7 text-base-content/75 last:mb-0">
              {paragraph}
            </p>
          ))}
        </div>
      </section>

      {page.sections.map((section) => (
        <section
          key={section.id}
          id={section.id}
          className={sectionClass}
          aria-labelledby={`${section.id}-title`}
        >
          <div className="grid gap-6 lg:grid-cols-[0.68fr_1.32fr]">
            <h2
              id={`${section.id}-title`}
              className="font-serif text-3xl leading-tight sm:text-4xl"
            >
              {section.heading}
            </h2>
            <div className="max-w-3xl">
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="mb-4 leading-7 text-base-content/75 last:mb-0">
                  {paragraph}
                </p>
              ))}
              {section.bullets.length > 0 ? (
                <ul className="list mt-5 border-y border-base-content/20 bg-base-100">
                  {section.bullets.map((bullet, index) => (
                    <li key={bullet} className="list-row rounded-none border-b border-base-content/15 last:border-b-0">
                      <span className="font-serif text-2xl text-base-content/45" aria-hidden="true">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="list-col-grow text-base-content/75">{bullet}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </section>
      ))}

      {beforeRelated}

      <section className={sectionClass} aria-labelledby="related-country-guides-title">
        <h2 id="related-country-guides-title" className="font-serif text-3xl sm:text-4xl">
          Practise the Related Country Guides
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-base-content/75">
          Each destination combines a locked drawing round with reviewed construction, history,
          memory cues, common errors, and source notes.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {relatedFlags.map((guide) => (
            <Link
              key={guide.slug}
              className="card card-border bg-base-100 shadow-none transition-colors hover:bg-base-200"
              href={`/flags/${guide.slug}`}
            >
              <div className="card-body gap-2 p-5">
                <h3 className="card-title font-serif text-xl">{guide.country}</h3>
                <p className="text-sm text-base-content/65">Open guide and practice</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className={sectionClass} aria-labelledby="learning-sources-title">
        <h2 id="learning-sources-title" className="font-serif text-3xl sm:text-4xl">
          Sources and Editorial Review
        </h2>
        <p className="mt-4 max-w-3xl leading-7 text-base-content/75">
          Comparative claims were checked against the sources below and the first-party references
          listed on each linked country guide. Last reviewed {page.reviewedAt}.
        </p>
        <ul className="list mt-6 max-w-3xl border-y border-base-content/20 bg-base-100">
          {page.sources.map((source) => (
            <li key={source.url} className="list-row rounded-none border-b border-base-content/15 last:border-b-0">
              <div className="list-col-grow">
                <a className="link font-bold" href={source.url} rel="noreferrer" target="_blank">
                  {source.title}
                </a>
                <p className="mt-1 text-sm text-base-content/65">{source.publisher}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card card-border mt-10 bg-base-200 shadow-none" aria-labelledby="learning-final-title">
        <div className="card-body gap-4 p-6 sm:p-9">
          <h2 id="learning-final-title" className="card-title font-serif text-3xl">
            {page.finalHeading}
          </h2>
          <p className="max-w-3xl leading-7 text-base-content/75">{page.finalBody}</p>
          <div className="card-actions">
            <Link className="btn btn-primary min-h-11" href="/flags">
              Open flag drawing
            </Link>
            <Link className="btn btn-outline min-h-11" href="/learn">
              Browse all field guides
            </Link>
          </div>
        </div>
      </section>
    </article>
  );
}
