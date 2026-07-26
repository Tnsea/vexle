import { findFlag, flagCountrySlug } from "@/lib/flag-catalog";

import { countryFlagPages } from "./index.server";
import {
  countryFlagEditorialText,
  countryFlagProseText,
  editorialWords,
  exactKeywordOccurrences,
  keywordDensity,
  type CountryFlagPage,
} from "./schema";

export interface CountryFlagValidationSummary {
  slug: string;
  status: CountryFlagPage["status"];
  totalWords: number;
  occurrences: number;
  proseOccurrences: number;
  density: number;
}

function normalizedWords(text: string) {
  return editorialWords(text).map((word) => word.toLocaleLowerCase("en-US"));
}

function uniquenessEditorialText(page: CountryFlagPage) {
  return countryFlagEditorialText(page)
    .split(/(?:\n+|(?<=[.!?])\s+)/u)
    .filter((sentence) => exactKeywordOccurrences(sentence, page.primaryKeyword) === 0)
    .join("\n");
}

function shingles(page: CountryFlagPage, size = 5) {
  const words = normalizedWords(uniquenessEditorialText(page));
  const result = new Set<string>();
  for (let index = 0; index <= words.length - size; index += 1) {
    result.add(words.slice(index, index + size).join(" "));
  }
  return result;
}

function sharedCopyRatio(left: CountryFlagPage, right: CountryFlagPage) {
  const leftShingles = shingles(left);
  const rightShingles = shingles(right);
  const smaller = leftShingles.size <= rightShingles.size ? leftShingles : rightShingles;
  const larger = smaller === leftShingles ? rightShingles : leftShingles;
  let shared = 0;
  for (const shingle of smaller) {
    if (larger.has(shingle)) shared += 1;
  }
  return smaller.size === 0 ? 0 : shared / smaller.size;
}

function metadataContains(page: CountryFlagPage, value: string, field: string, errors: string[]) {
  if (exactKeywordOccurrences(value, page.primaryKeyword) < 1) {
    errors.push(`${page.slug}: ${field} must contain the exact keyword ${page.primaryKeyword}.`);
  }
}

