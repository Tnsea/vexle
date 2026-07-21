import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";

import {
  countryFlagPages,
  publishedCountryFlagPages,
} from "@/content/country-flags/index.server";
import {
  findFlagByCountrySlug,
  flagCatalog,
  flagCountryPath,
  flagCountrySlug,
} from "@/lib/flag-catalog";
import { validateCountryFlagPages } from "@/content/country-flags/validation.server";
import sitemap from "@/app/sitemap";

const root = process.cwd();

test("ten country pages satisfy the deterministic word and keyword contract", () => {
  const summaries = validateCountryFlagPages();
  assert.equal(countryFlagPages.length, 10);
  assert.equal(summaries.length, 10);
  assert.deepEqual(countryFlagPages.map((page) => page.code), [
    "gr", "fr", "us", "in", "ca", "gb", "jp", "de", "br", "it",
  ]);
  for (const summary of summaries) {
    assert.ok(summary.totalWords >= 1200 && summary.totalWords <= 1500, summary.slug);
    assert.ok(summary.density >= 3 && summary.density <= 5, summary.slug);
  }
});

test("all independently reviewed country pages are published", () => {
  assert.deepEqual(publishedCountryFlagPages.map((page) => page.slug), [
    "greece",
    "france",
    "united-states",
    "india",
    "canada",
    "united-kingdom",
    "japan",
    "germany",
    "brazil",
    "italy",
  ]);
  assert.equal(publishedCountryFlagPages.every((page) => page.status === "published"), true);
  assert.equal(publishedCountryFlagPages.every((page) => page.reviewer === "Vexle Independent Review"), true);
  assert.equal(publishedCountryFlagPages.every((page) => page.reviewedAt === "2026-07-20"), true);
  const waveTwoPages = countryFlagPages.filter((page) => page.wave === "wave-2");
  assert.equal(waveTwoPages.every((page) => page.status === "published"), true);
  assert.equal(waveTwoPages.every((page) => page.reviewer === "Vexle Independent Review"), true);
  const sitemapUrls = sitemap().map((entry) => entry.url);
  const countryUrls = sitemapUrls.filter((url) => url.startsWith("https://vexle.net/flags/"));
  assert.equal(countryUrls.length, publishedCountryFlagPages.length);
  assert.equal(new Set(countryUrls).size, publishedCountryFlagPages.length);
  assert.ok(countryUrls.includes("https://vexle.net/flags/france"));
  assert.equal(countryUrls.includes("https://vexle.net/flags/sweden"), false);
});

test("every reviewed catalog country uses one clean canonical path", () => {
  assert.equal(flagCountryPath("fr"), "/flags/france");
  assert.equal(flagCountryPath("de"), "/flags/germany");
  assert.equal(flagCountryPath("se"), "/flags/sweden");
  assert.equal(flagCountryPath("ci"), "/flags/cote-divoire");
  assert.equal(flagCountryPath("unknown"), null);

  const slugs = flagCatalog.map((flag) => flagCountrySlug(flag.country));
  assert.equal(new Set(slugs).size, flagCatalog.length);
  for (const flag of flagCatalog) {
    assert.equal(findFlagByCountrySlug(flagCountrySlug(flag.country))?.code, flag.code);
  }
});

test("country route statically exposes the full catalog with canonical SEO metadata", async () => {
  const source = await readFile(join(root, "src/app/flags/[country]/page.tsx"), "utf8");
  assert.match(source, /export function generateStaticParams/);
  assert.match(source, /export const dynamicParams = false/);
  assert.match(source, /return flagCatalog\.map/);
  assert.match(source, /GenericCountryFlagPage/);
  assert.match(source, /countryFlagPageIsAccessible/);
  assert.match(source, /index: false, follow: false/);
  assert.match(source, /const canonical = `\$\{SITE_URL\}\/flags\/\$\{slug\}`/);
  assert.match(source, /"@type": "WebPage"/);
  assert.match(source, /"@type": "WebApplication"/);
  assert.match(source, /createBreadcrumbSchemaNode/);
  assert.doesNotMatch(source, /"@type": "FAQPage"/);
  assert.doesNotMatch(source, /countryFlagReviewLine/);
});

test("the flags hub renders country slug links without legacy query redirects", async () => {
  const hub = await readFile(join(root, "src/app/flags/page.tsx"), "utf8");
  const picker = await readFile(join(root, "src/components/CountryFlagPicker.tsx"), "utf8");
  const website = await readFile(join(root, "src/app/flag-drawing-website/page.tsx"), "utf8");
  assert.match(hub, /countries=\{publishedCountryFlagPages\.map/);
  assert.match(hub, /href: `\/flags\/\$\{page\.slug\}`/);
  assert.doesNotMatch(hub, /countries=\{flagCatalog\.map/);
  assert.match(hub, /const launchCountries = publishedCountryFlagPages/);
  assert.match(hub, /Choose a Country Flag to Draw|Ten published guides/);
  assert.doesNotMatch(hub, /Country Flag Practice Guides|country-guides-title/);
  assert.match(picker, /localeCompare\(right\.country, "en"/);
  assert.match(picker, /placeholder="Search countries"/);
  assert.match(picker, /normalizeSearchValue\(country\)\.includes/);
  assert.match(picker, /<CountryIntentLink href=\{country\.href\}>/);
  assert.match(picker, /router\.prefetch\(href\)/);
  assert.match(picker, /prefetch=\{false\}/);
  assert.match(picker, /onFocus=\{prefetch\}/);
  assert.match(picker, /onPointerEnter=\{prefetch\}/);
  assert.match(hub, /<CountryIntentLink[\s\S]{0,320}Draw \{country\.country\}/);
  assert.doesNotMatch(hub, /permanentRedirect/);
  assert.doesNotMatch(hub, /searchParams/);
  assert.doesNotMatch(hub, /name="country"/);
  assert.doesNotMatch(hub, /flags\?country=/);
  assert.doesNotMatch(website, /flags\?country=/);
});

test("all ten long-form bodies live in separate server-selected modules", async () => {
  for (const page of countryFlagPages) {
    const source = await readFile(join(root, `src/content/country-flags/${page.slug}.ts`), "utf8");
    assert.match(source, new RegExp(`slug: "${page.slug}"`));
    assert.match(source, /sections: \[/);
    assert.match(source, /sources: \[/);
  }
});
