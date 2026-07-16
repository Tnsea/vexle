# SiteFooter Specification

## Overview
- Target file: `src/components/SiteFooter.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: external links + focus.

## DOM Structure
`footer.site-footer` with eight `a.footer-badge` elements, each containing a local `<img>`.

## Computed Styles
- Footer: flex wrap, center/center, gap 12px, width min(1320px,100vw - 32px), centered, padding 8px 0 34px.
- Badge links: inline-flex, center, radius 8px, line-height 0.
- Images: block, width auto, max-width 100%, height auto.
- Focus-visible: 3px rgba(88,217,143,.55) outline, 4px offset.

## Assets and links
- SaaSDance `/assets/badges/saasdance.png` 200x54 -> `https://saasdance.com`
- Findly `/assets/badges/findly.svg` 175x55 -> target listing URL
- DeepLaunch `/assets/badges/deeplaunch.svg` 200x54 -> `https://deeplaunch.io`
- Good AI Tools `/assets/badges/good-ai-tools.png` height 54 -> target listing URL
- neeed `/assets/badges/neeed.svg` width 139 -> target listing URL
- Puthusu `/assets/badges/puthusu.svg` 236x54 -> target listing URL
- LaunchBuff `/assets/badges/launchbuff.svg` 256x80 -> `https://launchbuff.com`
- DailyPings `/assets/badges/dailypings.svg` 179x32 -> target listing URL

## Responsive Behavior
- Same flex-wrap behavior at all breakpoints; measured 188px desktop, 233px tablet, about 421px mobile.
