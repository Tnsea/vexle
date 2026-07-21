export const GRADE_CONFIG_VERSION = "grade-table-v1";

export type GradeLabel = "S+" | "S" | "A+" | "A" | "B" | "C" | "D" | "F";

export interface GradeBand {
  minimumScore: number;
  label: GradeLabel;
}

export const GRADE_BANDS: readonly GradeBand[] = [
  { minimumScore: 98, label: "S+" },
  { minimumScore: 95, label: "S" },
  { minimumScore: 90, label: "A+" },
  { minimumScore: 85, label: "A" },
  { minimumScore: 70, label: "B" },
  { minimumScore: 55, label: "C" },
  { minimumScore: 40, label: "D" },
  { minimumScore: 0, label: "F" },
] as const;

export const GRADE_CONFIGS = {
  [GRADE_CONFIG_VERSION]: {
    version: GRADE_CONFIG_VERSION,
    bands: GRADE_BANDS,
  },
} as const;

export type GradeConfigVersion = keyof typeof GRADE_CONFIGS;

const GRADE_LABELS = new Set<GradeLabel>(GRADE_BANDS.map((band) => band.label));

export function isGradeLabel(value: unknown): value is GradeLabel {
  return typeof value === "string" && GRADE_LABELS.has(value as GradeLabel);
}

export function isGradeConfigVersion(value: unknown): value is GradeConfigVersion {
  return typeof value === "string" && Object.hasOwn(GRADE_CONFIGS, value);
}

export function gradeForScore(
  score: number,
  version: GradeConfigVersion = GRADE_CONFIG_VERSION,
): GradeLabel {
  const normalizedScore = Math.max(0, Math.min(100, Math.round(score)));
  return GRADE_CONFIGS[version].bands.find(
    (band) => normalizedScore >= band.minimumScore,
  )?.label ?? "F";
}

export function currentGradeSnapshot(score: number) {
  return {
    label: gradeForScore(score, GRADE_CONFIG_VERSION),
    version: GRADE_CONFIG_VERSION,
  } as const;
}
