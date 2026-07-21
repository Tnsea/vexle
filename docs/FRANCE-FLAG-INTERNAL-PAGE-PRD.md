# France Flag Internal Page PRD

**Page:** `/flags/france`
**Status:** Implemented locally; twenty country pages are approved for publication across the 2026-07-20 and 2026-07-21 review batches; production deployment remains a separate authorized operation
**Language:** English (`en-US`)
**Primary keyword:** `France flag`
**Primary user intent:** Draw the France flag from memory and receive an accuracy score
**Secondary intent:** Learn the French flag layout, remember its color order, and continue practicing related flags

## 1. Executive Summary

### Implementation Contract

The twenty-country rollout contract supersedes earlier URL and release examples in this document: country canonicals are lowercase and slashless, FAQ content remains visible without `FAQPage` markup, and only manifest entries marked `published` may return 200 in production, appear in `/flags`, or enter the sitemap. Greece, France, United States, India, Canada, United Kingdom, Japan, Germany, Brazil, and Italy are the 2026-07-20 batch. Spain, Switzerland, Sweden, Norway, Denmark, Finland, Ireland, Netherlands, Ukraine, and Poland are the 2026-07-21 batch. All twenty are marked `published` locally. This status authorizes repository publication behavior but does not prove production deployment or live verification.

### Problem Statement

Searchers looking for a France flag game currently land on broad daily-game or informational pages that do not combine an immediate drawing challenge with a country-specific study path. Vexle also needs a country-level landing page that expands non-brand organic coverage without competing with the homepage for `Vexle flag`.

### Proposed Solution

Create a self-contained France flag practice page with the playable drawing experience above the fold, a reveal-and-score result state, 1,200–1,500 words of country-specific supporting content, and contextual links into the Vexle daily game, the all-flags hub, Flag Foundations, related flag pages, and learning guides.

### Success Criteria

- After the independent review and publication gate, Google Search Console reports the submitted URL as indexed with `https://vexle.net/flags/france` selected as the canonical.
- Organic search click-through rate reaches at least 4.5% after the page accumulates 1,000 impressions.
- At least 35% of organic landing sessions start the France flag drawing challenge.
- At least 50% of users who start drawing submit a completed attempt.
- At least 15% of result-state users continue to another Vexle page.
- Mobile p75 performance meets LCP <= 2.5s, INP <= 200ms, and CLS <= 0.1.

## 2. User Experience & Functionality

### User Personas

1. **Daily geography player** — wants a quick, no-sign-up France flag challenge.
2. **Student or learner** — wants to remember the blue, white, and red vertical order.
3. **Returning Vexle player** — wants to improve a previous France score or complete Flag Foundations.
4. **Search-led visitor** — has not used Vexle before and needs to understand the game within the first screen.

### User Stories

#### Story A: Start a France flag challenge

As a search visitor, I want to begin drawing the France flag immediately so that I do not have to navigate through the general daily game first.

**Acceptance Criteria**

- The page identifies France and the memory-drawing task within the first viewport.
- A primary `Start drawing` button is visible without scrolling at 390px mobile width and at desktop widths.
- The correct France flag is not shown before the user chooses to reveal or submit.
- Starting the challenge does not require an account.
- The drawing surface supports the existing brush, shape, fill, undo, clear, and submit controls used by Vexle.

#### Story B: Understand the task

As a first-time visitor, I want a concise explanation of the rules so that I can confidently begin without opening a separate guide.

**Acceptance Criteria**

- The hero includes a maximum three-sentence explanation.
- A three-step summary explains draw, reveal, and compare.
- A contextual link to `/` is available for users who need the complete game guide.

#### Story C: Receive a useful result

As a player, I want to compare my drawing with the official France flag and understand my score so that I can improve.

**Acceptance Criteria**

- Submission transitions to a side-by-side comparison state.
- The result shows an accuracy percentage and existing Vexle grade.
- The user can retry the France flag without returning to the top-level hub.
- The result state offers three distinct next actions: retry France, play today's Vexle flag, and practice another flag.

