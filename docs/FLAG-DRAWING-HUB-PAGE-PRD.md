# Flag Drawing Hub Page PRD

**Page:** `/flags/`
**Status:** Implemented and deployed at `/flags`; twenty detail pages are live and the complete ninety-page guide set is the current local release candidate
**Language:** English (`en-US`)
**Primary keyword:** `flag drawing`
**Primary user intent:** Draw a country flag online or learn how to draw flags
**Secondary intent:** Find flag drawing ideas, choose an easy flag, practice visual memory, and continue to a country-specific challenge

## 1. Executive Summary

### Problem Statement

The broad query `flag drawing` serves a fragmented, highly visual SERP that mixes image libraries, step-by-step tutorials, inspiration galleries, video demonstrations, and online flag-creation tools. A simple country directory would not satisfy enough of those searchers, while a generic article would fail to demonstrate Vexle's strongest product advantage: a working flag drawing experience.

### SERP Evidence

The July 17, 2026 non-personalized US-English Google snapshot included:

- Adobe Stock and iStock image collections, showing strong visual-example intent.
- A step-by-step American flag lesson, showing beginner tutorial intent.
- Pinterest and TikTok results, showing inspiration and short-form demonstration intent.
- Flag Creator, showing a smaller but important online-tool intent.
- No visible People Also Ask block or AI Overview in the checked snapshot.

The SERP does not have a page-type consensus above 60%. It is best treated as a fragmented opportunity with a mandatory visual-media layer. The recommended Vexle page type is **Tool / Interactive with an educational and visual content layer**.

### Proposed Solution

Create `/flags/` as Vexle's central flag drawing hub. The page lets visitors choose a country or start a random memory challenge above the fold, use the existing Vexle drawing tools, reveal and score the result, then continue through a 1,200–1,500-word guide, ninety country pages, pattern-led practice paths, and original drawing examples.

### Success Criteria

- Google Search Console reports `/flags/` as indexed with `https://vexle.net/flags/` selected as canonical.
- Organic search CTR reaches at least 4.0% after 1,000 impressions for the `flag drawing` query cluster.
- At least 30% of organic landing sessions start a flag drawing challenge.
- At least 70% of users who select a country make a first mark on the canvas.
- At least 45% of drawing starters submit a completed attempt.
- At least 20% of result-state users visit a country page, Flag Foundations, or the Daily game.
- Mobile p75 performance meets LCP <= 2.5s, INP <= 200ms, and CLS <= 0.1.

## 2. User Experience & Functionality

### User Personas

1. **Online tool seeker** — wants to start drawing a flag immediately rather than read a long introduction. Evidence: Flag Creator and other tool-style results.
2. **Beginner visual learner** — wants simple steps and drawing guidance. Evidence: step-by-step drawing tutorials in the SERP.
3. **Inspiration browser** — wants examples and ideas before choosing what to draw. Evidence: Adobe Stock, iStock, and Pinterest image collections.
4. **Short-form tutorial viewer** — expects a quick visual demonstration. Evidence: TikTok drawing result.
5. **Country flag learner** — wants to improve recognition and memory across multiple national flags. Evidence: country-flag examples within tutorials and image collections.

### User Stories

#### Story A: Start flag drawing immediately

As an online tool seeker, I want to choose a country or receive a random flag challenge so that I can start drawing without creating an account.

**Acceptance Criteria**

- A `Start a random flag drawing` CTA appears in the first viewport at 390px and desktop widths.
- A country search/select control is visible in the first viewport or immediately below the CTA.
- The first interaction does not require sign-in.
- The selected country's correct flag remains hidden until reveal.
- Selecting a country opens the existing Vexle drawing workspace without navigating through the Daily game.

#### Story B: Find a flag worth drawing

As an inspiration browser, I want to search and scan the complete ninety-country catalogue by name, difficulty, and pattern so that I can choose an appealing challenge.

**Acceptance Criteria**

