import {
  buildTemplateForPattern,
  buildTemplates,
  evaluateBuild,
  type BuildEvaluation,
  type BuildTemplateId,
} from "@/lib/build-mode";
import { findFlag, type FlagCatalogEntry } from "@/lib/flag-catalog";
import { FLAG_TEMPLATE_SET_V1_VERSION } from "@/lib/flag-templates";

export const RECALL_RULES_VERSION = "recall-v1" as const;
export const ARCHIVE_RECALL_SOURCE_VERSION = "archive-recall-v1" as const;
export const RECALL_TEMPLATE_SET_VERSION = FLAG_TEMPLATE_SET_V1_VERSION;
export const RECALL_PRACTICE_RULES_VERSION = RECALL_RULES_VERSION;
export const RECALL_PRACTICE_MAX_POINTS = 450;
export const RECALL_MIN_VALID_RESPONSE_MS = 750;
export const RECALL_MAX_VALID_RESPONSE_MS = 5 * 60_000;

export interface RecallRoundRule {
  round: 1 | 2 | 3;
  flashMs: number;
  multiplier: 1 | 1.5 | 2;
  difficulty: "Easy" | "Medium" | "Hard";
}

export interface PracticeRecallRound extends RecallRoundRule {
  flag: FlagCatalogEntry;
  templateChoices: BuildTemplateId[];
}

export interface RecallRoundScore {
  rulesVersion: typeof RECALL_RULES_VERSION;
  round: number;
  country: string;
  flagCode: string;
  responseMs: number;
  accuracy: number;
  memoryStrength: number;
  basePoints: number;
  multiplier: number;
  points: number;
  evaluation: BuildEvaluation;
}

export const recallRoundRules: readonly RecallRoundRule[] = [
  { round: 1, flashMs: 2_600, multiplier: 1, difficulty: "Easy" },
  { round: 2, flashMs: 2_100, multiplier: 1.5, difficulty: "Medium" },
  { round: 3, flashMs: 1_700, multiplier: 2, difficulty: "Hard" },
] as const;

const roundPools: Record<RecallRoundRule["difficulty"], readonly string[]> = {
  Easy: ["ua", "pl", "at"],
  Medium: ["fr", "de", "jp", "nl"],
  Hard: ["se", "cz", "bd", "dk"],
};

function hashString(value: string) {
  let hash = 2_166_136_261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16_777_619);
  }
  return hash >>> 0;
}

export function recallTemplateChoices(flagCode: string) {
  const flag = findFlag(flagCode);
  if (!flag) throw new Error(`Recall flag ${flagCode} is unavailable.`);
  const correct = buildTemplateForPattern(flag.pattern);
  const family = buildTemplates.find((template) => template.id === correct)?.family;
  const bySeed = (left: BuildTemplateId, right: BuildTemplateId) =>
    hashString(`${flagCode}:${left}`) - hashString(`${flagCode}:${right}`);
  const related = buildTemplates
    .filter((template) => template.id !== correct && template.family === family)
    .map((template) => template.id)
    .sort(bySeed);
  const remaining = buildTemplates
    .filter((template) => template.id !== correct && template.family !== family)
    .map((template) => template.id)
    .sort(bySeed);
  return [correct, ...related, ...remaining].slice(0, 6).sort(bySeed);
}

export function recallRoundsForSeed(
  seed: string,
  packFlagCodes?: readonly string[],
): PracticeRecallRound[] {
  const packOrder = packFlagCodes?.length
    ? [...packFlagCodes].sort(
        (left, right) => hashString(`${seed}:${left}`) - hashString(`${seed}:${right}`),
      )
    : null;
  return recallRoundRules.map((rule) => {
    const pool = packOrder ?? roundPools[rule.difficulty];
    const flagCode = packOrder
      ? pool[(rule.round - 1) % pool.length]
      : pool[hashString(`${seed}:${rule.round}`) % pool.length];
    const flag = findFlag(flagCode);
    if (!flag) throw new Error(`Recall flag ${flagCode} is unavailable.`);
    return {
      ...rule,
      flag,
      templateChoices: recallTemplateChoices(flag.code),
    };
  });
}

export const practiceRecallRounds = recallRoundsForSeed;

export function recallMemoryStrength(responseMs: number) {
  const elapsed = Math.max(0, responseMs);
  if (elapsed <= 2_000) return 100;
  const decayed = 100 - ((Math.min(30_000, elapsed) - 2_000) / 28_000) * 55;
  return Math.round(Math.max(45, decayed));
}

export function scoreRecallRound(
  round: PracticeRecallRound,
  templateId: BuildTemplateId,
  colorsByRegion: Record<string, string>,
  responseMs: number,
): RecallRoundScore {
  const evaluation = evaluateBuild(round.flag.pattern, templateId, colorsByRegion);
  const memoryStrength = recallMemoryStrength(responseMs);
  const basePoints = Math.round((evaluation.score * memoryStrength) / 100);
  const points = Math.round(basePoints * round.multiplier);
  return {
    rulesVersion: RECALL_RULES_VERSION,
    round: round.round,
    country: round.flag.country,
    flagCode: round.flag.code,
    responseMs: Math.max(0, Math.round(responseMs)),
    accuracy: evaluation.score,
    memoryStrength,
    basePoints,
    multiplier: round.multiplier,
    points,
    evaluation,
  };
}

export function recallRank(totalPoints: number) {
  const points = Math.max(0, Math.min(RECALL_PRACTICE_MAX_POINTS, totalPoints));
  if (points >= 405) return "Photographic Memory";
  if (points >= 325) return "Flag Whisperer";
  if (points >= 225) return "Sharp Recall";
  if (points >= 135) return "Fading Memory";
  return "Blink and Missed It";
}

export function correctRecallTemplate(round: PracticeRecallRound) {
  return buildTemplateForPattern(round.flag.pattern);
}
