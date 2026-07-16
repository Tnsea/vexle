export type DrawingTool = "brush" | "fill" | "eraser" | "rect" | "circle" | "line";

export interface Point {
  x: number;
  y: number;
}

export interface FlagDefinition {
  code: string;
  country: string;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

export interface GameStats {
  today: number | null;
  best: number;
  streak: number;
}
