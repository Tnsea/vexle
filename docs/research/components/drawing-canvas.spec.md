# DrawingCanvas Specification

## Overview
- Target file: `src/components/DrawingCanvas.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: pointer-driven.

## DOM Structure
`div.draw-stage#drawStage` contains a canvas metadata row, a bordered surface, and `canvas#drawCanvas[width=900][height=540][aria-label="Draw the prompted national flag here"]`.

## Computed Styles
- Surface: 7px padding, 1px strong border, muted background, hard offset shadow.
- Canvas: block, width 100%, height auto, 5/3 aspect ratio, white background, crosshair cursor and `touch-action: none`.
- Desktop: stage occupies the flexible left game column beside a 304px control dock.
- <=900: stage and control dock stack vertically.

## States & Behaviors
- Forward canvas ref and pointer down/move/up/cancel handlers supplied by parent.
- No internal state and no generated placeholder.
- Parent performs brush, fill, eraser, shape preview, Star rendering, 50-step Undo/Redo, Clear and scoring.
- Parent retains newly placed Circle and Star geometry for pointer movement until the next mark commits it.

## Responsive Behavior
- Canvas keeps a 5/3 aspect ratio at every breakpoint.
- <=540px: surface padding drops from 7px to 4px and its hard shadow is reduced.
