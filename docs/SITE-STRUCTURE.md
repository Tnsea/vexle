# Vexle Site Structure

- Status: current production advanced-product route and indexing map
- Last verified locally and in production: 2026-07-26
- Authority: `src/app`, `src/app/sitemap.ts`, page metadata, and `next.config.ts`
- API details: `docs/BACKEND.md`

Application release `5723c3d` from PR #20 contains 120 reviewed guides in production. The hub, all ten newest canonicals, the aligned Germany metadata/H1/canonical, and the 120-guide sitemap were live-verified on 2026-07-26.

## Core sitemap

```text
/
├── flags
│   └── {120 reviewed country slugs in production}
├── flag-drawing-website/
├── about/
├── changelog/
├── contact/
├── privacy/
└── terms/
```

All 120 production catalogue country pages have reviewed long-form content. The live sitemap contains exactly 120 unique country-guide URLs from application release `5723c3d`.

## Direct country routes

All 120 production canonical catalogue countries are generated directly at `/flags/{country-slug}`. There is no
`?country=` public contract and no redirect-based selector. Every catalogue slug now has reviewed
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

The 2026-07-26 production observation verifies application release `5723c3d`: Account, Archive, Bounties,
Events, Gallery, Growth, Map, Packs, Stats and Recall Ranking retain the deployed advanced baseline; the
homepage embeds the Draw Top 100 and its Today API returns private no-store data. The retired
`/rankings/daily/` document retains the intended 404. Production `/flags` exposes 120 direct country links and
the sitemap contains exactly 120 unique country-guide URLs. Bahrain, North Macedonia, Rwanda, Namibia, Malawi,
Burundi, Djibouti, Guinea-Bissau, Central African Republic, and São Tomé and Príncipe return HTTP 200; Germany
returns the aligned how-to Title, Description, single H1, and self-canonical. `/flags/mexico` remains HTTP 404
and absent from the sitemap. The homepage still exposes Log in and Daily Top 100; the ranking API returns public
names/scores with private no-store headers.
