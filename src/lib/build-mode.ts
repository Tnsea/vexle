import type { FlagPattern } from "@/lib/flag-catalog";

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

export type BuildTemplateId =
  | "horizontal-2"
  | "horizontal-3"
  | "vertical-3"
  | "disc"
  | "nordic"
  | "czechia";

export interface BuildRegion {
  id: string;
  label: string;
}

export interface BuildTemplate {
  id: BuildTemplateId;
  label: string;
  regions: BuildRegion[];
}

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

const regions = (...labels: string[]): BuildRegion[] =>
  labels.map((label, index) => ({ id: `region-${index + 1}`, label }));

export const buildTemplates: BuildTemplate[] = [
  { id: "horizontal-2", label: "2 stripes across", regions: regions("Top", "Bottom") },
  {
    id: "horizontal-3",
    label: "3 stripes across",
    regions: regions("Top", "Middle", "Bottom"),
  },
  {
    id: "vertical-3",
    label: "3 stripes down",
    regions: regions("Left", "Centre", "Right"),
  },
  { id: "disc", label: "Disc on a field", regions: regions("Field", "Disc") },
  { id: "nordic", label: "Nordic cross", regions: regions("Field", "Cross") },
  {
    id: "czechia",
    label: "2 stripes + triangle",
    regions: regions("Top", "Bottom", "Triangle"),
  },
];

export function getBuildTemplate(id: BuildTemplateId) {
  const template = buildTemplates.find((item) => item.id === id);
  if (!template) throw new Error(`Unsupported build template: ${id}`);
  return template;
}

export function buildTemplateForPattern(pattern: FlagPattern): BuildTemplateId {
  if (pattern.kind === "horizontal") {
    return pattern.colors.length === 2 ? "horizontal-2" : "horizontal-3";
  }
  if (pattern.kind === "vertical") return "vertical-3";
  return pattern.kind;
}

function patternColors(pattern: FlagPattern) {
  if (pattern.kind === "horizontal" || pattern.kind === "vertical") return pattern.colors;
  if (pattern.kind === "disc") return [pattern.field, pattern.dot];
  if (pattern.kind === "nordic") return [pattern.field, pattern.cross];
  return ["#ffffff", "#d7141a", "#11457e"];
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
  const targetTemplateId = buildTemplateForPattern(pattern);
  const targetTemplate = getBuildTemplate(targetTemplateId);
  const targetColors = patternColors(pattern).map(nearestBuildColor);
  const guesses = guessedTemplate.regions.map((region) => colorsByRegion[region.id] ?? "");
  const shapeCorrect = templateId === targetTemplateId;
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
