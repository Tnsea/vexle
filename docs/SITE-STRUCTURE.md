# Vexle Site Structure

- Status: current local advanced-product route and indexing map
- Last verified: 2026-07-21
- Authority: `src/app`, `src/app/sitemap.ts`, page metadata, and `next.config.ts`
- API details: `docs/BACKEND.md`

Production is a separate fact surface and may expose an older subset until deployment is live-verified.

## Core sitemap

```text
/
├── flags
│   ├── brazil
│   ├── canada
│   ├── france
│   ├── germany
│   ├── greece
│   ├── india
│   ├── italy
│   ├── japan
│   ├── united-kingdom
│   └── united-states
├── flag-drawing-website/
├── about/
├── changelog/
├── contact/
├── privacy/
└── terms/
```

These ten country pages have reviewed long-form content and are the only country slugs in the sitemap.

## Direct country routes

All 90 canonical catalogue countries are generated directly at `/flags/{country-slug}`. There is no
`?country=` public contract and no redirect-based selector. The 80 slugs without reviewed long-form content
remain reachable by direct URL but return explicit `noindex, nofollow`; they do not appear in `/flags` choices
or the sitemap.

## Embedded and private routes

- Daily Draw and Practice live on `/`.
- Daily Draw Top 100 is the sidebar at `/#daily-ranking`; the retired `/rankings/daily/` path returns 404 and is not an inner page or redirect.
- `/account/` is noindex and exposes password account/ranking/data controls.
- Capability, owner and operator routes remain outside the public sitemap. Public availability and search indexing
  are separate contracts.
- Recall, Build, Packs, Events, Bounties, Growth, Archive, Map, Gallery, Stats, Party, Challenge and social
  pages/APIs are enabled by default and are reachable through their implemented UI entry points.
- `NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES=0` is an emergency rollback that temporarily returns private 404 responses
  for those advanced routes. It is not the normal production configuration.

## Indexing rules

- Every sitemap URL must return 200 with a unique title, description, canonical and H1.
- Account, capability, operator, owner-history and viewer-specific routes remain noindex; private responses
  use the cache/referrer contract in `docs/BACKEND.md`.
- Filter, query-selector, cursor, callback, API, error and empty-state URLs never enter the sitemap.
- Route changes require synchronized sitemap, metadata, internal-link, test and live-smoke evidence.

## Production status

The 2026-07-21 production observation still returns 404 for the advanced routes and therefore predates this
local advanced-product launch change. Do not describe the advanced pages, 90 slugs, password account,
rate-limit migration or embedded Top 100 as live until the deployed revision and canonical URLs are verified.