export function validateCountryFlagPages(): readonly CountryFlagValidationSummary[] {
  const errors: string[] = [];
  const slugs = new Set<string>();
  const codes = new Set<string>();
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  const h1s = new Set<string>();
  const knownSlugs = new Set(countryFlagPages.map((page) => page.slug));

  for (const page of countryFlagPages) {
    if (slugs.has(page.slug)) errors.push(`${page.slug}: duplicate slug.`);
    if (codes.has(page.code)) errors.push(`${page.slug}: duplicate flag code ${page.code}.`);
    if (titles.has(page.metadata.title)) errors.push(`${page.slug}: duplicate metadata title.`);
    if (descriptions.has(page.metadata.description)) errors.push(`${page.slug}: duplicate meta description.`);
    if (h1s.has(page.metadata.h1)) errors.push(`${page.slug}: duplicate H1.`);
    slugs.add(page.slug);
    codes.add(page.code);
    titles.add(page.metadata.title);
    descriptions.add(page.metadata.description);
    h1s.add(page.metadata.h1);

    const catalogFlag = findFlag(page.code);
    if (!catalogFlag) {
      errors.push(`${page.slug}: flag code ${page.code} is not in the public catalog.`);
    } else {
      if (catalogFlag.country !== page.country) {
        errors.push(`${page.slug}: country ${page.country} does not match catalog code ${page.code}.`);
      }
      if (flagCountrySlug(catalogFlag.country) !== page.slug) {
        errors.push(`${page.slug}: slug does not match catalog country ${catalogFlag.country}.`);
      }
    }
    metadataContains(page, page.metadata.title, "title", errors);
    metadataContains(page, page.metadata.description, "meta description", errors);
    metadataContains(page, page.metadata.h1, "H1", errors);
    if (!/^how to draw the /iu.test(page.primaryKeyword)) {
      errors.push(`${page.slug}: the primary keyword must use the how-to-draw search intent.`);
    }
    if (page.sections.every((section) =>
      exactKeywordOccurrences(section.heading, page.primaryKeyword) < 1
    )) {
      errors.push(`${page.slug}: one H2 must contain the exact primary keyword.`);
    }
    const firstHundred = editorialWords(`${page.metadata.h1} ${page.heroDek}`).slice(0, 100).join(" ");
    if (exactKeywordOccurrences(firstHundred, page.primaryKeyword) < 1) {
      errors.push(`${page.slug}: the first 100 editorial words must contain ${page.primaryKeyword}.`);
    }

    const measurement = keywordDensity(page);
    if (measurement.totalWords < 1200 || measurement.totalWords > 1500) {
      errors.push(`${page.slug}: ${measurement.totalWords} editorial words is outside 1200–1500.`);
    }
    const proseOccurrences = exactKeywordOccurrences(
      countryFlagProseText(page),
      page.primaryKeyword,
    );
    if (proseOccurrences < 2 || proseOccurrences > 3) {
      errors.push(
        `${page.slug}: ${proseOccurrences} exact prose uses is outside the natural 2–3 range.`,
      );
    }

    const sectionLabels = page.sections.map((section) => `${section.id} ${section.heading}`);
    const historySections = sectionLabels.filter((label) =>
      /(histor|story|origin|evolution|tradition|adoption|independence)/iu.test(label),
    );
    const memorySections = sectionLabels.filter((label) =>
      /(memory|recall|mnemonic)/iu.test(label),
    );
    if (historySections.length < 1) {
      errors.push(`${page.slug}: a country-specific history or origin section is required.`);
    }
    if (memorySections.length < 1) {
      errors.push(`${page.slug}: a country-specific memory or recall section is required.`);
    }

    for (const sentence of countryFlagEditorialText(page).split(/(?:\n+|(?<=[.!?])\s+)/u)) {
      if (exactKeywordOccurrences(sentence, page.primaryKeyword) > 1) {
        errors.push(`${page.slug}: one sentence repeats the exact keyword.`);
        break;
      }
    }

    if (page.sources.filter((source) => source.tier === "primary").length < 1) {
      errors.push(`${page.slug}: at least one first-party source is required.`);
    }
    if (new Set(page.sources.map((source) => source.url)).size !== page.sources.length) {
      errors.push(`${page.slug}: duplicate source URL.`);
    }
    if (page.status !== "draft") {
      if (!page.reviewer || !page.reviewedAt) {
        errors.push(`${page.slug}: ${page.status} content requires reviewer and review date.`);
      } else if (page.author === page.reviewer) {
        errors.push(`${page.slug}: author and reviewer must be different.`);
      }
    }
    for (const relatedSlug of page.relatedSlugs) {
      if (!knownSlugs.has(relatedSlug) || relatedSlug === page.slug) {
        errors.push(`${page.slug}: invalid related page ${relatedSlug}.`);
      }
    }
  }

  for (let leftIndex = 0; leftIndex < countryFlagPages.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < countryFlagPages.length; rightIndex += 1) {
      const left = countryFlagPages[leftIndex]!;
      const right = countryFlagPages[rightIndex]!;
      const ratio = sharedCopyRatio(left, right);
      if (ratio > 0.6) {
        errors.push(`${left.slug}/${right.slug}: ${(ratio * 100).toFixed(1)}% shared five-word editorial copy exceeds 60%.`);
      }
    }
  }

  const summaries = countryFlagPages.map((page) => {
    const measurement = keywordDensity(page);
    return {
      slug: page.slug,
      status: page.status,
      totalWords: measurement.totalWords,
      occurrences: measurement.occurrences,
      proseOccurrences: exactKeywordOccurrences(
        countryFlagProseText(page),
        page.primaryKeyword,
      ),
      density: measurement.density,
    };
  });

  if (errors.length > 0) {
    throw new TypeError(`Country flag content validation failed:\n${errors.join("\n")}`);
  }
  return summaries;
}
