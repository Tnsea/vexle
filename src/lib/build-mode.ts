import {
  flagPatternColors,
  flagPatternTemplateId,
  type FlagPattern,
} from "@/lib/flag-catalog";
import {
  FLAG_TEMPLATE_SET_V1_IDS,
  FLAG_TEMPLATE_SET_V1_VERSION,
  getFlagTemplate,
  type FlagTemplateDefinition,
  type FlagTemplateSetV1Id,
  type FlagTemplateRegion,
} from "@/lib/flag-templates";

export const buildPalette = [
  { name: "Red", value: "#d7141a" },
  { name: "White", value: "#ffffff" },
  { name: "Blue", value: "#13338b" },
  { name: "Sky blue", value: "#4ea3dd" },
  { name: "Yellow", value: "#fcd116" },
  { name: "Green", value: "#0a8a3e" },
  { name: "Black", value: "#111111" },
  { name: "Orange", value: "#f77f00" },
] as const;

export type BuildTemplateId = FlagTemplateSetV1Id | "czechia";
export type BuildRegion = FlagTemplateRegion;
export type BuildTemplate = Omit<FlagTemplateDefinition, "id"> & {
  id: FlagTemplateSetV1Id;
};

export type BuildFeedbackStatus = "correct" | "misplaced" | "absent";

export interface BuildEvaluation {
  score: number;
  shapeCorrect: boolean;
  feedback: Array<{
    regionId: string;
    label: string;
    color: string;
    status: BuildFeedbackStatus;
  }>;
}

export const BUILD_TEMPLATE_SET_VERSION = FLAG_TEMPLATE_SET_V1_VERSION;
export const buildTemplates: readonly BuildTemplate[] = FLAG_TEMPLATE_SET_V1_IDS.map(
  (templateId) => getFlagTemplate(templateId) as BuildTemplate,
);

export function isBuildTemplateId(value: string): value is BuildTemplateId {
  return value === "czechia" ||
    (FLAG_TEMPLATE_SET_V1_IDS as readonly string[]).includes(value);
}

export function isBuildPaletteColor(value: string) {
  return buildPalette.some((color) => color.value === value.toLowerCase());
}

export function getBuildTemplate(id: BuildTemplateId): BuildTemplate {
  return getFlagTemplate(id === "czechia" ? "triangle-bands-2" : id) as BuildTemplate;
}

export function normalizeBuildTemplateId(id: BuildTemplateId): FlagTemplateSetV1Id {
  return id === "czechia" ? "triangle-bands-2" : id;
}

export function isBuildPatternSupported(pattern: FlagPattern) {
  return isBuildTemplateId(flagPatternTemplateId(pattern));
}

export function buildTemplateForPattern(pattern: FlagPattern): BuildTemplateId {
  const templateId = flagPatternTemplateId(pattern);
  if (!isBuildTemplateId(templateId)) {
    throw new RangeError(`Template ${templateId} is not part of the frozen Build v1 set.`);
  }
  return templateId;
}

function patternColors(pattern: FlagPattern) {
  return flagPatternColors(pattern);
}

function hexToRgb(hex: string) {
  const value = hex.replace("#", "");
  return [0, 2, 4].map((offset) => Number.parseInt(value.slice(offset, offset + 2), 16));
}

export function nearestBuildColor(hex: string) {
  const target = hexToRgb(hex);
  return buildPalette.reduce(
    (nearest, candidate) => {
      const rgb = hexToRgb(candidate.value);
      const distance = Math.hypot(
        target[0] - rgb[0],
        target[1] - rgb[1],
        target[2] - rgb[2],
      );
      return distance < nearest.distance ? { value: candidate.value, distance } : nearest;
    },
    { value: buildPalette[0].value as string, distance: Number.POSITIVE_INFINITY },
  ).value;
}

export function targetBuildColors(pattern: FlagPattern) {
  const template = getBuildTemplate(buildTemplateForPattern(pattern));
  const colors = patternColors(pattern).map(nearestBuildColor);
  return Object.fromEntries(template.regions.map((region, index) => [region.id, colors[index]]));
}

export function evaluateBuild(
  pattern: FlagPattern,
  templateId: BuildTemplateId,
  colorsByRegion: Record<string, string>,
): BuildEvaluation {
  const guessedTemplate = getBuildTemplate(templateId);
  const normalizedTemplateId = normalizeBuildTemplateId(templateId);
  const targetTemplateId = buildTemplateForPattern(pattern);
  const targetTemplate = getBuildTemplate(targetTemplateId);
  const targetColors = patternColors(pattern).map(nearestBuildColor);
  const guesses = guessedTemplate.regions.map((region) => colorsByRegion[region.id] ?? "");
  const shapeCorrect = normalizedTemplateId === targetTemplateId;
  const statuses: BuildFeedbackStatus[] = guesses.map(() => "absent");
  const remaining = new Map<string, number>();

  targetColors.forEach((color, index) => {
    if (shapeCorrect && guesses[index] === color) {
      statuses[index] = "correct";
      return;
    }
    remaining.set(color, (remaining.get(color) ?? 0) + 1);
  });

  guesses.forEach((color, index) => {
    if (!color || statuses[index] === "correct") return;
    const count = remaining.get(color) ?? 0;
    if (count > 0) {
      statuses[index] = "misplaced";
      remaining.set(color, count - 1);
    }
  });

  const colorPoints = statuses.reduce(
    (total, status) => total + (status === "correct" ? 1 : status === "misplaced" ? 0.35 : 0),
    0,
  );
  const colorAccuracy = colorPoints / Math.max(targetTemplate.regions.length, guesses.length, 1);
  const score = Math.min(100, Math.round((shapeCorrect ? 35 : 0) + colorAccuracy * 65));

  return {
    score,
    shapeCorrect,
    feedback: guessedTemplate.regions.map((region, index) => ({
      regionId: region.id,
      label: region.label,
      color: guesses[index],
      status: statuses[index],
    })),
  };
}
