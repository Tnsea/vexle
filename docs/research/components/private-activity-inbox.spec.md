# Private Activity Inbox — Increment 51 authoritative specification

Status: local acceptance complete; real Supabase/staging and production release gates remain open
Source of truth: `docs/VEXLE-FULL-FEATURE-PARITY-PRD.md` Phase 4
Rules version: `private-activity-v1`

## 1. Outcome

The Private Activity Inbox gives a connected recovery profile one bounded place to notice meaningful changes in existing Friend, Draw Challenge/Rematch, and Private League workflows. It is an in-site private inbox, not email, push, realtime presence, chat, a public feed, or a reward surface.

The inbox is a projection of existing server-authoritative facts. It does not write a second copy of Friend connections, Challenge state, League membership, scores, or entitlements. The only new persistent user state is an owner-scoped read receipt.

## 2. Eligibility and entry point

- Only a connected recovery profile can read or mark activity. Anonymous play and public capability previews continue to work without an inbox.
- Account embeds the inbox before Friend and League management. There is no indexed activity route, public notification count, username lookup, contact import, follower graph, or public feed.
- Account initially loads the newest page. A visible unread count is private to the current canonical recovery profile.
- The first version retains at most the newest 100 eligible events from the preceding 30 days. There is no infinite history or background polling.

## 3. Authoritative event projection

Eligible events are derived at read time from existing authoritative rows and timestamps:

### Friend

- `friend-accepted`: the inviter is told that another player explicitly accepted the personal invite. The acceptor does not receive a redundant notification for their own action.
- The displayed actor name is the already-public Ranking name when available; otherwise it is `A Vexle player`.
- A currently blocked Friend pair remains omitted, matching the private Friend projection. Removing or hiding a connection does not manufacture a notification.

### Draw Challenge and Rematch

- `challenge-accepted`: the creator is told that the invited player accepted.
- `challenge-completed`: both participants are told that comparison is ready after both valid entries complete.
- `rematch-ready`: the intended original participant is told that the other participant explicitly created a fresh Rematch.
- Every Challenge event returns to the same validated private capability. The API never exposes challenge/result/session IDs, token hashes, drawings, scores, timelines, recovery data, or a capability belonging to an unrelated viewer.

### Private League

- `league-join-requested`: the Owner sees an approval request.
- `league-member-joined`: the Owner sees an open join or an approved member becoming active.
- `league-request-approved`, `league-request-rejected`, and `league-member-removed`: the affected member sees the decision.
- `league-member-left`: the Owner sees a member leave.
- `league-closed`: non-owner members see that the Owner closed the League.
- Events use the saved moderated member-name snapshot and League name. They do not expose scores, member IDs, invite codes, pending totals, account IDs, or recovery identity.

## 4. Identity, ordering, retention, and reads

- Each projected event has an opaque 43-character HMAC key derived from its rules version, event kind, authoritative source identity, and source transition timestamp. It contains no decodable ID and is scoped by eligibility on every request.
- The server maps a submitted key back only against the current viewer's eligible 30-day projection. Unknown, expired, foreign, stale, or malformed keys fail generically and cannot create a receipt.
- Ordering is `occurredAt` descending, then the stable opaque event key. At most 100 events are returned.
- Read receipts store only canonical owner, a domain-separated event fingerprint, `readAt`, and an idempotent mutation receipt. They do not store display names, League names, Challenge tokens, scores, drawings, or messages.
- `mark-one` marks exactly one currently eligible event. `mark-all` marks the current bounded projection. Repeats are idempotent, and reusing a UUID request ID for a different payload fails closed.
- Reading an event does not delete it. Source deletion, privacy filtering, expiry, account lifecycle, or the 30-day window can make it disappear.

## 5. API and response security

- `GET /api/v1/activity` returns prerequisites, server time, retention limit, unread count, and the bounded event list. It never creates a session.
- `POST /api/v1/activity/read` accepts strict same-origin JSON no larger than 1,024 bytes: `{ action: "mark-one", eventKey, requestId }` or `{ action: "mark-all", requestId }`.
- Both endpoints are `private, no-store`, `Vary: Cookie`, and `Referrer-Policy: no-referrer`.
- Event rows contain only `eventKey`, kind/category, short title/body, occurrence/read timestamps, and an eligible relative action URL.
- Error responses never include raw database errors, source IDs, token hashes, another user's state, or whether a syntactically valid foreign event exists.

## 6. Account lifecycle and safety

- Account merge moves source read receipts to the destination canonical owner and collapses duplicates. Because event fingerprints are source-fact based rather than owner based, already-read eligible events remain read after merge.
- Account export includes only the current viewer's bounded event kind/category/title, occurrence time, and read time. It excludes event keys, action URLs, source IDs, other-person identifiers, token material, and mutation receipts.
- Full deletion removes the owner's read and mutation receipts. Existing Friend/Challenge/League deletion and anonymization rules remain authoritative for whether another user's source projection still exists.
- Social blocks suppress Friend-derived identity activity. League block pseudonymization and ranking preservation remain unchanged; the inbox never becomes a bypass to a blocked public profile.

