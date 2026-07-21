# Vexle Site Structure

- Status: current local advanced-product route and indexing map
- Last verified: 2026-07-21
- Authority: `src/app`, `src/app/sitemap.ts`, page metadata, and `next.config.ts`
- API details: `docs/BACKEND.md`

Production is a separate fact surface. Production `d91f2c7` has the advanced application routes and the first ten reviewed guides; the current worktree's additional ten guides remain local until integration, deployment and live verification.

## Core sitemap

```text
/
├── flags
│   ├── brazil
│   ├── canada
│   ├── denmark
│   ├── finland
│   ├── france
│   ├── germany
│   ├── greece
│   ├── india
│   ├── ireland
│   ├── italy
│   ├── japan
│   ├── netherlands
│   ├── norway
│   ├── poland
│   ├── spain
│   ├── sweden
│   ├── switzerland
│   ├── ukraine
│   ├── united-kingdom
│   └── united-states
├── flag-drawing-website/
├── about/
├── changelog/
├── contact/
├── privacy/
└── terms/
```

These twenty country pages have reviewed long-form content and are the only country slugs in the sitemap.

## Direct country routes

All 90 canonical catalogue countries are generated directly at `/flags/{country-slug}`. There is no
`?country=` public contract and no redirect-based selector. The 70 slugs without reviewed long-form content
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

The 2026-07-21 production observation verifies deployment `d91f2c7`: Account, Archive, Bounties, Events,
Gallery, Growth, Map, Packs, Stats and Recall Ranking return 200; the homepage embeds the Draw Top 100 and
its Today API returns private no-store data. The retired `/rankings/daily/` document returns the intended 404.
Production `/flags` and the sitemap still expose ten reviewed guides, while the current local map above contains
twenty. Do not describe the additional ten guides as live until their integrated revision, canonical URLs,
sitemap membership and cache behavior are verified.
