export const SCORE_BREAKDOWN_VERSION = "score-breakdown-v3";

export type ScoreComponentKey =
  | "placement"
  | "palette"
  | "proportion"
  | "edges"
  | "structure"
  | "emblem"
  | "motif";

export interface ScoreComponent {
  key: ScoreComponentKey;
  score: number;
  weight: number;
}

export interface ScoreBreakdown {
  version: string;
  components: ScoreComponent[];
}
