# DrawingTools Specification

## Overview
- Target file: `src/components/DrawingTools.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: click/input-driven.

## DOM Structure
`div.tool-panel` contains palette, custom color label/input, tool grid, and size label/range/value.

## Computed Styles
- Tool panel: grid, gap 12px. Desktop >=1100 adds 14px padding, 1px `#343b49` border, 8px radius, rgba(34,40,53,.68).
- Palette/tool grid: flex wrap gap 8px; desktop and <=540 use four equal grid columns.
- Swatch: 38x38, 2px rgba(255,255,255,.2) border, 8px radius.
- Active swatch: white border + 0 0 0 3px rgba(88,217,143,.35).
- Tool button: min-height 42px, padding 8px 12px, background `#2d3340`, white text, weight 900, inset line, 8px radius.
- Active tool: `#d8dde5` background, `#111318` text.
- Custom/size: muted `#aeb7c4`, 13.6px, weight 900, gap 10px.
- Color input: 52x38, transparent, 1px line, 8px radius. Size range width min(260px, 52vw).

## States & Behaviors
- Palette buttons: Red, White, Blue, Sky, Yellow, Green, Black, Orange.
- Tools: Brush, Fill, Eraser, Rect, Circle, Line, Undo, Clear.
- Props control active color, active tool, size, and all callbacks.

## Responsive Behavior
- Desktop >=1100: palette/tool four columns; custom/size three columns `72px 1fr auto`.
- <=540: palette/tool four columns; custom/size `64px 1fr auto`.
- <=380: tool grid two columns; custom/size one column; color input 42px tall.
