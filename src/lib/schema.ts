import { SITE_URL } from "@/lib/site";

export type JsonLdNode = Record<string, unknown>;

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export const WEBSITE_ID = `${SITE_URL}/#website`;
export const ORGANIZATION_ID = `${SITE_URL}/#organization`;
export const GAME_ID = `${SITE_URL}/#game`;

export const websiteSchemaNode: JsonLdNode = {
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: "Vexle",
  alternateName: "vexle.net",
  url: `${SITE_URL}/`,
  description: "Vexle is a daily flag drawing game played in the browser.",
  inLanguage: "en-US",
  publisher: { "@id": ORGANIZATION_ID },
};

export const organizationSchemaNode: JsonLdNode = {
  "@type": "Organization",
  "@id": ORGANIZATION_ID,
  name: "Vexle",
  alternateName: "Vexle Flag Game",
  url: `${SITE_URL}/`,
  description:
    "Vexle makes browser-based flag drawing games for visual geography and memory practice.",
  logo: {
    "@type": "ImageObject",
    "@id": `${SITE_URL}/#logo`,
    url: `${SITE_URL}/seo/icon-512.png`,
    contentUrl: `${SITE_URL}/seo/icon-512.png`,
    width: 512,
    height: 512,
  },
};

export const videoGameSchemaNode: JsonLdNode = {
  "@type": ["VideoGame", "WebApplication"],
  "@id": GAME_ID,
  name: "Vexle - Daily Flag Drawing Game",
  url: `${SITE_URL}/`,
  description:
    "Draw a country flag from memory, reveal the official answer, and compare your result.",
  applicationCategory: "GameApplication",
  operatingSystem: "Web Browser",
  gamePlatform: "Web Browser",
  playMode: "SinglePlayer",
  numberOfPlayers: {
    "@type": "QuantitativeValue",
    value: 1,
  },
  browserRequirements: "Requires a modern browser with Canvas support.",
  isAccessibleForFree: true,
  inLanguage: "en-US",
  isPartOf: { "@id": WEBSITE_ID },
  publisher: { "@id": ORGANIZATION_ID },
};

export function absoluteSiteUrl(path: string): string {
  return new URL(path, `${SITE_URL}/`).toString();
}

export function createBreadcrumbSchemaNode(items: readonly BreadcrumbItem[]): JsonLdNode {
  if (items.length < 2) {
    throw new Error("BreadcrumbList requires at least two items for Google Search eligibility.");
  }

  const pageUrl = absoluteSiteUrl(items.at(-1)?.path ?? "/");

  return {
    "@type": "BreadcrumbList",
    "@id": `${pageUrl}#breadcrumbs`,
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteSiteUrl(item.path),
    })),
  };
}

export function createSchemaGraph(nodes: readonly JsonLdNode[]): JsonLdNode {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}
