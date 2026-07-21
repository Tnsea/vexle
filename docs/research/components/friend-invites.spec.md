# Friend Invites and Shared Play Specification

## Status

- Increment: 41.
- Rules version: `friend-invite-v1`.
- Scope: one rotatable personal invite link for a connected recovery profile, explicit anonymous acceptance, and a private Account summary of accepted relationships and completed Draw Challenge activity.
- Release status: local implementation, automated tests, production build, and desktop/mobile real-browser QA passed; Supabase staging and production deployment remain pending.

## Product intent

Friend Invites let a player say “play Vexle with me” without turning sharing into a reward mechanic. The feature must answer:

1. Does this recovery profile have an active personal invite link?
2. Who explicitly accepted one of my links, or whose link did I accept?
3. How many completed private Draw Challenges and distinct UTC play days do we share?
4. Can a recipient accept without first creating a recovery profile?

The feature is not a referral programme, public follower graph, contact importer, messaging system, recommendation engine, paid acquisition channel or source of Growth.

## Routes and discovery

- Account embeds the private Friend Invite center; it is not a separate indexed profile.
- `/invite/:token` is a cookie-invariant capability shell with a generic title/description, one visible `h1`, `noindex, nofollow, noarchive, nosnippet`, no canonical, no sitemap entry and no analytics.
- Opening the document or public JSON preview never creates a session, acceptance, connection, Challenge, notification or entitlement.
- Personal invite links lead to an explicit acceptance step and then to existing play surfaces. Existing result-level Draw Challenge links remain the direct no-registration path into a frozen same-flag Challenge; Friend Invites do not auto-create a Challenge on behalf of either person.

## Identity and invite lifecycle

- Only a connected recovery profile can create or rotate a personal link. Anonymous play remains fully available, but an unconnected browser cannot publish a persistent personal identity link.
- A link is a 32-byte cryptographically pseudorandom HMAC-derived capability encoded as base64url. The URL contains no account/session/result/Challenge ID; the database stores only a domain-separated SHA-256 digest.
- A link is active for 30 days. Creating while an active link exists returns that same link; rotating explicitly revokes the old link and creates a new one. Expired or revoked links never become active again.
- Create/rotate writes require an existing session, a strict UUID `requestId`, same-origin JSON and a hard 512-byte body limit. The same semantic request is idempotent; a reused request ID with different action/owner fails closed.
- The public preview returns only `active | expired | revoked` and an optional public display name. A name is returned only when the inviter has already opted into at least one public Ranking; otherwise the UI says `A Vexle player`.

## Explicit acceptance

- `POST /api/v1/friend-invites/:token/accept` is the only acceptance mutation. It requires a same-origin request, strict UUID `requestId`, a hard 256-byte JSON body and an explicit button press.
- A recipient may accept from a new anonymous browser. The explicit POST may create that browser's HttpOnly session; document and preview GETs may not.
- Canonical self-acceptance, including a second linked browser of the same recovery profile, returns a stable conflict and creates no relationship.
- A canonical unordered pair has at most one connection. Reopening or retrying either person's current/older valid invite returns the same connection without duplicating counts.
- Acceptance records the inviter, invitee, originating invite and server time. It does not bind email, OAuth name, IP address, user agent, contacts, device fingerprint, source URL parameters or external campaign attribution.

## Private Account projection

- `GET /api/v1/friend-invites/me` uses the current canonical owner and returns:
  - whether a recovery profile is required;
  - the current active personal link, if any;
  - accepted connection count;
  - completed shared Draw Challenge count;
  - distinct shared UTC Challenge days;
  - one minimal row per connection with role, accepted time, optional already-public display name, completed shared Challenge count, distinct shared days and last shared completion time.
- Rows never contain account/session/invite/connection/Challenge/result IDs, token digests, private token URLs belonging to the other person, drawings, scores, Grades, timelines, recovery hints or emails.
- Shared activity is derived only from completed, non-cancelled Draw Challenge/Rematch rows in which the two canonical owners are the two participants. Open, accepted, expired, cancelled, self-void, deleted or incomplete matches do not count.
- Distinct shared days use the server `completed_at` UTC date. Replays, views, shares, copies, accepts and multiple matches on one UTC date do not manufacture extra days.

## Account lifecycle and privacy

- Anonymous-to-recovery merge canonicalizes invitee connections, collapses duplicate unordered pairs and removes any relationship that becomes self-referential. Completed Challenge rows continue to be the authoritative source for shared counts.
- Recovery code rotation and browser revocation do not rotate the personal invite automatically. Explicit invite rotation is a separate action.
- Account export includes only the viewer's relationship role, accepted timestamp, already-public display name and aggregate shared activity. It excludes tokens, digests and all other-person private identifiers.
- Full account deletion revokes the owner's personal link and removes every connection involving that canonical owner. It does not delete the other person's unrelated results or account.