- The searchable directory contains every published catalogue country in alphabetical order.
- Each card exposes country name, pattern family, difficulty label, and a `Draw` action.
- Country-card links lead to the canonical country page when it is published.
- The page never links to an unpublished country URL.
- Visual cards use original Vexle assets or structured previews, not copied stock imagery.

#### Story C: Learn the process

As a beginner, I want a short step-by-step flag drawing explanation so that I know how to begin, use the tools, and finish.

**Acceptance Criteria**

- A visible three-step section covers choose, draw, and reveal.
- The page explains brush, shape, fill, undo, clear, and scoring behavior.
- The instructions work without relying on an embedded video.
- An optional original Vexle demonstration may supplement but not replace written instructions.

#### Story D: Complete and understand a result

As a player, I want an accuracy score and comparison so that the drawing exercise teaches me something.

**Acceptance Criteria**

- Submission reveals the official country flag beside the user's drawing.
- The result presents an accuracy percentage and Vexle grade.
- The result offers retry, country detail, another flag, Flag Foundations, and Daily actions.
- The user's previous result is not required to be public.

#### Story E: Explore country-specific practice

As a country flag learner, I want to move from the general flag drawing hub to a focused country page so that I can improve a specific flag.

**Acceptance Criteria**

- Every published country card uses a crawlable link.
- The result state links to the selected country's canonical detail page.
- The hub links to Flag Foundations and, once available, pattern hubs.
- Country pages link back to `/flags/` using contextual anchor text such as `flag drawing practice` or `all country flags`.

#### Story F: See trustworthy visual examples

As an inspiration browser, I want to see authentic examples so that I understand what the tool produces before I start.

**Acceptance Criteria**

- The page includes three to six original, spoiler-safe example drawings.
- Every image has a descriptive alt attribute and explicit dimensions.
- Example captions identify the country and the learning point rather than repeating the primary keyword mechanically.
- The examples do not contain copyrighted stock assets or fabricated user reviews.

### Page Structure and Interaction Specification

| Order | Section | Approx. copy | Product purpose | Primary interaction |
|---:|---|---:|---|---|
| 1 | Breadcrumbs | 5–10 words | Establish hierarchy | `Home > Flag Drawing` |
| 2 | Hero and quick start | 70–90 words | Confirm query match and start play | Random challenge or country select |
| 3 | Interactive drawing workspace | 70–90 words of UI copy | Complete the primary task | Draw, undo, clear, submit |
| 4 | Reveal and score | 50–70 words | Reward and continue | Retry, country page, Daily |
| 5 | Choose a country flag | 90–110 words | Browse ninety reviewed challenges | Country cards and search |
| 6 | How flag drawing works | 120–140 words | Satisfy beginner tutorial intent | Three steps and How to Play link |
| 7 | Flag drawing tools | 130–150 words | Explain the online-tool value | Tool demo and canvas return CTA |
| 8 | Easy flags to draw first | 150–170 words | Serve beginner and ideas intent | Japan, France, Germany, Sweden cards |
| 9 | Practice by flag pattern | 140–160 words | Build topical structure | Tricolor, cross, disc, diagonal paths |
| 10 | Improve flag drawing from memory | 120–140 words | Add original learning value | Start random practice |
| 11 | How Vexle scoring works | 90–110 words | Explain differentiation | Scoring guide link |
| 12 | Original drawing examples | 70–90 words plus captions | Satisfy visual inspiration intent | Country-page links |
| 13 | Flag drawing FAQ | 210–240 words | Capture long-tail questions | Contextual answer links |
| 14 | Final CTA | 40–60 words | Convert remaining readers | Start random or choose country |

**Total target:** 1,300–1,480 visible English words. Navigation, footer, JSON-LD, accessibility-only labels, and repeated drawing control labels are excluded from the editorial word target.

### Interaction State Model

1. **Discovery** — user sees random and country-selection paths.
2. **Country selected** — country name and difficulty are confirmed; reference flag remains hidden.
3. **Drawing** — canvas and tools are active.
4. **Submit confirmation** — nearly blank submissions receive a non-blocking warning.
5. **Reveal** — official flag and user drawing appear side by side.
6. **Result** — score, grade, retry, country page, another flag, Pack, and Daily actions appear.
7. **Continue** — selected next path opens through a crawlable canonical URL.

