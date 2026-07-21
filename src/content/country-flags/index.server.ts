import { brazilFlagPage } from "./brazil";
import { canadaFlagPage } from "./canada";
import { denmarkFlagPage } from "./denmark";
import { finlandFlagPage } from "./finland";
import { franceFlagPage } from "./france";
import { germanyFlagPage } from "./germany";
import { greeceFlagPage } from "./greece";
import { indiaFlagPage } from "./india";
import { irelandFlagPage } from "./ireland";
import { italyFlagPage } from "./italy";
import { japanFlagPage } from "./japan";
import { netherlandsFlagPage } from "./netherlands";
import { norwayFlagPage } from "./norway";
import { polandFlagPage } from "./poland";
import { spainFlagPage } from "./spain";
import { swedenFlagPage } from "./sweden";
import { switzerlandFlagPage } from "./switzerland";
import { ukraineFlagPage } from "./ukraine";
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
  spainFlagPage,
  switzerlandFlagPage,
  swedenFlagPage,
  norwayFlagPage,
  denmarkFlagPage,
  finlandFlagPage,
  irelandFlagPage,
  netherlandsFlagPage,
  ukraineFlagPage,
  polandFlagPage,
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
