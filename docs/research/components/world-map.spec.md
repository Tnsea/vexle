# World Map Specification

## Overview
- Routes: `/map/`, `GET /api/v1/map/me`, `POST /api/v1/map/share`.
- Target: 247 editorial geography entities from `@svg-maps/world` v2.
- Progress: a saved Daily, Practice, Pack Draw, or Archive Draw score of 85% or higher lights the matching entity. Recall, Build, Party, sharing, invitations, and profile actions never light a place.

## Geography policy
- Exclude Bouvet Island, Heard Island and McDonald Islands, Glorioso Islands, and Juan de Nova Island.
- Group the six `um-*` U.S. Minor Outlying Island shapes as one entity.
- Keep map source attribution and the version `svg-maps-world-v2-editorial-247` visible.
- The current `flag-model-v3` catalog makes 89 of 247 entities playable; the frozen historical `flag-model-v2` and `flag-model-v1` catalogs remain 86 and 78 respectively. All other configured entities remain visible as “not yet playable.” Increment 22's eight additions come from `Bands & Stars`, Increment 24's eight from `Curves & Constellations`, and Increment 25's `pt/hr/np` from the fifth Open Pack `open-heraldry-and-shapes` / `Heraldry & Shapes`.
- Portugal is backed by a reviewed Portuguese Presidency manifest asset, Croatia by an official-law-derived scene, and Nepal by a Schedule 1 `validMask` shared across rendering, interaction, scoring, Replay and sharing. Mexico remains visible as not playable, but `mx` is excluded from the public flag catalog and Packs while the SEGOB authorization procedure `SEGOB-2019-069-037-A` remains unsatisfied.

## Interaction
- `Map` and `Accessible list` are real tabs.
- Single-pointer drag, two-pointer pinch, and mouse wheel pan/zoom the SVG. `+`, `-`, arrow keys, and `0` provide keyboard equivalents.
- Zoom is bounded to 100–500%; reset returns the full world.
- The list supports country/territory search and exposes playable, best-score, and lit state without relying on color.
- `Share my map` is disabled at zero progress with an explicit 85% explanation. A valid share produces a local 1600×900 PNG and uses native file share when supported, otherwise downloads and attempts to copy text.

## Privacy and authority
- Progress is derived from canonical server results on every request; there is no client-write map endpoint.
- Recovery-profile linking uses the result union, so map progress cannot decrease.
- Aggregate map sharing never exposes drawings or session identifiers.
- Sharing, viewing or downloading the map never adds play progress, probability, pity progress, Archive Keys, Stickers, Trophies or Pack access.
- `/map/` is indexable because it contains stable educational copy; personalized progress is private response content and not a public profile URL.

## Responsive and accessibility
- Desktop stats are three columns; <=860px they stack.
- Map controls are at least 44px. On <=560px tabs and share action become full-width.
- The SVG has an aggregate accessible label; the searchable country list is the detailed text alternative.
- Reduced-motion preferences suppress transitions.