The hub must remain usable when a country detail page has not yet been published: the user can play the country challenge, but the detail-page link is withheld until that page is live.

### Proposed Page Copy Framework

#### Metadata

- **Title:** `Flag Drawing – Draw Country Flags Online | Vexle`
- **Description:** `Try free flag drawing online with Vexle. Choose a country, draw its flag from memory, reveal the answer, compare your score, and practice more flags.`
- **Canonical:** `https://vexle.net/flags/`
- **Open Graph title:** `Flag Drawing – Draw Country Flags Online | Vexle`
- **Open Graph description:** `Choose a country or start a random flag drawing challenge, then reveal the real flag and compare your Vexle accuracy score.`

#### Heading Hierarchy

- **H1:** `Flag Drawing – Draw Country Flags From Memory`
- **H2:** `Start a Flag Drawing Online`
- **H2:** `Choose a Country Flag to Draw`
- **H2:** `How Flag Drawing on Vexle Works`
- **H2:** `Free Flag Drawing Tools`
- **H2:** `Easy Flags to Draw First`
- **H2:** `Practice Flag Drawing by Pattern`
- **H2:** `Improve Your Flag Memory`
- **H2:** `How Vexle Scores a Flag Drawing`
- **H2:** `Flag Drawing Examples`
- **H2:** `Flag Drawing FAQ`

Use exactly one H1. H3 headings may be used for the three steps, drawing tools, pattern groups, and visible FAQ questions. Do not repeat `flag drawing` in every H3.

### Keyword Plan

#### Ownership

- **Primary:** `flag drawing`
- **Secondary:** `flag drawing online`, `draw flags online`, `country flag drawing`, `flags to draw`, `easy flags to draw`, `draw a flag`, `flag drawing game`
- **Homepage-owned and not targeted:** `Vexle flag`, `Vexle daily flag`, `daily flag game`
- **Not targeted:** `custom flag maker`, `AI flag generator`, `flag stock images`

#### Density Rule

- Apply the requested 3%–5% density to `flag drawing` across visible main-page English copy.
- Editorial target is **3.0%–3.3%**, not a forced 5%.
- For a two-word phrase, calculate density as `(exact phrase occurrences x 2 / total visible words) x 100`.
- At 1,400 visible words, use the exact phrase approximately **21–23 times**, producing roughly 3.0%–3.3% token density.
- Exclude metadata, navigation, footer, JSON-LD, accessibility-only labels, and repeated button labels from the visible-copy calculation.
- Do not use the exact phrase twice in one sentence or more than once in a short paragraph.
- Natural variants may be used for readability but do not count toward exact-match density.
- The page cannot launch if human editorial review finds the repetition unnatural, even if the numerical target passes.

#### Distribution

| Location | Exact primary keyword target |
|---|---:|
| Title | 1 |
| Meta description | 1 |
| H1 | 1 |
| H2/H3 headings | 5–6 total |
| First 100 visible words | 1 |
| Interactive workspace and result copy | 2–3 |
| Educational body sections | 8–9 |
| Example captions | 1–2 |
| FAQ | 3–4 |
| Final CTA | 1 |

Metadata occurrences support relevance but are excluded from visible-copy density.

### Internal Linking Plan

#### Required inbound links

| Source | Destination | Preferred anchor |
|---|---|---|
| Homepage hero or supporting section | `/flags/` | `flag drawing practice` |
| Main navigation | `/flags/` | `Flags` |
| Footer | `/flags/` | `Flag Drawing` |
| `/packs/` | `/flags/` | `practice flag drawing` |
| Country-page breadcrumbs | `/flags/` | `Flag Drawing` or `All Flags` |
| How to Play guide | `/flags/` | `start drawing a flag` |
| Scoring guide | `/flags/` | `try a flag drawing challenge` |

#### Required outbound links

