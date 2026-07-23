import {
  publishedCountryFlagPages,
} from "@/content/country-flags/index.server";
import {
  findFlag,
  flagPatternHasEmblem,
  flagPatternPaletteColors,
  flagPatternTemplateId,
  type FlagCatalogEntry,
} from "@/lib/flag-catalog";

import {
  flagLearningArticles,
  flagLearningEditorialText,
  flagLearningHub,
  type FlagLearningPage,
} from "./flag-learning";
import {
  editorialWords,
  exactKeywordOccurrences,
} from "./country-flags/schema";

export interface FlagLearningFacetCountry {
  code: string;
  country: string;
  slug: string;
}

export interface FlagLearningFacet {
  id: string;
  name: string;
  description: string;
  countries: readonly FlagLearningFacetCountry[];
}

const publicFlags = publishedCountryFlagPages.flatMap((page) => {
  const flag = findFlag(page.code);
  return flag ? [{ page, flag }] : [];
});

function facetCountries(
  predicate: (flag: FlagCatalogEntry) => boolean,
): readonly FlagLearningFacetCountry[] {
  return publicFlags
    .filter(({ flag }) => predicate(flag))
    .map(({ page }) => ({ code: page.code, country: page.country, slug: page.slug }))
    .sort((left, right) => left.country.localeCompare(right.country, "en", { sensitivity: "base" }));
}