## 7. UI and accessibility

- The Account Card has a labelled unread Badge, Refresh and `Mark all read` controls, plus loading, prerequisite, empty, error, and populated states.
- Each row has a text category, title, body, timestamp, explicit `Open` link, and an unread/read label; color is not the only signal.
- Opening an unread item first marks it read, then navigates. Failure keeps the row and provides a retry path rather than silently navigating with stale state.
- Buttons and links are at least 44px. At 320 CSS px the list, metadata, actions, and long translated text wrap without document or internal horizontal scrolling.
- The inbox does not autoplay, open a dialog on load, request browser notification permission, poll in the background, or steal focus.

## 8. Zero-entitlement and privacy boundary

- Listing, refreshing, counting, marking, opening, retrying, exporting, or merging activity creates no valid play, Growth step, roll, probability change, guarantee movement, Archive Key, Pack access, Bounty fact, Sticker, Trophy, Ranking consent, Gallery item, Friend connection, Challenge, League membership, Party room, or share.
- Unread count, read streak, response speed, link opening, share activity, invite volume, and notification volume are never eligibility or reward inputs.
- There are no ads, subscriptions, paid boosts, currency, referral rewards, notification-gated content, or commercial attribution.
- There is no email, SMS, operating-system push, service worker subscription, WebSocket/SSE notification stream, browser permission prompt, direct message, comment, reaction, public activity feed, view count, or notification analytics.

## 9. Acceptance gates

1. Only a connected canonical recovery profile can read or mark activity; failed reads create no session.
2. Friend, Challenge/Rematch, and League source transitions project only to the intended participants with the field whitelist in §5.
3. Foreign, malformed, stale, expired, blocked, or no-longer-eligible event keys cannot create read receipts.
4. Mark-one and mark-all are same-origin, bounded, UUID-idempotent, payload-bound, and preserve stable unread totals.
5. The newest 100 events inside 30 days are ordered deterministically; older facts and excess rows are excluded.
6. Merge/export/delete follow §6 without exposing capabilities or another person's private identifiers.
7. All inbox reads and mutations satisfy §8 and leave every existing entitlement ledger unchanged.
8. Focused service/API/UI/database/migration tests, full tests, TypeScript, production build, and `git diff --check` pass locally.
9. Desktop and 390×844 browser QA covers empty, unread, mark-one/open, mark-all, refresh, error recovery, ≥44px targets, no root overflow, and zero console warning/error.
10. Account remains noindex; homepage title, description, canonical, robots, H1, JSON-LD, favicon, and content layout remain unchanged.
11. Real PostgreSQL/Supabase migration compilation, RLS/RPC ACL, merge/read races, staging smoke, email/push provider selection, and production deployment remain separate release gates.

### Current evidence — 2026-07-19

- Implemented: Memory/Supabase adapter contract, `private-activity-v1` service, Friend/Challenge/Rematch/League projection, `GET /api/v1/activity`, `POST /api/v1/activity/read`, Account UI, merge/export/delete, Privacy/Terms, and `202607190008_private_activity.sql`.
- Passed: focused Private Activity/Account 9/9; cross-surface Account/Friend/Challenge/League/Safety/Activity 82/82; full suite 531/531; final TypeScript; final production build with 37 static pages; `git diff --check`.
- Browser/HTTP/SEO: 1440×1000 and 390×844 production-browser coverage passed for a fresh no-profile prerequisite, empty state, real Friend unread events, Refresh, mark-one/open, mark-all, controlled fetch failure with rows retained, and recovery. Desktop root/Activity widths were 1425/1425 and 1118/1118; mobile root/Activity widths were 375/375 and 374/374. Every Activity action was 44px high and normal-flow warning/error logs were empty. Account remained noindex, private routes stayed out of sitemap, anonymous GET created no session and kept all private headers, and the homepage SEO/content entry points were unchanged.
- Local acceptance gates 1–10 are satisfied.
- Still open for release: real PostgreSQL/Supabase compile/rollback, RLS/RPC ACL, merge/read double-connection races, cross-instance consistency, production secret, staging smoke, and deployment. Email/push provider selection remains a later external-notification decision and is not evidence that the in-site inbox itself has shipped.

## 10. Out of scope

- Email, SMS, push, service workers, realtime delivery, sound, browser badges, cross-device socket synchronization, scheduled digests, and notification preferences.
- Arbitrary messages, contact search/import, follower graphs, reactions, comments, public feeds, public activity, or targeted Friend-to-Party delivery.
- Challenge cancellation notices (the current authoritative row does not retain a participant actor), staff moderation notices, report outcomes, sanctions, appeals, legal notices, marketing campaigns, CMS announcements, Bounty reminders, Daily streak nudges, or reward prompts.
- Any commercialisation, referral attribution, share reward, notification reward, probability change, or paid entitlement.
