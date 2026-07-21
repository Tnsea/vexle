import type { DrawingTool, Point } from "@/types/game";

export type ShapeTool = Extract<DrawingTool, "rect" | "circle" | "line" | "star">;
export type AdjustableShapeTool = Extract<ShapeTool, "circle" | "star">;

export interface ShapeGeometry {
  tool: ShapeTool;
  from: Point;
  to: Point;
}

export function isShapeTool(tool: DrawingTool): tool is ShapeTool {
  return tool === "rect" || tool === "circle" || tool === "line" || tool === "star";
}

export function isAdjustableShapeTool(tool: DrawingTool): tool is AdjustableShapeTool {
  return tool === "circle" || tool === "star";
}

export function shapeBounds(geometry: ShapeGeometry) {
  return {
    x: Math.min(geometry.from.x, geometry.to.x),
    y: Math.min(geometry.from.y, geometry.to.y),
    width: Math.abs(geometry.to.x - geometry.from.x),
    height: Math.abs(geometry.to.y - geometry.from.y),
  };
}

export function isPointInsideAdjustableShape(
  geometry: ShapeGeometry,
  point: Point,
  padding = 12,
) {
  if (!isAdjustableShapeTool(geometry.tool)) return false;
  const bounds = shapeBounds(geometry);
  return (
    point.x >= bounds.x - padding &&
    point.x <= bounds.x + bounds.width + padding &&
    point.y >= bounds.y - padding &&
    point.y <= bounds.y + bounds.height + padding
  );
}

export function translateShape(geometry: ShapeGeometry, deltaX: number, deltaY: number) {
  return {
    ...geometry,
    from: { x: geometry.from.x + deltaX, y: geometry.from.y + deltaY },
    to: { x: geometry.to.x + deltaX, y: geometry.to.y + deltaY },
  };
}

export function starVertices(geometry: ShapeGeometry) {
  const bounds = shapeBounds(geometry);
  const centerX = bounds.x + bounds.width / 2;
  const centerY = bounds.y + bounds.height / 2;
  const outerRadiusX = bounds.width / 2;
  const outerRadiusY = bounds.height / 2;
  const innerScale = 0.42;
  const vertices: Point[] = [];

  for (let index = 0; index < 10; index += 1) {
    const outer = index % 2 === 0;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    vertices.push({
      x: centerX + Math.cos(angle) * outerRadiusX * (outer ? 1 : innerScale),
      y: centerY + Math.sin(angle) * outerRadiusY * (outer ? 1 : innerScale),
    });
  }

  return vertices;
}