function rgb(hex: string) {
  const value = hex.match(/^#([0-9a-f]{6})$/i)?.[1];
  if (!value) return null;
  return {
    red: Number.parseInt(value.slice(0, 2), 16),
    green: Number.parseInt(value.slice(2, 4), 16),
    blue: Number.parseInt(value.slice(4, 6), 16),
  };
}

type ColourFamily = "red" | "blue" | "green" | "yellow" | "black" | "white";

function colourFamilies(hex: string): readonly ColourFamily[] {
  const colour = rgb(hex);
  if (!colour) return [];
  const { red, green, blue } = colour;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const families: ColourFamily[] = [];
  if (max <= 55) families.push("black");
  if (min >= 215) families.push("white");
  if (red >= 125 && red >= green * 1.25 && red >= blue * 1.2) families.push("red");
  if (blue >= 100 && blue >= red * 1.12 && blue >= green * 1.05) families.push("blue");
  if (green >= 90 && green >= red * 1.08 && green >= blue * 1.04) families.push("green");
  if (red >= 145 && green >= 105 && blue <= Math.min(red, green) * 0.72) families.push("yellow");
  return families;
}

function hasColourFamily(flag: FlagCatalogEntry, family: ColourFamily) {
  return flagPatternPaletteColors(flag.pattern)
    .some((hex) => colourFamilies(hex).includes(family));
}

const colourDescriptions: Readonly<Record<ColourFamily, string>> = {
  red: "Red appears as full fields, bands, crosses, discs, triangles, and emblems. Use structure and order to narrow this broad family.",
  blue: "Blue ranges from pale sky fields to deep cross layers and cantons. Compare coverage, placement, and neighbouring colours.",
  green: "Green often joins Pan-African palettes, white fields, crescents, stars, and diagonal systems. Geometry remains the reliable separator.",
  yellow: "Yellow and gold may form bands, stars, crosses, suns, diamonds, or narrow borders. Check whether the colour is structural or emblematic.",
  black: "Black can be a broad band, a triangle, a diagonal layer, or a small outlining colour. Inspect area before assuming importance.",
  white: "White is common as negative space, bands, crosses, stars, discs, and borders. Its surrounding colours usually decide the country.",
};

export const colourFacets = Object.freeze(
  (["red", "blue", "green", "yellow", "black", "white"] as const).map((family) => ({
    id: `colour-${family}`,
    name: `${family[0]!.toUpperCase()}${family.slice(1)} flags`,
    description: colourDescriptions[family],
    countries: facetCountries((flag) => hasColourFamily(flag, family)),
  })),
);

const horizontalTemplates = new Set([
  "horizontal-2",
  "horizontal-3",
  "horizontal-4",
  "horizontal-5",
  "canton-bands",
  "canton-stripes-9",
]);
const verticalTemplates = new Set(["vertical-3", "hoist-band-2", "hoist-band-3"]);
const crossTemplates = new Set(["nordic", "cross", "saltire", "bordered-saltire", "canton-stripes-9"]);
const diagonalTemplates = new Set([
  "triangle-bands-2",
  "triangle-bands-3",
  "diagonal-band",
  "diagonal-2",
  "bordered-saltire",
  "saltire",
]);

export const structureFacets = Object.freeze([
  {
    id: "structure-horizontal",
    name: "Horizontal bands",
    description:
      "Read these designs from top to bottom. Compare equal thirds with weighted central bands, narrow separators, cantons, and added emblems.",
    countries: facetCountries((flag) =>
      flag.pattern.kind === "horizontal" ||
      (flag.pattern.kind === "template" && horizontalTemplates.has(flagPatternTemplateId(flag.pattern)))),
  },
  {
    id: "structure-vertical",
    name: "Vertical and hoist-led fields",
    description:
      "Read these designs from the hoist toward the fly. Mirrored tricolours and hoist panels make the first edge especially important.",
    countries: facetCountries((flag) =>
      flag.pattern.kind === "vertical" ||
      (flag.pattern.kind === "template" && verticalTemplates.has(flagPatternTemplateId(flag.pattern)))),
  },
  {
    id: "structure-crosses",
    name: "Crosses and saltires",
    description:
      "Compare centred, offset, freestanding, canton, upright, and diagonal crosses by reach, layering, thickness, and negative space.",
    countries: facetCountries((flag) =>
      flag.pattern.kind === "nordic" ||
      (flag.pattern.kind === "template" && crossTemplates.has(flagPatternTemplateId(flag.pattern)))),
  },
  {
    id: "structure-diagonals",
    name: "Triangles and diagonals",
    description:
      "Vertices and direction matter most here. Establish the rectangle, mark anchor points, then add wedges, arrowheads, saltires, or diagonal bands.",
    countries: facetCountries((flag) =>
      flag.pattern.kind === "czechia" ||
      (flag.pattern.kind === "template" && diagonalTemplates.has(flagPatternTemplateId(flag.pattern)))),
  },
  {
    id: "structure-discs",
    name: "Discs and circular centres",
    description:
      "These designs test scale and placement. Some circles are centred, some offset, and some sit inside more complex fields or emblems.",
    countries: facetCountries((flag) =>
      flag.pattern.kind === "disc" ||
      ["jp", "bd", "br", "in", "la", "ne", "kr", "ar", "palau"].includes(flag.code)),
  },
  {
    id: "structure-emblems",
    name: "Stars, arms and fixed emblems",
    description:
      "Draw the broad field first. These reviewed models add stars, crescents, coats of arms, wheels, leaves, or other fixed symbols after the main geometry.",
    countries: facetCountries((flag) => flagPatternHasEmblem(flag.pattern)),
  },
] satisfies readonly FlagLearningFacet[]);

export interface FlagLearningValidationSummary {
  slug: string;
  totalWords: number;
  occurrences: number;
  density: number;
}

function pageDensity(page: FlagLearningPage) {
  const editorial = flagLearningEditorialText(page);
  const totalWords = editorialWords(editorial).length;
  const keywordWords = editorialWords(page.primaryKeyword).length;
  const occurrences = exactKeywordOccurrences(editorial, page.primaryKeyword);
  return {
    slug: page.slug,
    totalWords,
    occurrences,
    density: totalWords === 0 ? 0 : (occurrences * keywordWords * 100) / totalWords,
  };
}

function learningShingles(page: FlagLearningPage, size = 5) {
  const words = editorialWords(flagLearningEditorialText(page))
    .map((word) => word.toLocaleLowerCase("en-US"));
  const result = new Set<string>();
  for (let index = 0; index <= words.length - size; index += 1) {
    result.add(words.slice(index, index + size).join(" "));
  }
  return result;
}

function learningSharedCopyRatio(left: FlagLearningPage, right: FlagLearningPage) {
  const leftShingles = learningShingles(left);
  const rightShingles = learningShingles(right);
  const smaller = leftShingles.size <= rightShingles.size ? leftShingles : rightShingles;
  const larger = smaller === leftShingles ? rightShingles : leftShingles;
  let shared = 0;
  for (const shingle of smaller) {
    if (larger.has(shingle)) shared += 1;
  }
  return smaller.size === 0 ? 0 : shared / smaller.size;
}

export function validateFlagLearningPages(): readonly FlagLearningValidationSummary[] {
  const errors: string[] = [];
  const pages = [flagLearningHub, ...flagLearningArticles];
  const publishedSlugs = new Set(publishedCountryFlagPages.map((page) => page.slug));
  const slugs = new Set<string>();

  for (const page of pages) {
    if (slugs.has(page.slug)) errors.push(`${page.slug}: duplicate learning slug.`);
    slugs.add(page.slug);
    const summary = pageDensity(page);
    if (summary.totalWords < 800 || summary.totalWords > 1_500) {
      errors.push(`${page.slug}: ${summary.totalWords} editorial words is outside 800–1500.`);
    }
    if (summary.density < 3 || summary.density > 5) {
      errors.push(`${page.slug}: ${summary.density.toFixed(2)}% keyword density is outside 3.00–5.00%.`);
    }
    for (const [field, value] of [
      ["title", page.title],
      ["description", page.description],
      ["H1", page.h1],
    ] as const) {
      if (exactKeywordOccurrences(value, page.primaryKeyword) < 1) {
        errors.push(`${page.slug}: ${field} must contain ${page.primaryKeyword}.`);
      }
    }
    const firstHundred = `${page.h1} ${page.dek}`;
    if (exactKeywordOccurrences(firstHundred, page.primaryKeyword) < 1) {
      errors.push(`${page.slug}: the first 100 editorial words must contain ${page.primaryKeyword}.`);
    }
    for (const sentence of flagLearningEditorialText(page).split(/(?:\n+|(?<=[.!?])\s+)/u)) {
      if (exactKeywordOccurrences(sentence, page.primaryKeyword) > 1) {
        errors.push(`${page.slug}: one sentence repeats the exact keyword.`);
        break;
      }
    }
    for (const relatedSlug of page.relatedFlagSlugs) {
      if (!publishedSlugs.has(relatedSlug)) {
        errors.push(`${page.slug}: related guide ${relatedSlug} is not published.`);
      }
    }
  }

  for (const facet of [...colourFacets, ...structureFacets]) {
    if (facet.countries.length === 0) errors.push(`${facet.id}: facet is empty.`);
    if (new Set(facet.countries.map((country) => country.slug)).size !== facet.countries.length) {
      errors.push(`${facet.id}: facet contains duplicate country links.`);
    }
    for (const country of facet.countries) {
      if (!publishedSlugs.has(country.slug)) {
        errors.push(`${facet.id}: ${country.slug} bypasses the publication gate.`);
      }
    }
  }

  for (let leftIndex = 0; leftIndex < pages.length; leftIndex += 1) {
    for (let rightIndex = leftIndex + 1; rightIndex < pages.length; rightIndex += 1) {
      const left = pages[leftIndex]!;
      const right = pages[rightIndex]!;
      const ratio = learningSharedCopyRatio(left, right);
      if (ratio > 0.2) {
        errors.push(`${left.slug}/${right.slug}: ${(ratio * 100).toFixed(1)}% shared five-word copy exceeds 20%.`);
      }
    }
  }

  if (errors.length > 0) {
    throw new TypeError(`Flag learning content validation failed:\n${errors.join("\n")}`);
  }
  return pages.map(pageDensity);
}
