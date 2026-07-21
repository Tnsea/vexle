import type { DrawingTool } from "@/types/game";

export interface DrawingToolDefinition {
  label: string;
  value: DrawingTool;
  shortcut: string;
  help: string;
}

export const DRAWING_TOOLS: readonly DrawingToolDefinition[] = [
  { label: "Brush", value: "brush", shortcut: "B", help: "Draw freehand strokes." },
  { label: "Fill", value: "fill", shortcut: "F", help: "Fill one connected colour region." },
  { label: "Eraser", value: "eraser", shortcut: "E", help: "Paint white over the canvas." },
  { label: "Rect", value: "rect", shortcut: "R", help: "Drag to place a solid rectangle." },
  { label: "Circle", value: "circle", shortcut: "C", help: "Drag to place a movable ellipse." },
  { label: "Line", value: "line", shortcut: "L", help: "Drag between two endpoints." },
  { label: "Star", value: "star", shortcut: "S", help: "Drag to place a movable five-point star." },
] as const;

export const DRAWING_TOOL_SHORTCUT_SUMMARY = DRAWING_TOOLS.map((tool) => tool.shortcut).join(" / ");

const TOOL_BY_SHORTCUT = new Map(
  DRAWING_TOOLS.map((tool) => [tool.shortcut.toLowerCase(), tool.value]),
);

export function drawingToolForShortcut(key: string) {
  return TOOL_BY_SHORTCUT.get(key.toLowerCase()) ?? null;
}

export const DRAWING_TOOL_HELP = DRAWING_TOOLS.map(
  (tool) => `${tool.label} (${tool.shortcut})`,
).join(", ");

export const HISTORY_SHORTCUT_HELP =
  "Undo with Ctrl/Command+Z, redo with Ctrl/Command+Shift+Z or Ctrl+Y, and resize with [ or ].";
