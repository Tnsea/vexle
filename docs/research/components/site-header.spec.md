# SiteHeader Specification

## Overview
- Target file: `src/components/SiteHeader.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: link + hover/focus; sticky on scroll; account state hydrates through a private read-only endpoint.

## DOM Structure
`header.site-header > nav.primary-nav[aria-label=primary] > brand + div.nav-links > core links + account actions`.

## Computed Styles
- Header: sticky, top 0, z-index 30, width 100%, border-bottom 1px solid rgba(255,255,255,.08), background rgba(17,19,24,.94), backdrop-filter blur(10px).
- Desktop nav: flex, center, space-between, gap 24px, width min(1320px, 100vw - 40px), min-height 60px, centered.
- Brand: 18.4px, weight 900, `#f4f6f8`, no underline.
- Links: padding 8px 10px, radius 8px, `#aeb7c4`, 15.36px, weight 800, gap 8px.
- Play: min-width 74px, white background, `#171b22`, centered.

## States & Behaviors
- Sticky style is constant at scrollY 0 and 720; no extra transition.
- Hover/focus: standard links become `#f4f6f8`; Play background becomes white.
- Play is active and has `aria-current=page`.
- While account state loads, render a neutral fixed-width Skeleton so authenticated players never see a false `Log in` flash.
- Anonymous players see `Log in` only. Connected players see `Account` plus a secondary `Log out` Button.
- `Log out` posts to the existing same-origin OAuth sign-out route, disables while pending, reports failure accessibly, and reloads the current page after success.
- If account-state reading fails, show a safe `Account` link without claiming that the player is signed in or out.
- The lightweight account-state read must use an existing valid session only; it must not create an anonymous session or fetch the full private account summary.

## Text Content
- Persistent labels: Vexle; Play; Flags.
- Anonymous account label: Log in. Connected account labels: Account; Log out.
- Account and Log in point to `/account/`; active connected account-family pages use `aria-current=page` and `nav-active`.

## Responsive Behavior
- <=900: min-height 64px, padding 8px 0, gap 14px; links one scrolling row, min-height 44px.
- <=540: nav width 100vw - 24px, gap 10px; link font 14.08px, padding 7px 9px.
- <=380: nav width 100vw - 16px; brand 16px; links 13.12px.
- The navigation remains one horizontal scroll row; adding Account must not widen the document.
