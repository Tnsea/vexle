# DrawingCanvas Specification

## Overview
- Target file: `src/components/DrawingCanvas.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: pointer-driven.

## DOM Structure
`div.draw-stage#drawStage > canvas#drawCanvas[width=900][height=540][aria-label=Drawing canvas]`.

## Computed Styles
- Stage: overflow hidden, 1px `#343b49` border, 8px radius, checkerboard gradients over `#151922`.
- Canvas: block, width 100%, height auto, 5/3 aspect ratio, background white, touch-action none.
- Desktop at 1440: stage is the left game column; canvas displayed about 830x498.
- Mobile at 390: content width 346px; canvas displayed 346x207.6px.

## States & Behaviors
- Forward canvas ref and pointer down/move/up/cancel handlers supplied by parent.
- No internal state and no generated placeholder.
- Parent performs brush, fill, eraser, shape preview, undo, clear, and scoring.

## Responsive Behavior
- <=380px: aspect ratio switches to 4/3.
