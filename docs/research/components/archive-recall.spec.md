# Increment 59 — Historical Archive Recall

## 1. Executive Summary

**Problem Statement:** Archive currently restores only the historical Draw surface. A visitor who
has permanently opened a completed UTC Daily cannot play, resume, review, analyse, or share the
three-round Recall experience for that same date, even though the Archive Key contract says the
date itself is unlocked permanently.

**Proposed Solution:** Extend every already-unlocked historical Daily with one server-owned
`archive` Recall run. The server recreates the date's deterministic three-round Daily Recall set,
freezes the exact flag-model provenance when the run is first created, restores partial progress,
and exposes the completed result through private Archive Recall Stats, deep analysis, and the
existing signed Recall sharing flow. Starting or completing Historical Recall consumes no
additional Archive Key and produces no Growth, Daily Recall Streak, or ranking effect.

**Success Criteria:**

- 100% of unlocked historical dates expose Start, Resume, or Review Recall without another Key;
  locked, current, future, malformed, and pre-epoch dates fail closed.
- Repeated create requests for the same canonical owner and date return the same run, while every
  round remains server-timed, ordered, idempotent, and recoverable after reload.
- A completed Archive Recall appears in `All Recall` and `Archive Recall` Stats and strict private
  analysis, but changes Growth, Archive Key balance, Daily Recall Streak, and Daily Recall ranking
  by exactly zero.
- A completed Archive Recall can create the existing 30-day signed Recall share with immediate
  historical answer reveal and no internal owner, run, response-time, Growth, or entitlement data.
- Desktop and 390×844 browser flows have no document-level horizontal overflow, keep all primary
  controls at least 44px, and preserve the homepage SEO title, description, canonical, robots,
  H1, JSON-LD, and favicon contract.

## 2. User Experience & Functionality

**User Personas:**

- Returning anonymous visitor: has earned a Key and wants to recover a missed historical Daily as
  a memory game, not only as a drawing.
- Linked recovery-profile visitor: expects the same canonical historical run on every connected
  browser and after an explicit account merge.
- Stats-focused visitor: wants historical Recall separated from current Daily competition and
  Practice/Pack training.

**User Stories:**

- As a visitor with an unlocked date, I want to start Historical Recall without another Key so
  that the permanent date unlock covers the complete historical Daily experience.
- As a visitor who leaves mid-run, I want the Archive row and date page to offer Resume Recall so
  that a refresh or another linked browser does not lose my server-saved round.
- As a visitor who completes the run, I want to review the three-round result, open its private
  Stats, and share it so that historical play has the same result loop as other Recall modes.
- As a Daily player, I want historical Recall excluded from today's streak and ranking so that old
  dates cannot change current competition.

**Acceptance Criteria:**

- One Archive Key permanently unlocks one historical UTC date. Draw and Recall both use that one
  saved authorization; Recall never decrements `archive_keys` and never asks for a second Key.
- Locked rows expose only Unlock. Unlocked rows expose `Play/Review Draw` plus `Start`, `Resume`, or
  `Review Recall`, derived from server data. No locked response leaks its country, flag code, or
  Recall state beyond `locked`.
- `/archive/:dateKey/recall/` is private and `noindex, nofollow`. Its breadcrumb returns to Archive
  and the matching historical Draw. The page explains the no-extra-Key and no-competitive-impact
  boundary before play.
- `GET /api/v1/recall/archive/:dateKey` is a pure authorized read. It returns the one saved run or
  `null`; it never creates a run, repairs rewards, or changes access.
- `POST /api/v1/recall/runs` accepts strict `{ mode: "archive", archiveDateKey }`. Country, flags,
  score, timing, model identity, and authorization are derived only by the server.
- The canonical owner may have at most one Archive Recall run per date. Same-date retries return
  the saved run; the database constraint remains the final concurrency authority.
- Generation uses the same `daily:${dateKey}` seed as Daily Recall. The resulting three rows, six
  template candidates per round, rules version, and current publication-approved flag-model pair
  are frozen at creation; stored rows, not a later generator, own restoration.
- Every start, template selection, answer submission, result restore, and share rechecks run owner,
  `mode=archive`, historical date shape, saved Archive authorization, and frozen content. Removing
  or corrupting authorization fails closed before mutation.
- The existing three phases remain unchanged: one server-timed flash, six structures, numbered
  region palette, server score, side-by-side comparison, and three-round summary out of 450.
- Archive completion writes `growth_steps_awarded=0` and `growth_reason=archive_no_growth` as an
  internal terminal decision without creating a Growth event. It leaves Growth steps, probability,
  guarantee distance, claims, Pack access, Stickers, Trophies, Archive Keys, and play remainder
  unchanged.
- Archive completion always has `streak=0`, never enters Daily Recall ranking source queries, and
  never unlocks or changes today's Daily Recall handoff.
- Recall Stats adds `archive` to `all|daily|practice|packs|archive`. Archive activity is bucketed by
  server completion day for periods, current week, and long-term trends; the historical puzzle date
  remains visible in private run history. Daily Streak continues to use only `mode=daily`.
- Deep analysis validates Archive metadata as `date_key != null`, `pack_key = null`, and exactly
  three current-rule rounds. It exposes `Archive Recall · YYYY-MM-DD` only in the private history.
