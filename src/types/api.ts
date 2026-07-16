export type GameMode = "daily" | "practice";

export interface ApiStats {
  today: number | null;
  best: number;
  streak: number;
  playedDaily: number;
  practiceCount: number;
}

export interface StoredResult {
  id: number;
  puzzleId: string;
  mode: GameMode;
  flagCode: string;
  country: string;
  score: number;
  algorithmVersion: string;
  createdAt: string;
  drawingDataUrl?: string;
}

export interface PuzzleResponse {
  puzzle: {
    id: string;
    mode: GameMode;
    flagCode: string;
    country: string;
    dateKey?: string;
    startsAt?: string;
    endsAt?: string;
    algorithmVersion: string;
  };
  completed: boolean;
  result: StoredResult | null;
  stats: ApiStats;
}

export interface ResultResponse {
  result: StoredResult;
  stats: ApiStats;
  deduplicated: boolean;
}

export interface StatsResponse {
  stats: ApiStats;
}

export interface DeleteDataResponse {
  deleted: true;
  deletedResults: number;
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
  };
}
