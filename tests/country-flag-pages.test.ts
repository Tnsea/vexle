import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import test from "node:test";
import { renderToStaticMarkup } from "react-dom/server";

import {
  countryFlagPages,
  publishedCountryFlagPages,
} from "@/content/country-flags/index.server";
import CountryFlagPage, {
  generateMetadata,
} from "@/app/flags/[country]/page";
import {
  findFlagByCountrySlug,
  flagCatalog,
  flagCountryPath,
  flagCountrySlug,
} from "@/lib/flag-catalog";
import {
  countryFlagProseText,
  exactKeywordOccurrences,
} from "@/content/country-flags/schema";
import { validateCountryFlagPages } from "@/content/country-flags/validation.server";
import sitemap from "@/app/sitemap";

const root = process.cwd();

test("all 120 country pages satisfy the how-to drawing keyword contract", () => {
  const summaries = validateCountryFlagPages();
  assert.equal(countryFlagPages.length, 120);
  assert.equal(summaries.length, 120);
  assert.deepEqual(
    countryFlagPages.map((page) => page.code).sort(),
    flagCatalog.map((flag) => flag.code).sort(),
  );
  for (const summary of summaries) {
    assert.ok(summary.totalWords >= 1200 && summary.totalWords <= 1500, summary.slug);
  }
  for (const page of countryFlagPages) {
    assert.ok(page.metadata.title.length >= 30 && page.metadata.title.length <= 70, `${page.slug} title`);
    assert.ok(page.metadata.description.length >= 110 && page.metadata.description.length <= 180, `${page.slug} description`);
    assert.match(page.primaryKeyword, /^how to draw the /i, `${page.slug} primary intent`);
    assert.ok(page.metadata.title.startsWith("How to Draw "), `${page.slug} title intent`);
    assert.ok(exactKeywordOccurrences(page.metadata.title, page.primaryKeyword) >= 1, `${page.slug} title keyword`);
    assert.ok(exactKeywordOccurrences(page.metadata.description, page.primaryKeyword) >= 1, `${page.slug} description keyword`);
    assert.equal(
      page.metadata.h1.toLocaleLowerCase("en-US"),
      page.primaryKeyword.toLocaleLowerCase("en-US"),
      `${page.slug} exact H1`,
    );
    assert.ok(
      page.sections.some((section) =>
        exactKeywordOccurrences(section.heading, page.primaryKeyword) >= 1
      ),
      `${page.slug} H2 keyword`,
    );
    const proseOccurrences = exactKeywordOccurrences(
      countryFlagProseText(page),
      page.primaryKeyword,
    );
    assert.ok(
      proseOccurrences >= 2 && proseOccurrences <= 3,
      `${page.slug} natural prose keyword uses`,
    );
  }
  const expectedAliases = new Map([
    ["germany", "how to draw the Germany flag"],
    ["united-states", "how to draw the American flag"],
    ["united-kingdom", "how to draw the UK flag"],
    ["united-arab-emirates", "how to draw the UAE flag"],
    ["republic-of-the-congo", "how to draw the Congo flag"],
    ["papua-new-guinea", "how to draw the PNG flag"],
    ["cote-divoire", "how to draw the Ivory Coast flag"],
    ["turkiye", "how to draw the Turkey flag"],
    ["democratic-republic-of-the-congo", "how to draw the DRC flag"],
    ["timor-leste", "how to draw the Timorese flag"],
    ["saint-lucia", "how to draw the Lucian flag"],
    ["north-macedonia", "how to draw the Macedonian flag"],
    ["the-bahamas", "how to draw the Bahamas flag"],
    ["the-gambia", "how to draw the Gambia flag"],
  ]);
  for (const [slug, keyword] of expectedAliases) {
    assert.equal(
      countryFlagPages.find((page) => page.slug === slug)?.primaryKeyword,
      keyword,
      `${slug} search alias`,
    );
  }
});

test("all country routes render the aligned metadata and exactly one how-to H1", async () => {
  for (const page of countryFlagPages) {
    const params = Promise.resolve({ country: page.slug });
    const metadata = await generateMetadata({ params });
    assert.equal(metadata.title, page.metadata.title, `${page.slug} rendered title`);
    assert.equal(metadata.description, page.metadata.description, `${page.slug} rendered description`);
    assert.equal(metadata.openGraph?.title, page.metadata.ogTitle, `${page.slug} Open Graph title`);
    assert.equal(metadata.twitter?.title, page.metadata.ogTitle, `${page.slug} Twitter title`);

    const html = renderToStaticMarkup(await CountryFlagPage({ params }));
    const headings = html.match(/<h1\b[^>]*>.*?<\/h1>/gu) ?? [];
    assert.equal(headings.length, 1, `${page.slug} visible H1 count`);
    assert.ok(
      headings[0]?.includes(`>${page.metadata.h1}</h1>`),
      `${page.slug} visible H1 text`,
    );
    assert.doesNotMatch(html, /Place This how to draw/iu, `${page.slug} field-guide copy`);
    assert.doesNotMatch(html, /how to draw the The /iu, `${page.slug} doubled article`);
  }
});