- Signed Recall sharing accepts completed Archive runs. Because the selected Daily is already over,
  `spoilerHidden=false`; the public projection may reveal the three countries and frozen public
  model identity but never user colours, structures, exact response time, owner/session IDs,
  Growth, access, or account data.
- Account summary/export/deletion include Archive Recall through existing generic Recall ownership.
  Merge preview counts same-date Archive Recall conflicts; destination is authoritative, source
  duplicates and their rounds are removed, and no Growth reconciliation is needed because Archive
  Recall never created a reward event.

**Non-Goals:**

- Historical Classic Build, Pack/Challenge/League/Party Archive variants, or Archive Recall ranking.
- A second Key, payment, subscription, advertisement, purchase prompt, share-to-earn action, or any
  other commercialization path.
- Replaying one Archive date into multiple Stats runs, changing the historical Draw result, or
  backfilling an exact asset revision that was never stored for this visitor.
- Public Archive discovery, public Profile publication, sitemap inclusion, notifications, email,
  push, realtime presence, or an authenticated Archive editor.
- Production Supabase/staging deployment, multi-instance load proof, or production rollout in this
  local increment.

## 3. AI System Requirements (If Applicable)

No AI system participates in Archive Recall generation, scoring, authorization, sharing, or
analysis. Date selection is deterministic, scoring uses the versioned Recall/Build evaluator, and
all product decisions are enforced by typed server code and database constraints.

## 4. Technical Specifications

**Architecture Overview:**

- `ArchiveHistoryDay.recallStatus` projects `locked|available|active|completed` from one bounded
  owner-scoped Recall summary query. Archive cursor source revision includes that projection so a
  completion cannot silently change rows inside an existing paginated snapshot.
- `ArchiveLibrary` renders an action group only after unlock. Draw and Recall destinations remain
  explicit, keyboard reachable, and single-column below 720px.
- `ArchiveRecallMode` is a small client route adapter around the shared `RecallMode`. The shared
  component receives `archiveDateKey`, uses a date-scoped recovery key, loads the archive state API,
  hides Growth/Build/ranking controls, and keeps the existing Steps, painter, results, and Share
  Center.
- `recall-service` authorizes the date through the saved `archive_unlocks` row, creates
  `mode=archive`, restores by `(session_id,date_key)`, rechecks access on every mutation, and writes
  a terminal zero-Growth decision after round three.
- Base Stats and strict deep analysis accept the new mode and add a first-class Archive scope;
  Daily ranking queries stay explicitly `mode=daily`.

**Integration Points:**

- API read: `GET /api/v1/recall/archive/:dateKey`.
- API create: existing `POST /api/v1/recall/runs` with strict Archive body validation.
- API mutations: existing `/api/v1/recall/runs/:runId/rounds/:round/*` and result restore routes.
- API sharing: existing `POST /api/v1/recall/shares` and signed public Recall route.
- Database: extend `recall_runs.mode` and mode/date constraints, add partial unique and lookup
  indexes for Archive, add owner-scoped list/find methods, and extend account-merge projections.
- UI: `/archive/`, `/archive/:dateKey/recall/`, `/stats/?mode=recall&recallMode=archive`, existing
  signed Recall share page.

**Security & Privacy:**

- Archive pages and owner APIs use `private, no-store`, `Vary: Cookie`, `Referrer-Policy:
  no-referrer`, and `X-Robots-Tag: noindex, nofollow`. Public signed Recall remains noindex,
  no-referrer, expiry-bound, and bearer-token scoped.
- Mutation routes keep same-origin rejection and strict Zod bodies. Client UUIDs, date labels, and
  localStorage are never authorization.
- Locked Archive list rows never invoke country resolution for search or response projection.
  Recall summaries are queried only after owner resolution and expose no run IDs in the list.
- Server timestamps own flash windows and completion. Existing point/rank/model integrity checks
  continue to run before public sharing or private deep analysis.
- Reads, navigation, Stats, analysis, copy, download, Web Share, public-link creation, account
  export, and merge preview have zero entitlement or reward side effects.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP / Increment 59: local schema contract, Memory/Supabase adapters, Archive entry actions,
  historical Recall route, zero-reward completion, Archive Stats/analysis scope, signed sharing,
  account lifecycle coverage, focused/full tests, production build, and desktop/mobile browser QA.
- v1.1: Historical Classic Build under its own server-owned run and independent Stats scope after a
  separate product contract.
- v2.0: real Supabase staging migration/rollback, large-history query plans, multi-instance
  concurrency, production OAuth merge smoke, P95 budgets, and deployment approval.

**Technical Risks:**

- Historical fidelity: the date seed recreates the Daily country set, while model provenance is
  frozen when Archive Recall is first created. The UI must not claim an unstored historical asset
  revision.
- Merge uniqueness: adding one run per owner/date requires both Memory and PostgreSQL merge paths
  to delete same-date source duplicates before moving the remaining rows.
- Cursor drift: Recall status changes are part of Archive source revision, so infinite-scroll
  continuation may return a controlled stale-cursor restart instead of mixing states.
- Reward regression: generic Recall completion currently processes Growth. Archive must have an
  explicit terminal zero-reward branch and tests comparing the entire entitlement snapshot before
  and after completion/share/Stats.
- Mode exhaustiveness: sharing, card copy, public page, Stats, deep analysis, training goals, URL
  restoration, and tests all use mode unions; every branch must label Archive explicitly rather
  than silently treating it as Practice.