| Destination | Placement | Preferred anchor |
|---|---|---|
| `/` | Hero secondary CTA and result state | `Play today's Vexle flag` |
| Ninety published country pages | Country grid and results | Country-specific phrases |
| `/packs/flag-foundations/` | Beginner and result sections | `Flag Foundations` |
| `/` | Three-step section | `How to play Vexle` |
| `/` | Scoring section | `How Vexle scoring works` |
| Published pattern hubs | Pattern section | Descriptive pattern names |

#### Country-page link targets

The launch grid is designed for:

- `/flags/france/`
- `/flags/germany/`
- `/flags/japan/`
- `/flags/sweden/`
- `/flags/czechia/`
- `/flags/switzerland/`
- `/flags/jamaica/`
- `/flags/trinidad-and-tobago/`
- `/flags/brazil/`
- `/flags/the-bahamas/`

Only published, canonical, 200-status destinations may render as links. Unpublished challenges remain playable inside the hub without producing crawlable dead links.

### Visual and Media Requirements

- Include a functional canvas above the long-form copy.
- Include three to six original drawing examples below the main educational sections.
- Use descriptive image filenames such as `japan-flag-drawing-example.webp`.
- Set explicit image width and height to prevent layout shift.
- Keep below-fold examples lazy-loaded; do not lazy-load the first meaningful hero visual.
- Provide alt text that names the country and drawing state, for example `Hand-drawn Japan flag result in Vexle`.
- Do not use stock-photo grids to imitate Adobe Stock, iStock, or Pinterest.
- An optional original video must have a visible transcript or written equivalent.

### Non-Goals

- Building a custom fictional-flag designer.
- Competing with Canva or Flag Creator for commercial logo or custom banner design.
- Providing downloadable stock illustrations.
- Publishing a generic tutorial for drawing a waving flag on a pole.
- Replacing the homepage's Daily Vexle experience.
- Indexing query parameters such as `?country=fr`, `?pattern=tricolor`, or sorting filters.
- Publishing country detail pages before their unique content and canonical metadata are ready.

## 3. AI System Requirements

No runtime AI system is required. Country selection, canvas drawing, flag rendering, reveal, and scoring use existing deterministic Vexle systems.

Any AI-assisted copy or example captions must be reviewed for originality, factual accuracy, natural keyword use, and consistency with the actual Vexle product before publication.

## 4. Technical Specifications

### Architecture Overview

- Implement `/flags/` as a statically rendered Next.js page with client-side interactive drawing components.
- Use the existing `flagCatalog` as the source for supported launch countries.
- Reuse the existing drawing tools, score result, and retry behaviors.
- Serve the hero, headings, guide copy, country index, FAQs, and internal links in server-rendered HTML.
- Keep essential text and navigation out of canvas-only rendering.
- Use a published-page allowlist to determine whether a country card links to its detail page.

### Canonical and URL Rules

- `/flags/` declares a self-referential canonical of `https://vexle.net/flags/`.
- `/flags`, uppercase variants, and other duplicate path forms permanently redirect to the preferred lowercase trailing-slash URL.
- Tracking parameters canonicalize to the clean `/flags/` URL.
- Interactive parameters such as `?country=fr` do not enter the XML sitemap and canonicalize to `/flags/`.
- Country detail pages retain their own self-canonicals and never canonicalize to `/flags/`.
- The homepage canonical must not be inherited by `/flags/`.

### Structured Data

The rendered page may include:

- `CollectionPage` for the hub.
- `WebApplication` for the working flag drawing experience.
- `ItemList` containing only published country-page URLs.
- `BreadcrumbList` for Home to Flag Drawing.
- `HowTo` only when every referenced step is visible.
- `FAQPage` only for visible questions and answers.

Do not add aggregate ratings, reviews, download counts, or author credentials that are not visible and verifiable.

### Integration Points

