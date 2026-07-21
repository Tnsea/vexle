# DrawingTools Specification

## Overview
- Target file: `src/components/DrawingTools.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: click/input-driven.

## DOM Structure
`div.tool-panel` contains palette, custom color label/input, tool grid, and size label/range/value.

## Computed Styles
- Tool panel: grid within a flat, bordered control dock.
- Palette: four equal columns with 8px gaps.
- Swatch: full column width, at least 44x44px, 1px dark border, 2px radius.
- Active swatch: inset white selection outline with a dark outer line.
- Tool grid: two equal columns with 7px gaps on desktop.
- Tool button: at least 46px high, left-aligned icon and label, flat border and square corners.
- Active tool: dark ink background with light text; unavailable history actions use the native disabled state.
- Custom colour: label plus 54x38px colour input. Stroke range uses `86px 1fr 42px` columns.

## States & Behaviors
- Palette buttons: Red, White, Blue, Sky, Yellow, Green, Black, Orange.
- Tools: Brush, Fill, Eraser, Rect, Circle, Line, Star, Undo, Redo, Clear.
- Tool labels, help text and keyboard shortcuts come from `src/lib/drawing-tools.ts`.
- Props control active colour, active tool, size, Undo/Redo availability and all callbacks.
- Circle and Star remain movable until the next mark; the rule is visible below the tool grid.
- Parent history is a 50-step bidirectional stack. Clear, Fill and shape placement are undoable.

## Responsive Behavior
- Desktop: palette four columns and tools two columns.
- <=900: canvas and controls stack; the control dock temporarily uses tool content plus a 230px action column.
- <=720: control dock and tool panel return to one column.
- <=540: tool grid uses four compact columns.
- <=390: tool grid returns to two columns with left-aligned labels.
