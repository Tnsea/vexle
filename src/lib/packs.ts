import { findFlag, flagPatternTemplateId } from "@/lib/flag-catalog";
import { getFlagTemplate } from "@/lib/flag-templates";
import { growthPacks, type GrowthPackDefinition } from "@/lib/growth-rewards";
import type { PackContentVersion } from "@/types/api";

export const PACK_CONTENT_VERSION = "pack-content-v2" satisfies PackContentVersion;
export const WORLD_SYMBOLS_CONTENT_VERSION = "pack-content-v1" satisfies PackContentVersion;
export const BANDS_AND_STARS_CONTENT_VERSION = "pack-content-v1" satisfies PackContentVersion;
export const CURVES_AND_CONSTELLATIONS_CONTENT_VERSION = "pack-content-v1" satisfies PackContentVersion;
export const HERALDRY_AND_SHAPES_CONTENT_VERSION = "pack-content-v1" satisfies PackContentVersion;
export const PACK_STICKER_SCORE = 85;

export type PackAccessType = "open" | "growth";
export type PackAccent = GrowthPackDefinition["accent"];

export interface PackDefinition {
  key: string;
  slug: string;
  title: string;
  shortDescription: string;
  story: string;
  flagCodes: readonly string[];
  accent: PackAccent;
  accessType: PackAccessType;
  contentVersion: PackContentVersion;
}

const openPacks: readonly PackDefinition[] = [
  {
    key: "open-flag-foundations",
    slug: "flag-foundations",
    title: "Flag Foundations",
    shortDescription: "Ten essential structures, open to every player.",
    story:
      "Start with the visual grammar shared by flags around the world: bands, a disc, crosses, diagonals, a triangle, and a diamond.",
    flagCodes: ["fr", "de", "jp", "se", "cz", "ch", "jm", "tt", "br", "bs"],
    accent: "ink",
    accessType: "open",
    contentVersion: PACK_CONTENT_VERSION,
  },
  {
    key: "open-world-symbols",
    slug: "world-symbols",
    title: "World Symbols",
    shortDescription: "Twelve emblem-rich flags, open to every player.",
    story:
      "Read flags beyond their bands: leaves, wheels, suns, stars, crescents, and crests are supplied as fixed national symbols while you rebuild the color structure from memory.",
    flagCodes: ["ca", "in", "ar", "es", "co", "gh", "sn", "cm", "il", "sg", "ph", "do"],
    accent: "gold",
    accessType: "open",
    contentVersion: WORLD_SYMBOLS_CONTENT_VERSION,
  },
  {
    key: "open-bands-and-stars",
    slug: "bands-and-stars",
    title: "Bands & Stars",
    shortDescription: "Eight bold banded flags, open to every player.",
    story:
      "Rebuild strong horizontal and vertical bands, then use fixed stars, discs, and a hoist triangle to read how simple geometry creates distinctive national flags.",
    flagCodes: ["ye", "bo", "pe", "bf", "jo", "ne", "la", "mm"],
    accent: "red",
    accessType: "open",
    contentVersion: BANDS_AND_STARS_CONTENT_VERSION,
  },
  {
    key: "open-curves-and-constellations",
    slug: "curves-and-constellations",
    title: "Curves & Constellations",
    shortDescription: "Eight crescents, stars, and layered symbols, open to every player.",
    story:
      "Follow repeated star fields, open crescents, a continuous pentagram, and balanced national geometry while Vexle supplies fixed symbols over each editable colour structure.",
    flagCodes: ["cn", "us", "za", "tr", "pk", "ma", "dz", "kr"],
    accent: "blue",
    accessType: "open",
    contentVersion: CURVES_AND_CONSTELLATIONS_CONTENT_VERSION,
  },
  {
    key: "open-heraldry-and-shapes",
    slug: "heraldry-and-shapes",
    title: "Heraldry & Shapes",
    shortDescription: "Three intricate emblems and silhouettes, open to every player.",
    story:
      "Study a complete armillary emblem, Croatia's five-shield crown, and Nepal's constitutional double-pennon silhouette while Vexle keeps every fixed national detail aligned with the editable colour structure.",
    flagCodes: ["pt", "hr", "np"],
    accent: "green",
    accessType: "open",
    contentVersion: HERALDRY_AND_SHAPES_CONTENT_VERSION,
  },
] as const;

