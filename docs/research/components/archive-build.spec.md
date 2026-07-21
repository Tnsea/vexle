# Increment 60 — Historical Archive Classic Build

## 1. Executive Summary

**Problem Statement:** Archive now restores Historical Draw and Recall, but an already-unlocked
UTC Daily still cannot be built, resumed, reviewed, or analysed through Classic Build. The date
unlock therefore stops short of the complete single-player learning loop.

**Proposed Solution:** Give every permanently unlocked historical date one server-owned
`archive` Classic Build run. Opening the page is a pure read; an explicit Start creates the unique
run, freezes the exact playable flag-model provenance, and reuses the existing six-attempt
structure, numbered region palette, server feedback, and final comparison. Historical Build enters
private Build Stats and aggregate Build Stats sharing, but creates no Growth, ranking, Pack,
Sticker, Trophy, Archive Key, probability, or guarantee effect.

**Success Criteria:**

- 100% of unlocked historical dates expose Start, Resume, or Review Build without another Key;
  locked, current, future, malformed, and pre-epoch dates fail closed.
- Repeated and concurrent creation for one canonical owner/date returns the same run. Refresh and
  connected-account restore preserve all submitted attempts and never auto-submit or auto-start.
- Completed Archive Build runs appear in `All Build` and `Archive Build` Stats/history with strict
  recomputation, while every Growth and entitlement value changes by exactly zero.
- Archive Build page loads are pure reads, primary controls are at least 44px, 1280px and 390×844
  have no document-level horizontal overflow, and the homepage SEO baseline remains unchanged.
- Account merge keeps the destination run for a same-date conflict; export and deletion include
  Archive Build runs and attempts without leaving orphaned rows.

## 2. User Experience & Functionality

**User Personas:**

- Returning anonymous visitor: has earned and spent one Archive Key and wants the complete
  historical learning experience, not only Draw and Recall.
- Linked recovery-profile visitor: expects one canonical historical Build across connected
  browsers and explicit account merges.
- Stats-focused visitor: wants historical learning separated from Daily, Practice, and Pack Build.

**User Stories:**

- As a visitor with an unlocked date, I want to start Historical Build without another Key so that
  the permanent date unlock covers Draw, Recall, and Build.
- As a visitor who leaves after an attempt, I want Resume Build to restore the exact saved feedback
  so that reload and device linking do not erase progress.
- As a visitor who finishes, I want to review the answer and see the run in a dedicated private
  Stats scope so that historical learning remains measurable without entering current competition.
- As a visitor who has not unlocked a date, I want direct links to fail without leaking the flag or
  Build state so that Archive access remains meaningful.

**Acceptance Criteria:**

- One saved Archive unlock authorizes Historical Draw, Recall, and Build for that date forever.
  Starting Build never consumes another Key and never changes the Key balance or play remainder.
- Locked Archive rows expose only Unlock/Need a Key. Unlocked rows expose three explicit actions:
  Play/Review Draw, Start/Resume/Review Recall, and Start/Resume/Review Build. Locked payloads never
  return country, flag code, Recall status, Build status, run ID, or target provenance.
- `/archive/:dateKey/build/` is private, has one H1, uses Archive/date/Build breadcrumbs, is
  `noindex, nofollow`, has no canonical, and does not enter the sitemap or analytics.
- `GET /api/v1/build/archive/:dateKey` is a pure authorized read. It returns the safe unlocked
  puzzle identity and the unique saved run or `null`; it never creates a run, repairs rewards,
  submits an attempt, or changes access.
- `POST /api/v1/build/runs` accepts a strict Archive body containing only `mode="archive"`,
  `archiveDateKey`, and optional UUID `clientRunId`. The server derives and validates puzzle ID,
  country, flag code, date, model provenance, score, feedback, timing, and authorization.
- One canonical owner has at most one Archive Build run per date. Same-date retries return the
  existing run; a partial unique database index remains the final concurrency authority.
- Creation resolves the date through the saved Archive unlock, verifies it still matches the
  deterministic Daily flag, and freezes a resolvable current or unlock-saved flag-model
  version/hash pair. Unknown, mismatched, or incomplete provenance fails closed.
- The shared Classic Build rules remain unchanged: 19 structure choices, numbered region palette,
  six server-saved attempts, feedback without early answer reveal, 100% early win, and answer
  reveal only after a win or the sixth attempt.
- Every restore and mutation checks owner, `mode=archive`, historical `date_key`, null Pack fields,
  exact puzzle identity, saved Archive authorization, and frozen model pair. Removing or corrupting
  access fails before a new mutation. Idempotent retry may recover only the already-saved attempt.
- Completion writes `growth_steps_awarded=0`, `growth_reason=archive_no_growth`, and a terminal
  processed timestamp without calling the Growth ledger. It creates no Pack score, Sticker,
  Trophy, ranking, streak, Bounty, Key, claim, access grant, probability, or guarantee record.
- The completed page replaces the normal Growth panel with a clear Historical Build/no-rewards
  notice and offers Review Draw, Review Recall, Back to Archive, and Archive Build Stats.
- Build Stats adds `archive` to `all|daily|practice|packs|archive`. Archive periods, current week,
  30-day activity, and long-term trends use server completion day; private history retains the
  historical puzzle date and labels it `Archive · YYYY-MM-DD`.
- Archive Build is not eligible for a configurable weekly training goal. The Stats scope may show
  read-only active-day context but must not render Save/Edit/Remove goal controls.
- Strict Build analysis accepts Archive metadata only when `date_key` is a valid historical date,
  `puzzle_id=archive:<date>:<flag>`, `pack_key=null`, and `pack_content_version=null`. Attempts,
  timing, model provenance, scores, feedback, terminal status, and final attempt remain fully
  recomputed; damaged or legacy rows stay outside KPIs.
