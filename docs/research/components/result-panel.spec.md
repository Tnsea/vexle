# ResultPanel Specification

## Overview
- Target file: `src/components/ResultPanel.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Screenshot state: `docs/design-references/vexle.pro/mobile-reveal-state.png`
- Interaction model: parent-controlled result state.

## DOM Structure
`section.result-panel > div.compare-grid(two figures/canvases) + div.score-readout + div.stats-row`.

## Computed Styles
- Panel: grid, gap 14px, padding-top 12px, 1px top border.
- Compare: two equal columns, gap 12px; figures margin 0, position relative.
- Canvases: width 100%, white, 1px line, 8px radius.
- Empty preview overlay: `?`, inset 1px 1px 31px, light gradient, `#a3adbc`, 48–88px, weight 900.
- Caption: 6px top margin, muted, weight 900, centered.
- Score: centered grid, gap 2px, 12px padding, line border, panel-2 background, 8px radius.
- Score number: clamp 38.4–73.6px; line-height 1. Message muted, weight 800.
- Stats: three equal columns, gap 8px. Cards min-height 64px, 10px padding, line border, panel-2, 8px radius.

## States & Behaviors
- Props: country, score, message, stats, empty flag, hidden flag, two canvas refs.
- Empty adds `is-empty` to both figures. Revealed removes it and parent draws both canvases.
- Preserve target `hidden` class behavior and `aria-label=result`.

## Responsive Behavior
- >=1100: result grid is `1fr 300px`; score occupies right column; stats span both.
- <=540: comparison becomes one column; score padding 10px; stats gap 6px and compact type.
