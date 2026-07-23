import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { FlagLearningArticle } from "@/components/FlagLearningArticle";
import { JsonLd } from "@/components/JsonLd";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import {
  findFlagLearningArticle,
  flagLearningArticles,
} from "@/content/flag-learning";
import { createBreadcrumbSchemaNode, createSchemaGraph } from "@/lib/schema";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return flagLearningArticles.map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const slug = (await params).slug;
  const article = findFlagLearningArticle(slug);
  if (!article) notFound();
  const canonical = `${SITE_URL}/learn/${article.slug}`;
  return {
    title: article.title,
    description: article.description,
    alternates: { canonical },
    openGraph: {
      title: article.title,
      description: article.description,
      url: canonical,
      type: "article",
      images: [{ url: "/seo/og-image.svg", alt: article.h1 }],
    },
    twitter: {
      card: "summary_large_image",
      title: article.title,
      description: article.description,
      images: ["/seo/og-image.svg"],
    },
  };
}

export default async function FlagLearningArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const slug = (await params).slug;
  const article = findFlagLearningArticle(slug);
  if (!article) notFound();
  const canonicalPath = `/learn/${article.slug}`;
  const structuredData = createSchemaGraph([
    {
      "@type": "Article",
      "@id": `${SITE_URL}${canonicalPath}#article`,
      headline: article.h1,
      description: article.description,
      datePublished: article.reviewedAt,
      dateModified: article.reviewedAt,
      inLanguage: "en-US",
      mainEntityOfPage: `${SITE_URL}${canonicalPath}`,
      author: { "@type": "Organization", name: "Vexle Editorial" },
      publisher: { "@id": `${SITE_URL}/#organization` },
    },
    createBreadcrumbSchemaNode([
      { name: "Home", path: "/" },
      { name: "Flag Learning", path: "/learn" },
      { name: article.h1, path: canonicalPath },
    ]),
  ]);

  return (
    <>
      <JsonLd data={structuredData} />
      <SiteHeader active="flags" />
      <main id="main-content" className="mx-auto w-[min(1120px,calc(100vw-32px))] pb-16">
        <nav className="breadcrumbs py-3 text-sm sm:py-5" aria-label="Breadcrumb">
          <ul>
            <li><Link href="/">Home</Link></li>
            <li><Link href="/learn">Flag Learning</Link></li>
            <li aria-current="page">{article.h1}</li>
          </ul>
        </nav>
        <FlagLearningArticle page={article} />
      </main>
      <SiteFooter />
    </>
  );
}