- Existing aggregate Build Stats copy/system/PNG sharing accepts Archive scope and retains its
  whitelist. No individual public Build result URL is introduced; country, date, templates,
  colours, feedback, exact timestamps, owner/run IDs, Growth, and access remain excluded.
- Account summary/export/deletion include Archive Build through generic Build ownership. Merge
  preview counts same-date Archive Build conflicts; destination is authoritative, source duplicate
  run and attempts are removed, and unique source dates move to the destination.

**Non-Goals:**

- Multiple Build runs for one historical date, Archive Build ranking, public result pages, public
  Profile publication, Gallery entries, notifications, email, push, realtime presence, or Party,
  Challenge, League, Bounty, and Pack Archive variants.
- A second Key, payment, subscription, advertising, purchase prompt, referral attribution,
  share-to-earn, or any other commercialization path.
- Reconstructing an asset revision that was never stored, changing a Historical Draw/Recall
  result, or making Archive completion count as a valid reward-generating play.
- Authenticated featured-date editing, full content CMS, real Supabase/staging deployment,
  multi-instance load proof, or production rollout in this local increment.

## 3. AI System Requirements (If Applicable)

No AI system participates in Historical Build generation, scoring, authorization, feedback,
sharing, or analysis. The Daily flag mapping, Build evaluator, model provenance, and all access and
reward decisions are deterministic, versioned server logic.

## 4. Technical Specifications

**Architecture Overview:**

- `ArchiveHistoryDay.buildStatus` projects `locked|available|active|completed` from one bounded,
  owner-scoped Build summary query. The Archive cursor source revision includes Build status so a
  run transition invalidates an old paginated snapshot instead of silently mixing states.
- `ArchiveLibrary` renders a three-action group only after unlock. Desktop cards use three equal
  columns; rows wrap safely; 390px uses one full-width action per line.
- `ArchiveBuildMode` first calls the pure date-state endpoint. Available state renders a Card,
  zero-reward Alert, and explicit Start button. Active/completed state supplies the saved run to
  shared `BuildMode`, which must not create a second run during mount.
- `build-service` resolves Archive dates through `requireArchiveDayAccess`, creates/restores by
  `(session_id,date_key)`, rechecks access on all mutations, and writes a terminal no-Growth marker
  after completion. Existing Daily/Practice/Pack behavior stays unchanged.
- Build Stats/strict history add Archive scope. Daily and Pack source queries and all public
  ranking/Profile projections remain explicitly unchanged.

**Integration Points:**

- API read: `GET /api/v1/build/archive/:dateKey`.
- API create: existing `POST /api/v1/build/runs` with the strict Archive variant.
- API restore/attempt: existing `/api/v1/build/runs/:runId` and
  `/api/v1/build/runs/:runId/attempts`, with Archive authorization rechecks.
- API Stats/history: existing `/api/v1/stats/me?mode=build&buildMode=archive` and
  `/api/v1/stats/build/history?mode=archive`.
- Database: extend `build_runs.mode` constraints, add Archive unique/lookup indexes and
  owner-scoped find/list adapters, then wrap account merge conflict/combined/commit functions.
- UI: `/archive/`, `/archive/:dateKey/build/`, shared Build components, and
  `/stats/?mode=build&buildMode=archive`.

**Security & Privacy:**

- Archive HTML documents are cookie-invariant client shells: they never read or serialize viewer
  state and use `private, no-store`, `Referrer-Policy: no-referrer`, and
  `X-Robots-Tag: noindex, nofollow`. Their `Vary` preserves Next.js 16 RSC/router negotiation and
  does not add `Cookie`; all viewer-dependent state is fetched after hydration.
- Archive owner APIs use `private, no-store`, append `Cookie` to any existing `Vary`, use
  `Referrer-Policy: no-referrer`, and send `X-Robots-Tag: noindex, nofollow` where applicable.
- Mutations keep same-origin rejection and strict Zod bodies. Client UUIDs, route labels,
  localStorage, and a known historical date are never authorization.
- Locked list paths do not resolve country or Build state for response projection. Build summaries
  contain only date, terminal status, and update time and are queried after canonical owner
  resolution.
- Reads, navigation, Stats, history, copy, PNG download, system share, export, and merge preview
  have zero reward or entitlement side effects.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP / Increment 60: local specification, Memory/Supabase adapters, migration contract, Archive
  actions, pure state API, Historical Build page, zero-reward completion, Archive Build Stats,
  account lifecycle, focused/full tests, production build, and desktop/mobile browser QA.
- v1.1: authenticated featured-date editor under a separate authorization and audit contract.
- v2.0: real Supabase migration/rollback, RLS/RPC ACL, multi-connection create/attempt/merge/delete
  concurrency, long-history query plans/P95, production OAuth merge smoke, and explicit deployment.

**Technical Risks:**

- Historical fidelity: unlock provenance may predate a currently resolvable model. Creation must
  freeze only a resolvable exact pair and describe it as the saved Build revision, never invent an
  unavailable historical asset.
- Duplicate reward recovery: existing completed Build reads can reconcile Growth. Archive must
  take a separate terminal path that never calls `processGrowthPlay`, including retries and merges.
- Concurrent attempt ordering: client retry IDs and the atomic database function must keep a
  single ordered attempt sequence; duplicate recovery cannot authorize a new attempt after access
  disappears.
- Archive list payload growth: status projection must use summaries rather than loading attempts.
  Staging must prove query plans and P95 before deployment.
- Responsive action density: adding a third action can create implicit grid columns. Browser QA
  must measure document/main/action widths at 1280px and 390×844, not infer correctness from CSS.
