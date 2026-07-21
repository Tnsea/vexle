# Increment 58 — Archive Discovery Explorer

## 1. Executive Summary

**Problem Statement:** The private Archive currently returns only the latest thirty UTC dates plus already-unlocked rows. A player with months or years of history cannot jump to a month, find an unlocked country, discover curated dates, or continue through the full historical range without an unbounded first response.

**Proposed Solution:** Add a versioned `archive-discovery-v1` read projection with strict filters, a session-bound stable cursor, privacy-safe featured dates, and progressive loading. The existing play-earned Key, server-derived flag, permanent unlock, Draw-only result, Stats, Replay, sharing, account lifecycle, and zero-reward-loop rules remain unchanged.

**Success Criteria:**

- The default response returns at most thirty descending historical dates and can page without duplicates or omissions from yesterday back to `2020-01-01`.
- A player can jump to any valid UTC month, filter All/Open/Completed/Locked, and search an ISO date or a country that has already been revealed to that owner.
- Locked rows, featured dates, result counts, search behavior, cursor payloads, and errors never reveal a locked date's country or flag code.
- An unlock/completion revision change invalidates an outstanding cursor with a stable `409 ARCHIVE_CURSOR_STALE`; filter tampering, cross-session reuse, malformed payloads, expiry, or unknown query fields fail closed.
- At 390 CSS pixels the document has no horizontal overflow, all form/action controls are at least 44px high, and automatic loading retains an explicit keyboard-operable fallback button.

## 2. User Experience & Functionality

**User Personas:**

- A returning learner who wants a missed Daily from a specific month.
- A collector who wants to reopen a previously revealed country or completed Archive result.
- A new player who needs honest locked-state discovery without answer leakage.
- A keyboard, reduced-motion, or reduced-data user who needs deliberate progressive loading.

**User Stories:**

- As a returning player, I want to jump to a UTC month so that I do not have to scroll through every newer date.
- As a collector, I want to search countries I have already unlocked and filter open/completed dates so that I can resume or review them quickly.
- As a curious player, I want a small set of featured historical dates so that the Archive offers a starting point without revealing the answer.
- As a privacy-conscious player, I want locked dates to remain anonymous even through filters, counts, cursors, and error behavior.

**Acceptance Criteria:**

- The Key balance remains first. A `card card-border` discovery area follows with a labelled search Input, UTC month Select, status Select, default Apply button, and Reset button.
- Search is Unicode-normalized, trimmed, case-insensitive, and at most 64 characters. ISO date fragments may match any historical date; country text matches only the current owner's unlocked/completed rows.
- Month options cover the current historical month through `2020-01`; selecting the current month includes only completed UTC days before today.
- Status values are `all`, `open` (unlocked or completed), `completed`, and `locked`. The exact result count and active filter summary are announced.
- The featured registry is versioned and contains only date/title/note metadata. A locked featured item hides country/flag; an unlocked item may reuse the normal revealed row projection.
- The list loads thirty rows, automatically requests the next signed page near the end, and retains `Load older dates` as a visible fallback. A stale cursor restarts the active query rather than mixing snapshots.
- Empty search/month/status combinations render an informational Alert and a Reset action. No filter or page state is written to analytics, a public URL, local storage, sharing, Growth, ranking, or entitlement state.
- Unlocking from a featured or ordinary row reuses the existing native confirmation Dialog and the same request UUID/idempotency rules.

**Non-Goals:**

- Historical Recall or Classic Build, multi-Key bundles, refunds, transferable Keys, commercial access, subscriptions, advertisements, or invitation/share rewards.
- Searching countries for locked dates, showing future/current Daily answers, public Archive profiles, public Archive search, or indexing Archive pages.
- A general CMS editor, scheduled activation engine, object-storage migration, background export, or production precomputed Archive table in this increment.
- Replacing the existing Draw canvas, result, Stats, Replay, Gallery, or signed share contracts.

## 3. AI System Requirements (Not Applicable)

Archive discovery is deterministic date arithmetic, exact filtering, and signed cursor validation. It does not call a model, infer interests, rank users, generate content, or guess a hidden country. Tests use exact fixtures and boundary assertions.

## 4. Technical Specifications

**Architecture Overview:**

