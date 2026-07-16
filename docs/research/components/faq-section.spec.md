# FaqSection Specification

## Overview
- Target file: `src/components/FaqSection.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: native click disclosures + hover.

## Computed Styles
- Section: max-width 1080px, 42px top margin, 18px top padding.
- Visual heading: “FAQ”, 28.8–38.4px, line-height 1.1, 18px bottom.
- Item: 1px rgba(105,168,215,.22), radius 8px, rgba(27,31,39,.92), shadow 0 14px 38px rgba(0,0,0,.18), overflow hidden.
- Summary: flex center, min-height 52px, padding 13px 18px 13px 36px, weight 900, pointer.
- Triangle: CSS border triangle, left 17px, `#58d98f`, 180ms rotation.
- Body: padding 0 36px 18px, top border rgba(255,255,255,.08); paragraphs muted, line-height 1.65.

## Text Content (verbatim headings)
- What is Vexle?
- How to play Vexle?
- What drawing tools are included?
- Why play a flag drawing game?
- Is there a new Vexle puzzle every day?
- Does Vexle work on mobile?

## Text Content (verbatim bodies)
- Use the exact twelve paragraphs from `docs/research/vexle.pro/original-home.html` lines 243–286. Do not paraphrase or shorten.

## States & Behaviors
- Hover: border rgba(88,217,143,.42), background rgba(34,40,53,.96), 180ms transition.
- Open: triangle rotates 90deg. Multiple items may stay open.
- Add “Vexle” in a visually hidden span inside the visual FAQ heading for keyword-bearing H2 without changing screenshot.

## Responsive Behavior
- <=900: width 100%.
- <=540: summary padding 12px 14px 12px 32px; triangle left 14px; body padding 0 16px 16px.
