# SiteFooter Specification

## Overview
- Target file: `src/components/SiteFooter.tsx`
- Interaction model: internal navigation, external featured-directory links, hover and focus.

## DOM Structure
`footer.site-footer` contains brand copy, an internal navigation, six featured-directory
links, and a copyright/no-account-required row.

## Computed Styles
- Footer: flex wrap, center/center, gap 12px, width min(1320px,100vw - 32px), centered, padding 8px 0 34px.
- Badge links: inline-flex, center, radius 8px, line-height 0.
- Images: block, width auto, max-width 100%, height auto.
- Focus-visible: 3px rgba(88,217,143,.55) outline, 4px offset.

## Internal links

- Play, Flag Drawing, Drawing Website, Packs, Archive, Map, Gallery, Stats, Ranking, Account, About, Privacy, Terms.
- Map and Gallery point to `/map/` and `/gallery/`; Account points to `/account/`. Their presence must not imply that an account is required to play.

## Featured links

- DailyPings, Neeed Directory, LaunchBuff, MarketingDB, SaaSTool, and Findly.tools.
- External links use `target=_blank` and `rel=noopener`; local badge assets are preferred when available.

## Responsive Behavior
- The main footer stacks on narrow screens; internal links remain a two-column grid.
- Featured links wrap without widening the document. The final meta row becomes a small grid on mobile.
