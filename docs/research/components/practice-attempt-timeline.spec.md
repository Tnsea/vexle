# Practice Attempt Timeline — Increment 52

## 1. Executive Summary

**Problem Statement**: Practice Draw can be repeated indefinitely, but the current result view only preserves the latest on-screen comparison. A player cannot inspect every prior Practice attempt in order, compare repeated work, or reopen an older private result without leaving the game.

**Proposed Solution**: Add a private, owner-scoped Practice attempt timeline beneath the Practice result. It reads every saved `mode="practice"` Draw result through stable snapshot pagination, lets the player filter by flag, and can reopen any attempt in the existing comparison, Replay, Share, and Challenge experience without creating a new result or reward event.

**Success Criteria**:

- Every valid saved Practice Draw attempt for the canonical owner is reachable through pagination, ordered by `(created_at DESC, id DESC)` with no duplicate or skipped row inside one snapshot.
- The latest page appears after a Practice result is saved, and the current result is identified with `aria-current="true"`.
- Opening, filtering, refreshing, expanding, paginating, reviewing, sharing from, or leaving the timeline creates zero Results, Growth events, Pack access, Archive Keys, claims, grants, Stickers, Trophies, ranking rows, or public profile facts.
- The first response returns at most 8 rows and every later response at most the same signed page size; the hard API maximum is 24 rows.
- The Practice workspace has no document-level horizontal overflow at 1280×720 and 390×844, and all interactive controls are at least 44 CSS pixels.

## 2. User Experience & Functionality

### User Personas

- A repeat learner who wants to see whether several attempts at the same flag improved.
- An anonymous visitor who expects private history to remain available on the current device.
- A connected recovery-profile user who expects merged Practice history to follow the canonical owner across linked devices.

### User Stories

- As a Practice player, I want every scored attempt in one chronological view so that repeated work does not disappear behind the Gallery's latest-per-flag rule.
- As a learner, I want to filter the timeline to one flag so that I can compare repeated attempts without losing the complete all-flags view.
- As a learner, I want to reopen an older attempt in the normal comparison panel so that I can inspect its drawing, correct reference, scoring breakdown, Replay, result sharing, and Challenge action.
- As a privacy-conscious visitor, I want this history to remain private and pure-read so that reviewing it cannot publish data or alter rewards.
- As a keyboard or mobile user, I want chronological, expandable records with predictable focus and large controls so that the feature remains usable without a desktop pointer.

### Acceptance Criteria

- The timeline mounts only for completed private `mode="practice"` Draw results. Daily, Pack, Archive, Bounty, Challenge, Recall, Build, public result shares, Gallery, Stats, Ranking, Party, and public Profile do not receive it.
- The default scope is all Practice flags for the current canonical owner. A semantic Select can filter to any flag present in the owner's Practice history; changing the filter starts a fresh snapshot.
- Each row shows country, score, Grade, UTC completion time, whether a drawing Replay exists, and whether the saved answer revision is exact or the current reference must be used.
- Rows are newest first. Equal-millisecond rows use descending internal result ID only inside the server cursor/order contract; no internal owner ID is returned.
- The current attempt is labelled `Current result` and receives `aria-current="true"`.
- Expanding an item loads only its private thumbnail/reference presentation. A failed thumbnail does not prevent the summary, score, or review action from working.
- `Open comparison` fetches an owner-authorized detail and reuses the existing Practice ResultPanel. It does not insert, score, claim, grant, or increment anything.
- `Practice this flag` opens a fresh uncompleted Practice puzzle for that exact flag. Only a later valid Reveal follows the ordinary capped Practice-family reward rules.
- `Load more attempts` appends the next immutable snapshot page, announces loaded/total progress, prevents duplicate requests, and retains already loaded rows after a retryable failure.
- A bad, altered, foreign-owner, different-filter, different-page-size, expired-format, or post-merge cursor returns a private 400 response and the UI can refresh from the first page.
- Anonymous first use may establish the ordinary HttpOnly session. No timeline route creates a public token, analytics identity, browser fingerprint, localStorage mirror, or server-side read receipt.
- Connected-account merge moves results through the existing account lifecycle; cursor signatures bind the resolved canonical owner so a pre-merge source cursor cannot cross into the merged owner silently.
- Full account export/deletion continues to include/remove the underlying result facts through the existing result lifecycle. The timeline adds no second data store.

### Non-Goals

