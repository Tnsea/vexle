import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import sitemap from "@/app/sitemap";
import {
  colourFacets,
  structureFacets,
  validateFlagLearningPages,
} from "@/content/flag-learning.server";
import {
  flagLearningArticles,
  flagLearningHub,
} from "@/content/flag-learning";
import { publishedCountryFlagPages } from "@/content/country-flags/index.server";

const root = process.cwd();

test("learning hub and articles satisfy the deep-content and keyword contract", () => {
  const summaries = validateFlagLearningPages();
  assert.equal(summaries.length, 4);
  assert.deepEqual(
    summaries.map((page) => page.slug).sort(),
    [flagLearningHub.slug, ...flagLearningArticles.map((page) => page.slug)].sort(),
  );
  for (const summary of summaries) {
    assert.ok(summary.totalWords >= 800 && summary.totalWords <= 1_500, summary.slug);
    assert.ok(summary.density >= 3 && summary.density <= 5, summary.slug);
  }
});

test("colour and structure facets only link reviewed public country guides", () => {
  const publicSlugs = new Set(publishedCountryFlagPages.map((page) => page.slug));
  const facets = [...colourFacets, ...structureFacets];
  assert.equal(colourFacets.length, 6);
  assert.equal(structureFacets.length, 6);
  assert.equal(facets.every((facet) => facet.countries.length > 0), true);
  for (const facet of facets) {
    assert.equal(new Set(facet.countries.map((country) => country.slug)).size, facet.countries.length);
    assert.equal(facet.countries.every((country) => publicSlugs.has(country.slug)), true);
    assert.equal(facet.countries.some((country) => country.slug === "mexico"), false);
  }
});

test("learning destinations are canonical sitemap entries and use static article params", async () => {
  const urls = new Set(sitemap().map((entry) => entry.url));
  assert.equal(urls.has("https://vexle.net/learn"), true);
  for (const article of flagLearningArticles) {
    assert.equal(urls.has(`https://vexle.net/learn/${article.slug}`), true);
  }

  const articleRoute = await readFile(join(root, "src/app/learn/[slug]/page.tsx"), "utf8");
  const hubRoute = await readFile(join(root, "src/app/learn/page.tsx"), "utf8");
  assert.match(articleRoute, /export const dynamicParams = false/);
  assert.match(articleRoute, /generateStaticParams/);
  assert.match(articleRoute, /"@type": "Article"/);
  assert.match(hubRoute, /"@type": "CollectionPage"/);
  assert.match(hubRoute, /colourFacets/);
  assert.match(hubRoute, /structureFacets/);
});

test("top twenty construction lessons are animated, reduced-motion safe, and rendered on guides", async () => {
  const component = await readFile(join(root, "src/components/FlagConstructionLesson.tsx"), "utf8");
  const countryRoute = await readFile(join(root, "src/app/flags/[country]/page.tsx"), "utf8");
  const styles = await readFile(join(root, "src/app/globals.css"), "utf8");
  const featuredCodes = [
    "br", "ca", "ch", "de", "dk", "es", "fi", "fr", "gb", "gr",
    "ie", "in", "it", "jp", "nl", "no", "pl", "se", "ua", "us",
  ];
  for (const code of featuredCodes) {
    assert.match(component, new RegExp(`\\b${code}: \\{`));
  }
  assert.match(component, /Foundation/);
  assert.match(component, /Placement/);
  assert.match(component, /Checkpoint/);
  assert.match(countryRoute, /<FlagConstructionLesson/);
  assert.match(styles, /@keyframes flag-construction-reveal/);
  assert.match(styles, /prefers-reduced-motion: reduce/);
});
