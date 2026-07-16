# Vexle SEO Strategy

## Scope and assumptions

- Product: browser-based online daily flag drawing game.
- Primary market/language: global English at launch; localization TBD.
- Primary keyword: `Vexle`; secondary cluster: `daily flag drawing game`, `flag drawing game`, `draw flag from memory`, `daily flag game`.
- No traffic, ranking, budget or timeline baseline was supplied; all targets below are proposed.
- The packaged SEO skill's `generic.md` template was unavailable, so this strategy uses a tailored online-game structure.

## Current implementation baseline

- Homepage title: `Vexle - Daily Flag Drawing Game`.
- Homepage description starts with `Vexle` and explains the daily draw/reveal loop.
- One H1: `Vexle — the daily flag drawing game.`.
- Rendered homepage body copy: 1,334 words, 48 `Vexle` occurrences, 3.60% density.
- Canonical, robots, sitemap, favicon, OG/Twitter metadata and WebSite/WebApplication/FAQPage JSON-LD implemented.
- About, Privacy and Terms each have unique metadata and canonical URLs.

## Keyword and intent map

| Intent | Primary query | Destination | CTA |
|---|---|---|---|
| Brand/play | Vexle | `/` | Play today's flag |
| Category | daily flag drawing game | `/` | Start drawing |
| How-to | how to play Vexle | `/how-to-play/` | Try the daily game |
| Tools | flag drawing tools online | `/how-to-play/drawing-tools/` | Open canvas |
| Country | draw the flag of Ireland | `/flags/ireland/` | Practice Ireland |
| Collection | World Cup flag game | `/packs/world-cup-2026/` | Open pack |
| Comparison | Vexle score / flag drawing score | `/how-to-play/scoring/` | Test a drawing |

## On-page rules

1. Title and description start naturally with `Vexle` on brand/core pages; other pages start with their page-specific intent when more relevant.
2. Every indexable page has one unique H1; H2/H3 cover user questions, tools, countries and related concepts.
3. Homepage `Vexle` density must remain 3%–5%; CI computes visible-main-text density and blocks >5%.
4. Density is not a ranking guarantee. Do not repeat variants mechanically; Google explicitly warns against keyword stuffing.
5. Meta keywords are omitted because Google does not use them.
6. Country/detail content must include unique learning value, source/review date, related flags and a playable action; no thin templated pages.

## Technical foundation

- Static/server-rendered HTML for all landing and content pages.
- Lowercase stable URLs, self-canonical, one-hop internal links, 200 status for sitemap URLs.
- XML sitemap segmented later by pages/flags/packs when URL count grows.
- robots.txt allows public content; account, lobby, API, admin and parameter-only surfaces should be excluded/noindexed as appropriate.
- WebSite + WebApplication on home; FAQPage only where questions/answers are visible; HowTo only where every step is present; Organization only after legal identity is known.
- p75 targets: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1.
- Set image dimensions, lazy-load below fold, keep critical game UI independent of third-party scripts.

## Content pillars

1. Play: daily draw, practice, Build, Packs and events.
2. Learn flags: country pages, patterns, colors, crosses, tricolors, symbols.
3. Improve: drawing tools, scoring, visual-memory strategies.
4. Trust: About, editorial policy, sources, privacy, terms, changelog and contact.
5. Community: shareable results, challenges, tournaments and moderated galleries after v2.

## E-E-A-T and AI-search readiness

- Name a real operator and editorial reviewers before claiming authority.
- Show last-reviewed date, flag source/version and correction process.
- Use concise answer-first FAQ sections followed by explanatory details.
- Keep entities consistent: Vexle, Daily Flag Drawing Game, operator, canonical domain and social profiles.
- Publish original gameplay examples and methodology rather than generic geography copy.

## KPI proposal

| Metric | Baseline | 3 months | 6 months | 12 months |
|---|---:|---:|---:|---:|
| Organic clicks/month | TBD | establish baseline | +50% vs month 3 | +150% vs month 3 |
| Non-brand top-20 keywords | TBD | 5 | 20 | 50 |
| Valid indexed quality pages | 4 | 12 | 40 | 100 |
| Search CTR on homepage | TBD | ≥4% target | ≥5% | ≥5% |
| CWV passing URL groups | TBD | 100% core pages | 100% | 100% |

## Quality gates

- No publish if title, H1, canonical or description is missing/duplicated.
- No publish if homepage primary density is outside 3%–5% without editorial waiver.
- No index if a generated country page has fewer than 300 useful unique words, no playable action or no source/review data.
- Broken internal links, redirect chains, invalid JSON-LD and sitemap non-200 URLs block release.