test("all independently reviewed country pages are published", () => {
  assert.equal(publishedCountryFlagPages.length, 120);
  assert.deepEqual(
    publishedCountryFlagPages.map((page) => page.slug).sort(),
    flagCatalog.map((flag) => flagCountrySlug(flag.country)).sort(),
  );
  assert.equal(publishedCountryFlagPages.every((page) => page.status === "published"), true);
  assert.equal(publishedCountryFlagPages.every((page) => page.reviewer === "Vexle Independent Review"), true);
  assert.equal(publishedCountryFlagPages.every((page) => ["2026-07-20", "2026-07-21", "2026-07-22", "2026-07-23", "2026-07-24"].includes(page.reviewedAt ?? "")), true);
  const waveTwoPages = countryFlagPages.filter((page) => page.wave === "wave-2");
  assert.equal(waveTwoPages.every((page) => page.status === "published"), true);
  assert.equal(waveTwoPages.every((page) => page.reviewer === "Vexle Independent Review"), true);
  const sitemapUrls = sitemap().map((entry) => entry.url);
  const countryUrls = sitemapUrls.filter((url) => url.startsWith("https://vexle.net/flags/"));
  assert.equal(countryUrls.length, publishedCountryFlagPages.length);
  assert.equal(new Set(countryUrls).size, publishedCountryFlagPages.length);
  assert.ok(countryUrls.includes("https://vexle.net/flags/france"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/sweden"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/spain"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/poland"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/vietnam"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/democratic-republic-of-the-congo"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/seychelles"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/azerbaijan"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/samoa"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/bahrain"));
  assert.ok(countryUrls.includes("https://vexle.net/flags/sao-tome-and-principe"));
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
  assert.match(source, /twitter:/);
  assert.match(source, /images: \[\{ url: "\/seo\/og-image\.svg"/);
  assert.match(source, /dateModified: page\.reviewedAt/);
  assert.match(source, /Place the \{page\.country\} Flag in a Wider Visual Family/);
  assert.doesNotMatch(source, /Place This \{page\.primaryKeyword\}/);
  assert.doesNotMatch(source, /"@type": "FAQPage"/);
  assert.doesNotMatch(source, /countryFlagReviewLine/);
});

test("the flags hub renders country slug links without legacy query redirects", async () => {
  const hub = await readFile(join(root, "src/app/flags/page.tsx"), "utf8");
  const picker = await readFile(join(root, "src/components/CountryFlagPicker.tsx"), "utf8");
  const website = await readFile(join(root, "src/app/flag-drawing-website/page.tsx"), "utf8");
  const readme = await readFile(join(root, "README.md"), "utf8");
  assert.match(hub, /countries=\{publishedCountryFlagPages\.map/);
  assert.match(hub, /href: `\/flags\/\$\{page\.slug\}`/);
  assert.doesNotMatch(hub, /countries=\{flagCatalog\.map/);
  assert.match(hub, /const launchCountries = publishedCountryFlagPages/);
  assert.match(hub, /Choose a Country Flag to Draw|120 published guides/);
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
  assert.match(website, /adds 120 reviewed country choices/);
  assert.doesNotMatch(website, /adds ten launch-country choices/);
  assert.match(readme, /120 reviewed guide entrances/);
  assert.doesNotMatch(readme, /ten reviewed guide entrances/);
});

test("all 120 long-form bodies live in server-selected modules", async () => {
  const waveFSlugs = new Set([
    "azerbaijan", "bosnia-and-herzegovina", "georgia", "guyana", "liberia",
    "liechtenstein", "nauru", "qatar", "saint-lucia", "samoa",
  ]);
  const waveGSlugs = new Set([
    "bahrain", "north-macedonia", "rwanda", "namibia", "malawi",
    "burundi", "djibouti", "guinea-bissau", "central-african-republic",
    "sao-tome-and-principe",
  ]);
  for (const page of countryFlagPages) {
    const moduleName = waveFSlugs.has(page.slug)
      ? "wave-f"
      : waveGSlugs.has(page.slug)
        ? "wave-g"
        : page.slug;
    const source = await readFile(join(root, `src/content/country-flags/${moduleName}.ts`), "utf8");
    assert.match(source, new RegExp(`slug: "${page.slug}"`));
    assert.match(source, /sections:\s*(?:\[|sectionBlueprints)/);
    assert.match(source, /sources: \[/);
  }
});
