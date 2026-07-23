import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";
import { publishedCountryFlagPages } from "@/content/country-flags/index.server";
import { flagLearningArticles, flagLearningHub } from "@/content/flag-learning";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-07-18T00:00:00+08:00");
  return [
    { url: `${SITE_URL}/`, lastModified, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/flags`, lastModified, changeFrequency: "weekly", priority: 0.9 },
    {
      url: `${SITE_URL}/learn`,
      lastModified: new Date(`${flagLearningHub.reviewedAt}T00:00:00Z`),
      changeFrequency: "monthly",
      priority: 0.85,
    },
    ...flagLearningArticles.map((article) => ({
      url: `${SITE_URL}/learn/${article.slug}`,
      lastModified: new Date(`${article.reviewedAt}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/flag-drawing-website`, lastModified, changeFrequency: "monthly", priority: 0.8 },
    ...publishedCountryFlagPages.map((guide) => ({
      url: `${SITE_URL}/flags/${guide.slug}`,
      lastModified: new Date(`${guide.reviewedAt}T00:00:00Z`),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    { url: `${SITE_URL}/about`, lastModified, changeFrequency: "monthly", priority: 0.7 },
    { url: `${SITE_URL}/changelog`, lastModified, changeFrequency: "weekly", priority: 0.7 },
    { url: `${SITE_URL}/contact`, lastModified, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, lastModified, changeFrequency: "yearly", priority: 0.4 },
    { url: `${SITE_URL}/terms`, lastModified, changeFrequency: "yearly", priority: 0.4 },
  ];
}
