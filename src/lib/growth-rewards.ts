export const GROWTH_RULES_VERSION = "growth-v2" as const;
export const GROWTH_GUARANTEE_STEPS = 12;
export const GROWTH_PRACTICE_DAILY_CAP = 6;
export const GROWTH_ARCHIVE_PLAY_INTERVAL = 5;
export const GROWTH_STARTER_THRESHOLD = 6;
export const GROWTH_STARTER_PACK_KEY = "starter-world-basics";

export interface GrowthPackDefinition {
  key: string;
  title: string;
  description: string;
  flagCodes: readonly string[];
  accent: "red" | "blue" | "green" | "gold" | "ink" | "sky";
  starter?: boolean;
}

export const growthPacks: readonly GrowthPackDefinition[] = [
  {
    key: GROWTH_STARTER_PACK_KEY,
    title: "World Basics",
    description: "Eight bold structures spanning bands, a disc, a cross, and a triangle.",
    flagCodes: ["fr", "de", "ie", "jp", "ua", "se", "cz", "ch"],
    accent: "red",
    starter: true,
  },
  {
    key: "growth-nordic-crosses",
    title: "Nordic Crosses",
    description: "Train simple and layered offset crosses from all five Nordic countries.",
    flagCodes: ["se", "fi", "dk", "no", "is"],
    accent: "blue",
  },
  {
    key: "growth-tricolour-studio",
    title: "Tricolour Studio",
    description: "Compare ten close vertical tricolours by order, contrast, and repetition.",
    flagCodes: ["fr", "it", "be", "ie", "ng", "ro", "td", "ml", "gn", "ci"],
    accent: "green",
  },
  {
    key: "growth-bands-borders",
    title: "Bands & Borders",
    description: "Seventeen horizontal flags, from two-band foundations to regional colour families.",
    flagCodes: ["de", "nl", "at", "ua", "pl", "hu", "ru", "bg", "ee", "lt", "lv", "lu", "sl", "ga", "am", "id", "mc"],
    accent: "gold",
  },
  {
    key: "growth-circle-focus",
    title: "Circle Focus",
    description: "Disc placement practice with centred and deliberately offset circles.",
    flagCodes: ["jp", "bd", "pw"],
    accent: "red",
  },
  {
    key: "growth-structure-switch",
    title: "Structure Switch",
    description: "Move across twenty triangle, canton, hoist, diagonal, quartered, and focus layouts.",
    flagCodes: ["cz", "bs", "ps", "sd", "jm", "gb", "ch", "cl", "mg", "bj", "ae", "kw", "tt", "tz", "cg", "pg", "pa", "br", "mu", "th"],
    accent: "ink",
  },
  {
    key: "growth-colour-memory",
    title: "Colour Memory",
    description: "A fifteen-flag mixed set built around close colour order and placement decisions.",
    flagCodes: ["bd", "ng", "nl", "dk", "it", "th", "cr", "bw", "gm", "ee", "lt", "ci", "ae", "tt", "br"],
    accent: "sky",
  },
] as const;

export const growthPackKeys = growthPacks.map((pack) => pack.key);

export function findGrowthPack(key: string) {
  return growthPacks.find((pack) => pack.key === key);
}

export function growthChanceBasisPoints(stepsSinceUnlock: number) {
  const steps = Math.max(0, Math.floor(stepsSinceUnlock));
  if (steps >= GROWTH_GUARANTEE_STEPS) return 10_000;
  if (steps === 0) return 0;
  return 800 + 400 * (steps - 1);
}

export function nextGrowthChancePercent(stepsSinceUnlock: number) {
  const projected = Math.min(GROWTH_GUARANTEE_STEPS, Math.max(0, stepsSinceUnlock) + 1);
  return growthChanceBasisPoints(projected) / 100;
}