- **Flag catalog:** supported country names, ISO codes, patterns, and colors.
- **Drawing tools:** brush, shapes, fill, undo, clear, and canvas state.
- **Scoring:** existing server score, grade, comparison, and result actions.
- **Packs:** Flag Foundations membership and continuation path.
- **Country pages:** published state and canonical slug.
- **Analytics:** organic landing, country select, random start, first mark, submit, reveal, retry, country-page click, Pack click, Daily click, and example interaction.

### Security & Privacy

- Basic flag drawing remains available without an account.
- Analytics events do not transmit the drawing bitmap or personal identifiers.
- Local progress is clearly described as browser-local when no account exists.
- Shared results follow the existing spoiler and privacy behavior.

### SEO and Product QA Checklist

- Exactly one visible H1.
- Title, description, H1, and main sections naturally support `flag drawing`.
- Visible main copy is between 1,200 and 1,500 English words.
- Exact primary keyword density is between 3.0% and 3.3% using the defined formula.
- A human editor confirms the text is natural and not repetitive.
- The playable canvas and country selector appear before the long-form guide.
- All original examples have descriptive alt text and fixed dimensions.
- Every rendered internal link resolves to a 200-status canonical URL.
- Canonical, Open Graph URL, sitemap entry, and inbound internal links use the same preferred URL.
- Structured data matches visible content.
- Query parameters do not create indexable duplicate pages.
- Mobile interaction is verified at 390px and 768px; desktop is verified at 1440px.
- p75 performance targets and accessibility checks pass.

## 5. Risks & Roadmap

### Phased Rollout

#### MVP: `/flags/` flag drawing hub

- Build the hero, random challenge, country selector, canvas, reveal, and score path.
- Publish reviewed metadata, headings, 1,200–1,500 words of guide content, FAQ, and self-canonical.
- Add ninety country cards and link only the country pages that have passed the publication gate.
- Add inbound links from homepage, navigation, footer, Packs, and How to Play.
- Add sitemap entry, structured data, analytics, and QA checks.

#### v1.1: Country pages

- Publish the ninety country pages with self-canonicals and unique content.
- Activate all country-card and result-state links.
- Add reciprocal links from country pages and Flag Foundations back to `/flags/`.

#### v2.0: Pattern and visual discovery

- Publish pattern hubs once enough country pages are live.
- Add original drawing-example collections and an optional original demonstration video.
- Use Search Console and behavioral events to improve query alignment and CTA placement.

### Technical and Product Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Generic `flag drawing` intent favors art tutorials and image galleries | High ranking difficulty | Combine tool, steps, original images, and country practice; narrow title to country flags |
| Users expect a custom flag maker | Bounce from tool-seeking visitors | State `draw country flags from memory` in hero; do not imply custom design features |
| Exact keyword repetition becomes unnatural | Spam or conversion loss | Target 3.0%–3.3%, use human review, never force 5% |
| `/flags/` competes with homepage | Brand keyword cannibalization | Keep homepage on `Vexle flag`; keep hub on generic `flag drawing` and country practice |
| Hub links to unfinished country pages | 404s and crawl waste | Published-page allowlist |
| Long-form copy pushes the tool down | Lower start conversion | Keep tool above guide and avoid large pre-canvas text blocks |
| Visual examples slow the page | LCP/CLS regression | Fixed dimensions, modern formats, lazy loading below fold |
| Client-only content is not understood | Reduced indexing | Server-render headings, guide, country links, captions, and FAQ |
| Filter parameters create duplicates | Index bloat | Clean canonical, no sitemap parameters, non-crawlable client filtering where practical |

### Launch Decision

The page is ready for indexation only when the interactive flag drawing path, self-canonical metadata, 1,200–1,500 words of reviewed visible copy, original visual examples, crawlable internal links, sitemap entry, analytics events, and mobile performance checks all pass in the production render.

### Limitations

- SERP analysis used a live non-personalized US-English Google snapshot and general web results rather than paid search-volume or keyword-difficulty data.
- Search volume, difficulty, and forecasted ranking time remain unknown until Search Console or a paid keyword data source supplies them.
- The checked SERP was fragmented and may change; the page should be re-reviewed after launch and again after sufficient impressions accrue.