function growthDefinition(pack: GrowthPackDefinition): PackDefinition {
  return {
    key: pack.key,
    slug: pack.key,
    title: pack.title,
    shortDescription: pack.description,
    story: `${pack.description} Complete any mode, improve your best scores, and earn a Sticker at ${PACK_STICKER_SCORE}% or above.`,
    flagCodes: pack.flagCodes,
    accent: pack.accent,
    accessType: "growth",
    contentVersion: PACK_CONTENT_VERSION,
  };
}

export const packCatalog: readonly PackDefinition[] = [
  ...openPacks,
  ...growthPacks.map(growthDefinition),
];

export function findPack(value: string) {
  return packCatalog.find((pack) => pack.slug === value || pack.key === value);
}

export function packCountries(pack: PackDefinition) {
  return pack.flagCodes.map((code) => {
    const flag = findFlag(code);
    if (!flag) throw new Error(`Pack ${pack.key} references unsupported flag ${code}.`);
    return flag;
  });
}

export function packTemplateIds(pack: PackDefinition) {
  return [...new Set(packCountries(pack).map((flag) => flagPatternTemplateId(flag.pattern)))];
}

export function packTemplateFamilies(pack: PackDefinition) {
  return [...new Set(packTemplateIds(pack).map((templateId) => getFlagTemplate(templateId).family))];
}

export function packMatchesQuery(pack: PackDefinition, query: string) {
  const normalized = query.trim().toLocaleLowerCase();
  if (!normalized) return true;
  const searchable = [
    pack.title,
    pack.shortDescription,
    pack.story,
    ...packCountries(pack).map((flag) => flag.country),
  ]
    .join(" ")
    .toLocaleLowerCase();
  return searchable.includes(normalized);
}

export function packFlagAt(pack: PackDefinition, position: number) {
  const safePosition = Math.min(pack.flagCodes.length, Math.max(1, Math.floor(position)));
  const code = pack.flagCodes[safePosition - 1];
  const flag = code ? findFlag(code) : undefined;
  if (!flag) throw new Error(`Pack ${pack.key} position ${safePosition} is unavailable.`);
  return { flag, position: safePosition };
}

export function parsePackPuzzleId(puzzleId: string) {
  const match = /^pack:([a-z0-9-]{3,80}):(\d{1,3}):([a-z]{2})$/.exec(puzzleId);
  if (!match) return null;
  const pack = findPack(match[1]);
  const position = Number(match[2]);
  if (!pack || !Number.isSafeInteger(position) || position < 1 || position > pack.flagCodes.length) {
    return null;
  }
  const resolved = packFlagAt(pack, position);
  if (resolved.flag.code !== match[3]) return null;
  return { pack, flag: resolved.flag, position };
}

export function resolvePackContentFlag(
  packKey: string,
  contentVersion: string,
  position: number,
) {
  const pack = findPack(packKey);
  if (
    !pack ||
    pack.contentVersion !== contentVersion ||
    !Number.isSafeInteger(position) ||
    position < 1 ||
    position > pack.flagCodes.length
  ) {
    return null;
  }
  const code = pack.flagCodes[position - 1];
  const flag = code ? findFlag(code) : undefined;
  return flag ? { pack, flag, position } : null;
}

export function packPuzzleId(pack: PackDefinition, position: number) {
  const resolved = packFlagAt(pack, position);
  return `pack:${pack.key}:${resolved.position}:${resolved.flag.code}`;
}