#### Story D: Learn the flag after playing

As a learner, I want a clear explanation of the France flag's structure and common mistakes so that I remember it next time.

**Acceptance Criteria**

- The supporting content explains the vertical blue-white-red layout in original language.
- The content includes at least three specific memory or drawing tips.
- The content includes at least four France-specific common mistakes.
- Source and review information appears near the end of the educational section.

#### Story E: Continue through the Vexle site

As an engaged visitor, I want relevant next challenges so that I can continue practicing instead of ending the session.

**Acceptance Criteria**

- Breadcrumbs link to Home and All Flags.
- The result state links to the homepage daily game.
- The page links to Flag Foundations.
- Related-country cards link only to country pages that are already published.
- Every navigation action renders a crawlable `<a href>` through Next.js `Link` rather than a JavaScript-only click handler.

### Page Structure and Interaction Specification

| Order | Section | Approx. copy | Product purpose | Primary interaction |
|---:|---|---:|---|---|
| 1 | Breadcrumbs | 5–10 words | Establish hierarchy | `Home > Flags > France` |
| 2 | SEO/game hero | 70–90 words | Confirm relevance and start play | `Start drawing` and `How it works` |
| 3 | France drawing workspace | 70–100 words of UI copy | Complete the core task | Draw, undo, clear, submit |
| 4 | Reveal and result state | 50–80 words | Deliver score and continuation | Retry, Daily, another flag |
| 5 | How the challenge works | 120–150 words | Explain Vexle to new visitors | Link to full How to Play |
| 6 | France flag colors and layout | 180–210 words | Satisfy visual-learning intent | Optional study/retry CTA |
| 7 | Memory strategy | 150–180 words | Improve repeat performance | Restart France challenge |
| 8 | Common drawing mistakes | 170–200 words | Add unique practical value | Jump back to canvas |
| 9 | France flag scoring | 100–130 words | Explain result meaning | Link to scoring guide |
| 10 | Related flags and Flag Foundations | 120–150 words | Build site exploration | Country and Pack links |
| 11 | France flag FAQ | 220–260 words | Answer long-tail questions | Contextual links in answers |
| 12 | Final CTA | 50–70 words | Convert remaining readers | Retry or Daily game |

**Total target:** 1,300–1,470 visible English words. Navigation, footer, JSON-LD, and hidden accessibility labels do not count toward the editorial word target.

### Interaction State Model

1. **Ready** — France is identified, canvas is blank, reference flag is hidden.
2. **Drawing** — tools are enabled and progress is retained in the current browser session.
3. **Submit confirmation** — prevent accidental submission when the canvas is nearly blank.
4. **Reveal** — show the user's drawing beside the correct France flag.
5. **Result** — display score, grade, retry, Daily, related flag, and share actions.
6. **Retry** — reset the canvas while retaining the previous best score for the current session.

On mobile, the drawing tools remain reachable without covering the canvas. A compact sticky action may appear only after the user has drawn enough to submit. The page must not force-scroll the user when the state changes.

### Proposed Page Copy Framework

#### Metadata

- **Title:** `Draw the France Flag From Memory | Vexle`
- **Description:** `Draw the France flag from memory with Vexle. Use free drawing tools, reveal the French tricolor, compare your score, and practice related flags.`
- **Canonical:** `https://vexle.net/flags/france`
- **Open Graph title:** `Draw the France Flag From Memory | Vexle`
- **Open Graph description:** `Test how well you remember the blue, white, and red French tricolor, then reveal the France flag and compare your Vexle score.`

#### Heading Hierarchy

- **H1:** `Draw the France Flag From Memory`
- **H2:** `Play the France Flag Drawing Challenge`
- **H2:** `How the France Flag Challenge Works`
- **H2:** `France Flag Colors and Vertical Layout`
- **H2:** `Remembering the Blue, White, and Red Order`
- **H2:** `Common France Flag Drawing Mistakes`
- **H2:** `How Vexle Scores Your Drawing`
- **H2:** `Practice More Flag Foundations`
- **H2:** `France Flag Game FAQ`

