# Social Safety — Increment 48 authoritative specification

Status: local implementation accepted; release/staging gates remain open

Source of truth: `docs/VEXLE-FULL-FEATURE-PARITY-PRD.md` Phase 4

Rules version: `social-safety-v1`

## 1. Outcome

Social Safety gives a connected recovery profile an explicit way to block a known Vexle player and report a public display-name or social interaction encountered through an accepted Friend connection or a shared Private League.

The feature is a private safety boundary, not a public moderation feed. It does not add friend search, public profiles, messaging, reputation scores, automated sanctions, rewards, referral credit, or a new discovery surface.

## 2. Eligibility and subject capability

- Only a connected recovery profile can read or mutate Social Safety state.
- A player is actionable only after the viewer has encountered them through an accepted Friend connection or a Private League membership visible to the viewer. There is no arbitrary username, email, account-ID, or token lookup.
- Friend and League private projections expose a viewer-scoped `safetySubjectKey` for eligible other people. It is a 43-character HMAC capability derived from the canonical viewer, canonical subject, and `social-safety-v1` domain.
- The key contains no session/account/connection/member/League ID and cannot be used by another viewer. The service resolves it only against the viewer's current eligible Friend/League subjects.
- A subject key is never rendered in a public document, metadata, URL, analytics parameter, log message, account export, or error response.

## 3. Blocking

- `Block` is an explicit, confirmed mutation with a UUID `requestId`. The block is directed, but either person's active block applies a symmetric visibility barrier to the pair.
- A block immediately removes the accepted Friend connection from both Account projections and prevents either person from accepting any current or future personal Friend Invite from the other.
- Blocking does not delete the underlying connection, completed Challenge facts, Draw results, League membership, snapshots, audit history, or Party results. Unblocking can therefore restore the Friend projection if the connection still exists.
- In a shared Private League, ranking facts remain so totals and ordering cannot be manipulated. Each side sees the other as `Blocked member`, cannot open the other's limited public profile, and receives no `safetySubjectKey` for the blocked row. Owner membership controls remain available by the existing opaque member ID.
- Existing Challenge, League, or Party capability URLs are not revoked by a social block. The v1 barrier prevents Friend acceptance and shared Friend/League identity projection; capability-specific cancellation, removal, leave, close, or revoke controls remain authoritative for those products.
- The Account safety panel lists active blocks using the public-name snapshot saved when the block was created, the block time, and a fresh viewer-scoped key usable only for explicit `Unblock`.
- A profile may keep at most 100 active directed blocks. Repeating the same semantic action is idempotent; unblocking an already-unblocked subject returns the stable current state.

## 4. Reporting

- `Report` is available only beside an eligible Friend or League subject. It does not automatically block; the UI offers blocking as a separate action.
- The reporter chooses one reason: `abusive-name`, `impersonation`, `harassment`, `spam`, or `other`. An optional note is normalized plain text of at most 500 Unicode characters; URLs, control characters, HTML, and binary content are rejected.
- The server saves reporter, canonical subject, source (`friend` or `league`), optional source entity, public-name snapshot, reason, note, server time, and an immutable `received` status. Responses never reveal internal IDs or another person's report history.
- A UUID request is idempotent and payload-bound. The same reporter/subject/source/reason within 24 hours resolves to the existing report instead of creating volume. A reporter may submit at most 20 new reports per UTC day.
- Reporting creates no automatic suspension, name change, membership change, notification, or public mark. Admin triage, evidence attachments, sanctions, appeals, and outbound notification are later operational work.

## 5. Friend and League projection rules

- `GET /api/v1/friend-invites/me` excludes a connection when either canonical participant currently blocks the other. Its accepted/shared aggregates are recomputed from the remaining visible connections.
- Friend acceptance checks the block pair in the same database mutation that checks self/pair uniqueness. A blocked pair receives a stable generic conflict and no new connection, session-owned reward, or notification.
- League detail computes block visibility for the current viewer. The viewer's own row is unchanged; a mutually blocked other row is pseudonymized consistently in both roster and ranking and has `profileAvailable=false`.
- The member public-profile endpoint returns a generic unavailable response for a blocked pair. Block state never changes League counts, ranking score, join policy, capacity, snapshot, or Owner audit history.

## 6. API and response security

- `GET /api/v1/social-safety` returns prerequisites plus the viewer's active block list. It is `private, no-store`, `Vary: Cookie`, and `no-referrer`, and creates no session.
- `POST /api/v1/social-safety/blocks` accepts only `{ action: "block"|"unblock", subjectKey, requestId }` in strict same-origin JSON no larger than 512 bytes.
- `POST /api/v1/social-safety/reports` accepts only `{ subjectKey, source, reason, note?, requestId }` in strict same-origin JSON no larger than 1,024 bytes.
- Success and representative errors are private/no-store, Cookie-varying, no-referrer responses. Missing recovery, stale/foreign subject keys, block limits, report limits, request conflicts, and malformed bodies use stable codes without target enumeration.
- Browser roles receive no table or RPC grants. Supabase access is service-role-only through versioned business RPCs; Memory and Supabase adapters keep the same idempotency, block-pair, quota, merge, export, and deletion semantics.

## 7. Account lifecycle

