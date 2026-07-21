# Vexle Site Structure

- Status: current local advanced-product route and indexing map
- Last verified: 2026-07-21
- Authority: `src/app`, `src/app/sitemap.ts`, page metadata, and `next.config.ts`
- API details: `docs/BACKEND.md`

Production is a separate fact surface. Production `4f1c13c` has the advanced application routes and the first twenty reviewed guides; the current worktree's remaining seventy guides stay local until integration, deployment and live verification.

## Core sitemap

```text
/
├── flags
│   └── {90 reviewed country slugs}
├── flag-drawing-website/
├── about/
├── changelog/
├── contact/
├── privacy/
└── terms/
```

All ninety catalogue country pages have reviewed long-form content and are the only country slugs in the local sitemap candidate.

## Direct country routes

All 90 canonical catalogue countries are generated directly at `/flags/{country-slug}`. There is no
`?country=` public contract and no redirect-based selector. Every local catalogue slug now has reviewed
long-form content, a self-canonical, an `/flags` choice and sitemap membership. Mexico remains outside the
catalogue and fail-closed until its independent authorization gate is satisfied.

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

The 2026-07-21 production observation verifies deployment `4f1c13c`: Account, Archive, Bounties, Events,
Gallery, Growth, Map, Packs, Stats and Recall Ranking return 200; the homepage embeds the Draw Top 100 and
its Today API returns private no-store data. The retired `/rankings/daily/` document returns the intended 404.
Production `/flags` and the sitemap expose twenty reviewed guides, while the current local map above contains
ninety. Do not describe the remaining seventy guides as live until their integrated revision, canonical URLs,
sitemap membership and cache behavior are verified.