- No new scoring, best-score calculation, leaderboard, recommendation engine, streak, reward, probability, guarantee, commerce, notification, or public activity feed.
- No deletion or Gallery visibility mutation from the timeline. Gallery Hidden/Visible state does not remove a private attempt from learning history.
- No automatic public sharing and no public URL for the whole timeline.
- No Recall, Build, Pack, Archive, Challenge, Bounty, or Party attempt rows.
- No replacement for the aggregate Draw Stats page or Gallery's latest artwork collection.

## 3. AI System Requirements

Not applicable. Ordering, filtering, provenance resolution, scoring display, and access control are deterministic server contracts and use no model inference.

## 4. Technical Specifications

### Architecture Overview

1. `PracticeAttemptTimeline` requests `GET /api/v1/practice/attempts?limit=8&country=...` after a private Practice result is visible.
2. `practice-attempt-service` resolves the canonical owner, validates or creates a signed snapshot cursor, and calls a dedicated database projection over `results` where `mode='practice'`.
3. The database returns a minimal ordered page plus total count and the complete country-filter set. PNG/base64 and drawing timelines are not included in list responses.
4. The client renders a daisyUI vertical compact Timeline. Native/daisyUI Collapse semantics expose per-row preview content; standard Buttons drive review and pagination.
5. `GET /api/v1/practice/attempts/:resultId` owner-authorizes one Practice result and returns the same `PuzzleResponse` shape already consumed by `FlagGame`, including the saved drawing only for that single review.
6. `FlagGame.applyPuzzle` restores the frozen resolvable reference (or current-reference fallback), drawing, score, Grade, breakdown, Replay timeline, and existing result actions without submitting a result.

### Integration Points

- Existing `results` table is the only attempt source. Add a partial index on `(session_id, created_at DESC, id DESC) WHERE mode='practice'` and a stable, security-definer page RPC for one-snapshot total/items/filter projection.
- `VexleDatabase` gains minimal list/detail methods with equivalent Memory and Supabase behavior.
- The cursor is HMAC-signed with `VEXLE_PRACTICE_HISTORY_SECRET`, binds canonical owner + filter + page size + snapshot + last tuple, and never exposes the owner ID.
- `ResultPanel` mounts the timeline only for a non-hidden Practice result and passes review/start callbacks owned by `FlagGame`.
- Existing private thumbnail, result Share, Replay, and Challenge flows remain the only detailed actions; their current authorization and zero-read-reward rules stay authoritative.

### Security & Privacy

- All list/detail responses use `Cache-Control: private, no-store`, `Vary: Cookie`, and `Referrer-Policy: no-referrer`.
- Both routes resolve an HttpOnly session and enforce `row.session_id = canonical_owner AND mode='practice'` before returning data.
- List JSON excludes session/account IDs, PNG/base64, raw timelines, Growth state, probability/roll state, access grants, claims, collection writes, ranking publication, and challenge tokens.
- Detail returns exactly one owner-authorized result. Unknown, foreign, non-Practice, deleted, or unavailable records use the same 404 shape.
- The page is client-loaded private content. No attempt appears in static HTML, metadata, JSON-LD, sitemap, Open Graph, Twitter cards, or analytics payloads.
- Legacy results with no exact saved model pair remain visible, but the UI explicitly labels the comparison as `Current reference`; it never claims historical exactness.

## 5. Risks & Roadmap

### Phased Rollout

- **MVP / Increment 52**: all-attempt snapshot timeline, country filter, current marker, private detail review, exact-flag retry, responsive/accessibility gates, Memory + Supabase contracts, automated tests, and local production browser verification.
- **v1.1**: production query-plan evidence, pre-generated private thumbnails/object storage, longer-history performance telemetry, and real Supabase merge/delete concurrency validation.
- **v2.0**: optional learner-authored notes or comparisons only after a separate privacy, retention, export, and abuse contract. No reward coupling.

### Technical Risks

- Large histories can make count queries expensive; the partial index, bounded page size, minimal projection, and staging `EXPLAIN` gate mitigate this before deployment.
- Two-query pagination can drift under concurrent writes; the Supabase path therefore uses one stable RPC snapshot and the Memory path applies the same snapshot boundary and tuple order.
- Account merge can change the canonical owner during browsing; owner-bound cursor signatures must fail closed and require a first-page refresh.
- Old model assets may be unavailable; summary history remains intact while detail comparison uses an explicit current-reference fallback.
- A restored historical result could accidentally reuse submission UI state; component tests and browser checks must prove Reveal stays locked until the user explicitly starts a new Practice puzzle.