- Account merge canonicalizes blocker and subject on every block/report, removes self-blocks, collapses duplicate directed blocks, and preserves the earliest active block time.
- Reports that become self-referential during merge are removed. Duplicate report windows collapse without exposing or reassigning another person's reports.
- Account export includes only the viewer's active block display-name snapshots and times plus the viewer's own report reason/source/time/status. It excludes subject keys, canonical identifiers, notes, report IDs, receipts, and reports submitted by other people.
- Full account deletion removes blocks in either direction, reports made by or about the deleted canonical owner, and mutation receipts involving that owner. Other players' unrelated data remains intact.

## 8. UI and accessibility

- Friend connection rows and eligible League member rows expose labelled `Report` and `Block` actions with at least 44px touch targets.
- Blocking uses a native keyboard-trapped `dialog` with a clear consequence summary, safe Cancel action, destructive confirmation, Escape/backdrop close, focus restoration, and busy-state disabling.
- Reporting uses a native `dialog`, radio/Select reason control, labelled optional Textarea, live character count, validation summary, safe Cancel, and explicit `Send report`.
- Account includes a private `Safety` Card with an explanatory Alert, empty/loading/error states, an active-block List, and confirmed `Unblock` actions.
- Status is announced without relying on color. At 390×844 dialogs, Lists, fields, and actions stay within the viewport with no horizontal scrolling; all primary controls remain at least 44px.

## 9. Zero-entitlement and privacy boundary

- Reading, opening, blocking, unblocking, reporting, retrying, or reviewing safety state creates no valid play, Growth step, roll, guarantee movement, Archive Key, Pack access, Bounty fact, Sticker, Trophy, Ranking consent, Gallery item, Challenge, League membership, Party room, or share.
- Safety state is never a condition for gaining access or improving odds. Reports and blocks are not displayed as achievements, counts, streaks, or public reputation.
- No IP address, user agent, device fingerprint, OAuth identity, email, recovery secret, drawing, score, or private capability is copied into a report.

## 10. Acceptance gates

1. Only connected profiles can read, block, unblock, or report; read failures create no session.
2. Subject keys are viewer-scoped, non-enumerating, and accepted only for a current Friend/League subject or an existing active block owned by the viewer.
3. Block/unblock is idempotent, payload-bound, limited to 100 active blocks, and suppresses Friend projections symmetrically.
4. A blocked pair cannot accept a personal Friend Invite, including concurrent accept/block races.
5. Shared League ranking facts remain stable while blocked names are pseudonymized and public profiles fail closed.
6. Report reasons, note normalization, 24-hour deduplication, 20/day quota, and immutable `received` status are server-enforced.
7. Merge/export/delete implement §7 without leaking notes, identifiers, capabilities, or another person's reports.
8. Safety reads and mutations have zero entitlement and zero social auto-action side effects.
9. Service/API/UI/migration tests, full suite, TypeScript, production build, and diff checks pass locally.
10. 1280×900 and 390×844 browser QA covers Friend and League report/block, Safety list/unblock, focus restoration, ≥44px controls, zero root overflow, zero console warning/error, and unchanged home SEO.
11. Real PostgreSQL/Supabase migration compilation, RLS/RPC ACL, double-connection races, moderation operations, staging smoke, and production deployment remain separate release gates.

## 11. Out of scope

- Friend search, contact import, follow/follower graph, public Profile, messaging, comments, reactions, inbox notifications, push/email, or targeted Friend-to-League/Party delivery.
- Automated content classification, automated sanctions, staff moderation console, evidence attachments, appeal workflow, law-enforcement workflow, or transparency reports.
- Blocking arbitrary visitors, IP/device blocking, Challenge capability revocation, League membership removal, Party room removal, or retroactive deletion of shared play facts.

## 12. Local acceptance evidence

- Gates 1–8 are covered by service, API, UI, lifecycle, migration-contract, Friend, and Private League regression tests. The suite exercises connected-profile prerequisites, viewer-scoped/foreign/stale subject keys, 100 active blocks, symmetric Friend suppression, accept-after-block rejection, League pseudonymization/profile failure, five report reasons, Unicode note validation, 24-hour deduplication, 20/day quota, request conflicts, merge/export/delete, private response headers, and zero-entitlement invariants.
- Gate 9 passes locally with `npm test` at 499/499, `npm run typecheck`, `npm run build` with 37 static pages, and `git diff --check`.
- Gate 10 passes in the real local browser. At 1280×900, Friend and League Report → Block → Safety Unblock both complete; a two-member League retains two active members and two valid Daily results while the subject becomes `Blocked member`, then restores `Safety Member` without a page reload. At 390×844, the document has no horizontal overflow, visible safety actions are 44px, the report box is 344×516, the block box is 344×285, both remain inside the viewport, and console warning/error output is empty. Safe cancellation and focus restoration were also exercised.
- The home page remains `Vexle – Daily Flag Drawing Game, No Sign Up` with the existing description, `https://vexle.net` canonical, `index, follow`, one H1, one JSON-LD script, `/seo/favicon.svg`, no Safety region, and no Report/Block buttons in main content.
- Gate 11 is intentionally not claimed by local evidence. `202607190006_social_safety.sql` still requires real PostgreSQL/Supabase compilation and rollback, grants/RLS/RPC inspection, double-connection accept/block and merge/delete races, moderation operations, staging smoke, and an approved production deployment.
