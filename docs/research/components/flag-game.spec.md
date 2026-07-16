# FlagGame Specification

## Overview
- Target file: `src/components/FlagGame.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: pointer + click + keyboard + daily time state.

## DOM Structure
`section.board.vexle-board > section.game-panel.vexle-game`, containing game head, prompt, DrawingCanvas, DrawingTools, action row, ResultPanel.

## Computed Styles
- Board grid centers children. Game width min(980px,100%), grid gap 16px, 18px padding, 1px `#343b49`, radius 8px, rgba(27,31,39,.94), shadow 0 24px 70px rgba(0,0,0,.28).
- Head: flex, center, space-between, gap 12px.
- Eyebrow: blue `#69a8d7`, 12.48px, weight 900, uppercase, 4px bottom.
- Title: clamp 25.6–37.6px, weight 950, line-height 1.
- Prompt: centered grid, gap 4px, 14px padding, line border, panel-2, radius 8px.
- Country: clamp 32–64px, weight 950, line-height 1.
- Actions: flex wrap, space-between, gap 8px. Submit min 170px, 10x18 padding, `#58d98f`, dark text. Practice outlined transparent.

## Content and Logic
- Flags and exact colors/functions match `docs/research/vexle.pro/original-app.js` (16 flags).
- Daily mode deterministic from 2026-01-01; practice random and not same as current.
- Full canvas logic: brush/fill/eraser/rect/circle/line, 25-step undo, clear, shortcuts, compare every 12px.
- localStorage key `vexle_daily_draw`; save daily score/image/best/streak once.
- Text: Daily flag draw; Vexle; Draw the flag of; status messages; Reveal & compare; Practice another.

## Responsive Behavior
- >=1100: panel 1220px, 20px padding, grid `1fr 330px`; head/prompt/result span full width; canvas left; tools/actions right.
- <=540: gap 12px, padding 12px; head top aligned; title max 30.4px; actions stack.
- <=380: padding 9px.
