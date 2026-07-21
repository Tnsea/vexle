import { brazilFlagPage } from "./brazil";
import { canadaFlagPage } from "./canada";
import { franceFlagPage } from "./france";
import { germanyFlagPage } from "./germany";
import { greeceFlagPage } from "./greece";
import { indiaFlagPage } from "./india";
import { italyFlagPage } from "./italy";
import { japanFlagPage } from "./japan";
import { unitedKingdomFlagPage } from "./united-kingdom";
import { unitedStatesFlagPage } from "./united-states";
import type { CountryFlagPage } from "./schema";

export const countryFlagPages = Object.freeze([
  greeceFlagPage,
  franceFlagPage,
  unitedStatesFlagPage,
  indiaFlagPage,
  canadaFlagPage,
  unitedKingdomFlagPage,
  japanFlagPage,
  germanyFlagPage,
  brazilFlagPage,
  italyFlagPage,
] satisfies readonly CountryFlagPage[]);

export const publishedCountryFlagPages = Object.freeze(
  countryFlagPages.filter((page) => page.status === "published"),
);

export function findCountryFlagPage(slug: string) {
  return countryFlagPages.find((page) => page.slug === slug);
}

export function countryFlagPreviewEnabled() {
  return process.env.NODE_ENV !== "production" ||
    process.env.VEXLE_COUNTRY_PAGE_PREVIEW === "1";
}

export function countryFlagPageIsPublic(page: CountryFlagPage) {
  return page.status === "published";
}

export function countryFlagPageIsAccessible(page: CountryFlagPage) {
  return countryFlagPageIsPublic(page) || countryFlagPreviewEnabled();
}