## Zero-entitlement boundary

- Create, rotate, open, preview, accept, retry, copy, system share, list, refresh and navigate create no valid play, Growth step, roll, guarantee movement, Archive Key, claim, Pack access, Bounty fact, Sticker, Trophy, Ranking consent or Gallery item.
- Completed independent Challenge entries retain their existing capped Practice-family Growth rule for each participant. The friendship/invite layer neither adds another step nor changes the shared daily cap.
- There are no referral counts, invite milestones, paid boosts, ads, subscriptions, currency, coupons, share gates, odds changes or commercial attribution.

## API and response security

- `GET /api/v1/friend-invites/me`: private/no-store, `Vary: Cookie`, no-referrer; never creates a session.
- `POST /api/v1/friend-invites`: private/no-store, `Vary: Cookie`, no-referrer; same-origin, existing connected recovery profile, bounded strict JSON.
- `GET /api/v1/friend-invites/:token`: public `no-store`, no-referrer, cookie-invariant, no `Set-Cookie`, no `Vary: Cookie`.
- `POST /api/v1/friend-invites/:token/accept`: private/no-store, `Vary: Cookie`, no-referrer; same-origin bounded strict JSON. Only this explicit valid mutation may create a recipient session cookie.
- Token syntax failures, unknown/revoked/expired links and outsider probes use stable, non-enumerating responses. Server errors never include raw token/digest or database messages.

## Accessibility and responsive behavior

- Loading and mutation state is announced; failures use `role="alert"` and keep a retry path.
- Link controls use semantic buttons and a labelled read-only input. Copy failure leaves the complete capability URL selectable for manual copy.
- Stats have adjacent labels; connection rows remain readable without color. Status Badges never carry the only meaning.
- At 390×844 Cards, Stats, link controls and connection rows stack without root or internal horizontal scrolling. Primary actions are at least 44px.

## Verification gates

- Service/DB tests cover connected-account requirement, create/idempotence/rotation, digest-only storage, public-name opt-in, explicit anonymous accept, canonical self rejection, pair deduplication, shared completed Challenge/day aggregation, merge collapse, export/delete and zero-entitlement invariants.
- Route tests cover public/private cache separation, missing/cross-origin writes, strict JSON, byte ceilings, UUIDs, invalid/expired/revoked tokens, no-cookie GET and explicit-accept cookie creation.
- UI tests cover account-required, no-link, ready-link, loading/error, empty connections, populated aggregates, manual-copy fallback and invite active/error/accepted states.
- Production HTML with and without arbitrary Cookie is byte-identical, has one generic H1, no personalized content, no canonical/analytics/sitemap entry and the required robots/referrer headers.
- Real browser QA covers 1280×900 and 390×844 Account/link creation/copy/manual fallback/rotation plus anonymous invite open/explicit accept/next-step; zero root overflow, controls at least 44px and zero console warning/error.
- Full tests, typecheck, production build and `git diff --check` must pass before the increment can be described as locally complete.

## Out of scope

- Contact upload, address-book matching, friend search, follow/follower counts, direct messages, comments, reactions, email/push notifications, blocking/reporting/moderation, public friend lists or public Profile pages.
- League membership, Party presence, realtime rooms, friend-only Challenge targeting, automatic Challenge creation or an inbox of pending Challenge capabilities.
- Referral rewards, invite attribution for marketing, sharing rewards or any commercialisation.

## Current local evidence

- Focused Friend Invite/API/UI/DB/analytics tests: 12/12 passed.
- The Increment 41 baseline passed 430/430 tests; the final integrated repository regression now passes 491/491.
- `npm run typecheck`, production `npm run build` and `git diff --check` passed; the build keeps 36 static pages and adds only dynamic private Invite/API routes.
- Static/SSR contracts verify explicit 390px single-column Stats/connection/action layout, 44px primary controls, no analytics/sitemap/canonical, private/public cache separation and no Cookie creation on preview GET.
- Two independent browser sessions completed create → preview → explicit anonymous accept → owner summary refresh, then link rotation; the superseded URL returned the generic closed state.
- At 390×844 the preview and accepted states had no document/card horizontal overflow, primary controls measured at least 44px, and console/page errors were zero. The invite document returned HTTP 200 with one generic H1, no canonical or analytics, the required noindex/private-no-store/no-referrer boundaries, and no personalized SSR leakage.
- Supabase `004`–`012`, secret configuration, SQL/RLS/RPC execution, double-connection races and production deployment remain release gates; the completed local browser pass does not replace them.
