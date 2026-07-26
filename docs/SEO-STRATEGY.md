# Vexle SEO Strategy

- Status: current strategy with separate local and production evidence
- Last verified locally: 2026-07-26
- Route authority: `docs/SITE-STRUCTURE.md`

## Scope and assumptions

- Product: browser-based online daily flag drawing game.
- Primary market/language: global English at launch; localization TBD.
- Primary keyword: `Vexle`; secondary cluster: `daily flag drawing game`, `flag drawing game`, `draw flag from memory`, `daily flag game`.
- No traffic, ranking, budget or timeline baseline was supplied; all targets below are proposed.
- The packaged SEO skill's `generic.md` template was unavailable, so this strategy uses a tailored online-game structure.

## Current implementation baseline

- Homepage title: `Vexle – Daily Flag Drawing Game, No Sign Up`.
- Homepage description: `Vexle is a daily flag drawing game with no sign up required: draw a flag from memory, reveal the official answer, and compare your sketch in a quick geography challenge.`
- One H1: `Vexle — the daily flag drawing game.`
- Current audited visible homepage copy: 748 English words and 23 case-insensitive `Vexle` occurrences, or 3.07% density, using the formula in `docs/PRD.md`.
- Canonical `https://vexle.net`, `index, follow`, favicon/manifest, OG/Twitter metadata, and one JSON-LD graph are implemented and were live-verified on 2026-07-20.
- Production exposes 120 reviewed country guides at direct, indexable `/flags/{country-slug}` routes with unique long-form content, self-canonical metadata and sitemap membership.
- Every country guide now targets a page-specific `how to draw the {country} flag` long-tail in its
  title, description, H1, one step-by-step H2, and three natural prose locations. Existing terms such
  as `Germany flag`, `American flag`, `UK flag`, and `Turkey flag` remain secondary entity keywords.
- Application release `5723c3d` was live-verified on 2026-07-26 with 120 country links on the hub, exactly 120 unique country-guide sitemap URLs, the aligned Germany metadata/H1/canonical, and HTTP 200 responses for all ten newest pages. See `docs/SITE-STRUCTURE.md`.
- About, Privacy, Terms, the two flag-drawing landing pages, and the homepage have distinct metadata. Private/capability/operator routes use noindex and are excluded from sitemap; analytics exclusions are enforced by `analyticsPagePath` and route contracts.

## Keyword and intent map

| Intent | Primary query | Destination | CTA |
|---|---|---|---|
| Brand/play | Vexle | `/` | Play today's flag |
| Category | daily flag drawing game | `/` | Start drawing |
| How-to | how to play Vexle | `/` | Try the daily game |
| Tools | flag drawing tools online | `/flag-drawing-website/` | Open canvas |
| Country | how to draw the Ireland flag | `/flags/ireland` | Practice Ireland |
| Country directory | country flag drawing practice | `/flags/` | Choose a reviewed guide |
| Comparison | Vexle score / flag drawing score | `/` | Test a drawing |

## On-page rules

1. Title and description start naturally with `Vexle` on brand/core pages; other pages start with their page-specific intent when more relevant.
2. Every indexable page has one unique H1; H2/H3 cover user questions, tools, countries and related concepts.
3. Homepage `Vexle` density targets 3%–5%. The current value is recorded by the audited formula above; there is no dedicated repository density-check script, so a future CI claim requires an actual executable gate rather than documentation alone.
4. Density is not a ranking guarantee. Do not repeat variants mechanically; Google explicitly warns against keyword stuffing.
5. Meta keywords are omitted because Google does not use them.
6. Country/detail content must include unique learning value, source/review date, related flags and a playable action; no thin templated pages.
7. Country guides use the complete how-to phrase in Title, Description, H1, one relevant H2, and two
   to three prose sentences. The validator checks these placements directly instead of forcing a
   percentage target that would turn a six-to-eight-word query into repetition.

## Technical foundation

- Static/server-rendered HTML for all landing and content pages.
- Lowercase stable URLs, self-canonical, one-hop internal links, 200 status for sitemap URLs.
- XML sitemap segmented later by pages/flags/packs when URL count grows.
- robots.txt allows public content; account, lobby, API, admin and parameter-only surfaces should be excluded/noindexed as appropriate.
- WebSite + WebApplication on home; FAQPage only where questions/answers are visible; HowTo only where every step is present; Organization only after legal identity is known.
- p75 targets: LCP ≤2.5s, INP ≤200ms, CLS ≤0.1.
- Set image dimensions, lazy-load below fold, keep critical game UI independent of third-party scripts.

## Content pillars

1. Play: Daily Draw, Practice and the deployed advanced Build, Packs and Event surfaces; indexing remains route-specific and is not inferred from availability.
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
| Valid indexed quality pages | 6 live sitemap URLs | 12 | 40 | 100 |
| Search CTR on homepage | TBD | ≥4% target | ≥5% | ≥5% |
| CWV passing URL groups | TBD | 100% core pages | 100% | 100% |

## Quality gates

- No publish if title, H1, canonical or description is missing/duplicated.
- No publish if a current rendered-copy audit places homepage primary density outside 3%–5% without editorial waiver; add a deterministic script before describing this as a CI-enforced gate.
- No index if a country guide is outside 1,200–1,500 editorial words, lacks the how-to placement
  contract, has no playable action, or has no source/review data.
- Broken internal links, redirect chains, invalid JSON-LD and sitemap non-200 URLs block release.