1. `GET /api/v1/archive` validates `q`, `month`, `status`, `cursor`, and `limit` before resolving the canonical private session.
2. `archive-service.ts` reads the existing Growth balance and Archive unlock rows, derives a compact source revision, validates/creates a session-bound HMAC cursor, and generates historical UTC date candidates without a new table.
3. `archive-discovery-v1` applies month/date/status filters. Country matching occurs only against `ArchiveHistoryDay` rows already revealed by an existing unlock.
4. The service returns balance, month options, featured rows, exact active-filter count, one bounded page, and `nextCursor`.
5. `ArchiveLibrary` owns private in-memory filters and an AbortController-protected request lifecycle, appends only pages from the active query, and uses `IntersectionObserver` plus a visible Button fallback.

**Integration Points:**

- Existing `archive_unlocks`, result ownership, `dailyFlagEntry()`, Growth state, account merge/export/delete, and `unlock_archive_daily` remain the only facts and mutation path.
- Cursor version is `archive-discovery-v1`, bound to session, filter hash, page size, historical snapshot date, source revision, last date, and issue time. It expires after thirty minutes.
- Unlock or completion changes the source revision. A later page from the old snapshot returns `ARCHIVE_CURSOR_STALE`, and the UI reloads page one for the same active filters.
- Existing no-argument API behavior remains the latest thirty historical dates, now with a bounded next cursor rather than adding every older unlock to the first response.
- No migration is required. A future indexed/RPC source may replace the initial metadata read only after matching this projector and cursor contract.

**Security & Privacy:**

- Success and representative errors use `Cache-Control: private, no-store`, `Vary: Cookie`, and `Referrer-Policy: no-referrer`; `/archive/` remains `noindex, nofollow` and absent from sitemap.
- Cursor signatures use domain-separated HMAC and the HttpOnly session capability; payloads contain no raw session/account/result ID, country, flag code, drawing, score, Key balance, or entitlement fact.
- Unknown/duplicate query parameters, invalid months/status/limits, oversized search/cursor values, invalid signatures, cross-session cursors, and cursor/filter mismatches fail closed.
- Reading, filtering, paging, observing featured rows, or retrying a stale page never calls Growth, random rolls, guarantees, grants, Pack access, Stickers, Trophies, rankings, goals, shares, or profile mutations.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP / Increment 58: Draw Archive discovery projection, filters, featured registry, stable cursor, progressive UI, tests, desktop/390px browser QA, and documentation.
- v1.1: real Supabase query-plan/P95/RSS verification, large unlocked histories, midnight cursor boundary, account merge/delete concurrency, and production smoke.
- v2.0: separately specified historical Recall/Build, optional rebuildable Archive summary RPC, and authenticated content-operations support for featured-date changes.

**Technical Risks:**

- Filtering all generated dates is linear in the supported date range; the current range is bounded and deterministic, while staging must establish a future threshold before adding a database projection.
- Search can accidentally become a country oracle; country matching is therefore limited to rows whose normal projection already reveals country.
- Auto-loading can trap focus or produce request storms; one in-flight request, active-query identity, a visible fallback, and no focus movement are required.
- UTC midnight can change the newest historical date; the cursor freezes the snapshot date and expires, while a fresh query uses the new server day.
- An unlock between pages can reorder status-filtered results; source revision invalidation prevents mixed snapshots and forces an explicit refresh.

## 6. Local Acceptance Evidence

- Focused Archive/service/API/UI regression: 23/23.
- HTTP integration: 6/6, including strict/duplicate query rejection, private headers, tampered cursor rejection, unlock-driven stale cursor, revealed-country search, and completed status search.
- Full repository suite: 582/582; TypeScript, content release lock, 40-page production build, and `git diff --check` pass.
- 1280×720 runtime: three featured cards, three-column filter form, 44px controls, exact date/month/status behavior, locked-country zero result, and 30→90 automatic continuation without document overflow.
- 390×844 runtime: single-column featured/filter grids, exact date search, all visible controls at least 44px, no document/main horizontal overflow, and no browser warning/error.
- Homepage SEO regression: title, description, canonical, `index, follow`, one H1, one JSON-LD graph, favicon set, and content width remain unchanged. `/archive/` remains `noindex, nofollow`.
- This evidence is local Memory DB/application evidence, not Supabase staging or production deployment evidence.
