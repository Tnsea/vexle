import {
  flagPatternHasEmblem,
  flagPatternPaletteColors,
  flagPatternTemplateId,
  type FlagCatalogEntry,
  type FlagPattern,
} from "@/lib/flag-catalog";
import { getFlagTemplate } from "@/lib/flag-templates";
import type { PracticeHint } from "@/types/api";

export const PRACTICE_HINT_RULES_VERSION = "practice-hint-v2";

function colorsForPattern(pattern: FlagPattern) {
  return flagPatternPaletteColors(pattern);
}

function structureForPattern(pattern: FlagPattern) {
  return getFlagTemplate(flagPatternTemplateId(pattern)).label;
}

export function practiceHintForFlag(flag: FlagCatalogEntry): PracticeHint {
  return {
    structure: structureForPattern(flag.pattern),
    colorCount: new Set(colorsForPattern(flag.pattern).map((color) => color.toLowerCase())).size,
    hasEmblem: flagPatternHasEmblem(flag.pattern),
    rulesVersion: PRACTICE_HINT_RULES_VERSION,
  };
}