Use only one H1. H3 headings are permitted for the three steps, individual mistake categories, and FAQ questions, but must not be used only to repeat the primary keyword.

### Keyword Plan

#### Ownership

- **Primary:** `France flag`
- **Secondary:** `draw the France flag`, `French flag`, `France flag game`, `France flag drawing`, `French tricolor`
- **Homepage-owned and not targeted:** `Vexle flag`, `Vexle daily flag`, `Vexle game`

#### Density Rule

- Apply the requested 3%–5% density to the primary keyword across visible main-page English copy.
- Editorial target is the low end: **3.0%–3.3%**, never a forced 5%.
- For a two-word phrase, calculate density as `(exact phrase occurrences x 2 / total visible words) x 100`.
- At a 1,350-word target, use `France flag` approximately **20–22 times**, producing roughly 3.0%–3.3% token density.
- Exclude navigation, footer, metadata, structured data, accessibility-only text, and repeated button labels from the density calculation.
- Do not place the exact phrase twice in one sentence or more than once in a short paragraph.
- Use grammatical variants where required for readability; variants support topical relevance but do not inflate the exact-match density calculation.
- If editorial review finds any repetition unnatural, natural language takes precedence and the page must not ship until the wording is revised.

#### Distribution

| Location | Exact primary keyword target |
|---|---:|
| Title | 1 |
| Meta description | 1 |
| H1 | 1 |
| H2/H3 headings | 4–5 total |
| First 100 visible words | 1 |
| Drawing and result UI copy | 2–3 |
| Educational body | 9–10 |
| FAQ | 3–4 |
| Final CTA | 1 |

Metadata occurrences are required for relevance but are not included in the visible-copy density calculation.

### Internal Linking Plan

#### Required inbound links

| Source | Destination | Preferred anchor |
|---|---|---|
| `/flags` | `/flags/france` | `France flag practice` or `Draw France's flag` |
| `/packs/flag-foundations` | `/flags/france` | `France` |
| Homepage post-result state | `/flags/france` | `Practice the France flag` |
| Tricolor pattern page, once published | `/flags/france` | `France vertical tricolor` |
| Published related-country pages | `/flags/france` | Natural contextual variations |

#### Required outbound links

| Destination | Placement | Preferred anchor |
|---|---|---|
| `/` | Hero secondary link and result state | `Play today's Vexle flag` |
| `/flags/` | Breadcrumb and related section | `All Vexle flags` |
| `/packs/flag-foundations/` | Foundations section | `Flag Foundations` |
| `/` | Rules section | `How to play Vexle` |
| `/` | Scoring section | `How Vexle scoring works` |
| Published related pages | Related cards | Country-specific anchors |
| `/flags/patterns/tricolors/` once live | Layout section | `vertical tricolor flags` |

Do not render links to planned but unpublished URLs. The related section must be driven by a published-page allowlist.

### Non-Goals

- Replacing the Vexle homepage or targeting the homepage's branded Daily keywords.
- Publishing a complete historical or political encyclopedia entry about France.
- Revealing the current Daily answer.
- Requiring sign-in, multiplayer, or account synchronization.
- Launching the other nine country pages as part of this single-page MVP.
- Creating indexable filter-parameter variants.

## 3. AI System Requirements

No runtime AI system is required. The France flag structure, scoring, and drawing experience use the existing deterministic Vexle flag catalog and scoring system.

Any AI-assisted editorial draft must receive human review for factual accuracy, originality, keyword naturalness, and consistency with the playable France flag model before publication.

## 4. Technical Specifications

### Architecture Overview

- Implement the route through the statically generated `/flags/[country]` template at `/flags/france`.
- Reuse the existing flag definition for code `fr` from `src/lib/flag-catalog.ts`.
- Reuse existing drawing, scoring, result, and share components where their behavior matches the page state model.
- Render the 1,200–1,500-word supporting content and all internal links in server-rendered HTML.
- Keep the canvas interactive, but do not place essential SEO text only inside canvas output or client-only state.

