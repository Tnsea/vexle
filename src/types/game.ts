export type DrawingTool = "brush" | "fill" | "eraser" | "rect" | "circle" | "line" | "star";

export interface Point {
  x: number;
  y: number;
}

export type FlagModelDetail = "complete" | "structural";

/**
 * Coordinates in the shared 300 x 180 flag-design space. Keeping masks in the
 * same space as templates and fixed symbols lets renderers and scoring use one
 * immutable geometry source at every output resolution.
 */
export type FlagMaskPoint = readonly [x: number, y: number];

export interface FlagMaskPolygon {
  outer: readonly FlagMaskPoint[];
  holes?: readonly (readonly FlagMaskPoint[])[];
}

export interface FlagValidMask {
  version: "flag-valid-mask-v1";
  /** Polygons are unioned; each polygon may subtract zero or more holes. */
  polygons: readonly FlagMaskPolygon[];
}

/**
 * Transitional extension for flag patterns. It can be intersected with the
 * current catalog FlagPattern until the catalog itself publishes masked flags.
 */
export interface FlagValidMaskCarrier {
  validMask?: FlagValidMask;
}

export interface FlagDefinition {
  code: string;
  country: string;
  modelDetail: FlagModelDetail;
  /** Shared non-rectangular surface used by drawing, previews, replay, and exports. */
  validMask?: FlagValidMask;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
}

export interface GameStats {
  today: number | null;
  best: number;
  streak: number;
}