### SEO Requirements

- The page returns HTTP 200 and is indexable only when its validated manifest status is `published`; draft and reviewed states return 404 in production.
- The page declares a self-referential canonical: `https://vexle.net/flags/france`.
- The page is included in the XML sitemap only after content, interactions, canonical, and internal links pass QA.
- Tracking parameters canonicalize to the clean URL.
- `/flags/france/`, uppercase variants, and duplicate path variants permanently redirect to the chosen slashless lowercase URL.
- The homepage must retain its own canonical and must not be declared as the France page canonical.
- Structured data may include only `WebPage`, `WebApplication`, and `BreadcrumbList`. FAQ content stays visible but does not emit `FAQPage` markup. Do not add ratings or review data unless real user-visible values exist.

### Integration Points

- **Flag catalog:** country name, ISO code, layout, and colors.
- **Drawing tools:** existing brush, fill, shapes, undo, clear, and canvas behavior.
- **Scoring:** existing server score and grade presentation.
- **Packs:** Flag Foundations membership and progress path.
- **Analytics:** page view, challenge start, first mark, submit, reveal, retry, Daily click, related flag click, and Pack click.

### Security & Privacy

- Basic play must remain available without an account.
- Browser-local progress must not be presented as synchronized account data.
- Analytics events must not contain drawing bitmap data or personal identifiers.
- Shared results must remain spoiler-safe and follow the existing share privacy behavior.

### SEO and Product QA Checklist

- Exactly one visible H1.
- Title and description are unique to France.
- Visible main copy is between 1,200 and 1,500 English words.
- Primary keyword density is between 3.0% and 3.3% using the defined calculation.
- A human editor confirms the wording does not sound repetitive.
- Canvas and primary CTA work at 390px, 768px, and 1440px widths.
- Correct France flag stays hidden until reveal.
- All internal links resolve to 200-status canonical URLs.
- Structured data matches visible content.
- Canonical, Open Graph URL, sitemap URL, and internal-link destination are identical.
- The page passes automated accessibility checks and keyboard drawing-tool navigation expectations already used by Vexle.

## 5. Risks & Roadmap

### Phased Rollout

#### MVP: France page

- Build the France route and playable first screen.
- Add unique metadata, canonical, headings, and supporting content.
- Connect inbound links from the Flags hub and Flag Foundations.
- Validate mobile interaction, keyword density, structured data, and sitemap output.

#### v1.1: Ten-country rollout

- Convert the proven France structure into a data-driven country template.
- Publish the other nine Flag Foundations pages only after each has unique learning content and QA.
- Activate related-country links as destinations become available.

#### v2.0: Pattern and discovery layer

- Publish tricolor and other pattern hubs when enough country pages are live.
- Add richer filtering on `/flags/` without creating indexable duplicate parameter pages.
- Use Search Console and behavior analytics to improve copy and CTA placement.

### Technical and Product Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Exact keyword repetition sounds unnatural | Spam or conversion loss | Target 3.0%–3.3%, run human review, never force 5% |
| France page competes with homepage | URL cannibalization | Keep country-specific intent, title, H1, anchors, and self-canonical |
| Template becomes thin across ten pages | Weak indexing and quality | Require unique tips, mistakes, related flags, sources, and reviewed date |
| Educational copy spoils the memory challenge | Lower game engagement | Keep tool first; place study content after drawing/result module |
| Related pages are linked before launch | 404s and poor crawl paths | Use published-page allowlist |
| Client-only rendering hides content or links | Reduced crawlability | Server-render copy, headings, and `<a href>` links |
| Metadata and inherited canonical conflict | Google selects a different canonical | Remove homepage-only canonical inheritance and inspect rendered `<head>` |

### Launch Decision

The page is ready for indexation only when the playable France challenge, self-canonical metadata, 1,200–1,500 words of reviewed unique copy, internal links, sitemap entry, and analytics events are all verified in the production render.
