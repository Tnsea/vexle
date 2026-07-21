# Increment 50 — Explicit Public Profile Core

- Status: implementation contract
- Rules version: `public-profile-v1`
- Product surfaces: Account, `/profile/[profileKey]`, Daily/Recall rankings, Friend and League profile links
- Date: 2026-07-19

## 1. Executive summary

Vexle already has canonical recovery profiles, a shared public Display Name, a default-public/opt-out Draw ranking, an independent opt-in Recall ranking, verified Sticker/Trophy ownership, World Map progress, and private Stats. Those facts are not a public Profile and must not become one through an implicit expansion of either ranking visibility setting. Increment 50 adds a separate, reversible publication with a stable random public URL and a strict aggregate-only projection.

The Profile is public to anyone with its URL but is not searchable, indexed, followed, commented on, or rewarded. The owner can unpublish immediately or rotate the public key. A connected viewer can report a published Profile through the existing Social Safety pipeline; no public viewer can block or access private account state.

## 2. Problem statement

Ranking and League rows can show a Display Name and an equipped Sticker, but they cannot open a site-level Profile. Collectors cannot share a stable summary of their verified progress, and Friend/League limited-profile surfaces remain isolated. Reusing leaderboard visibility would expose more data than the user agreed to publish, while reusing private Gallery or result-share capabilities would either leak drawings or expire unpredictably.

## 3. Goals and success criteria

1. Only a connected recovery profile with a valid shared Display Name can publish.
2. Publication consent is independent from Draw ranking, Recall ranking, Friend, League, Party, Gallery visibility, and result sharing.
3. The owner receives one stable 22-character base64url `profileKey`; unpublish makes it return 404 and rotate invalidates the old key immediately.
4. The public projection contains only a Display Name, verified equipped Sticker, aggregate Draw/Recall/collection/map facts, and current-version Trophy summaries.
5. No drawing, per-flag score, exact play date/time, streak calendar, internal identifier, recovery/account data, entitlement, probability, guarantee counter, invite, League, Friend, Party, report state, or private Gallery fact is returned.
6. Public HTML/API reads create no session, set no Cookie, do not vary on Cookie, do not load analytics, and remain `noindex, nofollow` with no canonical URL or sitemap entry.
7. Publish, unpublish, rotate, copy, share, open, and report actions create no Growth, Pack, Archive, Sticker, Trophy, ranking, or other entitlement side effect.
8. Desktop and 390 × 844 mobile layouts have no root overflow; every interactive control is at least 44 CSS pixels.

## 4. Non-goals

- No public Gallery, selected artwork showcase, drawing image endpoint, Replay, result list, exact Daily history, or per-flag World Map detail.
- No profile search, directory, recommendations, feed, follow, friend request, direct message, comment, reaction, notification, presence, or Party join action.
- No SEO indexing, structured Person schema, vanity slug, custom avatar upload, biography, external/social link, location, age, email, identity-provider name, or verification badge.
- No Google/Apple OAuth and no automatic profile publication when a recovery account or ranking name is created.
- No block-based tailoring of the public document. A public URL is cookie-invariant; the owner must unpublish or rotate to close it for everyone.
- No commerce, ads, subscriptions, paid cosmetics, referrals, invite/share rewards, purchase-gated fields, or probability changes.

## 5. User stories and acceptance criteria

### 5.1 Publish from Account

As a connected player, I can explicitly publish a public progress Profile.

Acceptance criteria:

- Account renders a `Public Profile` card for every state, but publish is disabled until the recovery profile is connected and a valid 3–20 character Display Name is supplied.
- The card explains exactly which aggregate facts become public and that drawings, dates, account data, Friends, Leagues, Party, rewards, and private Gallery remain private.
- `Publish profile` requires an unchecked-by-default daisyUI Toggle controlled by the owner and a separate explicit Button; merely changing the Display Name, opening the card, or enabling a ranking performs no publication.
- A successful first publication returns the current safe owner state and public URL. The UI does not derive publication from optimistic state before the response.
- Display Name validation and normalization reuse the shared ranking-name policy. A visible Profile name is globally case-insensitive unique even when both ranking consents are off.

### 5.2 Manage a published Profile

- Account shows the current URL, `Copy link`, `Open public profile`, `Rotate link`, and `Unpublish`.
- Copy failure reveals a focused, selected, read-only manual-copy field.
- Rotate requires confirmation, returns a new key, and makes the old HTML/API/viewer-safety routes return 404 in the same committed mutation.
- Unpublish requires confirmation and makes the current URL return 404 while retaining the key for a later republish. Republish restores the same key unless it was rotated.
- Changing the shared Display Name updates the public projection without changing the key; it does not toggle either ranking consent.

### 5.3 View a public Profile

The public Profile displays:

- shared Display Name;
- one currently equipped, still-earned Sticker or no Sticker;
- Draw: verified Daily count, verified best score `/100`, current Daily streak;
- Recall: verified completed Daily/Practice/Pack run count, verified best total `/450`, current Daily Recall streak;
- Collection: earned Sticker count and current-version Trophy count;
- Map: lit playable flag count out of the current playable count, plus the editorial entity count;
- current-version Trophies with public Pack title, slug, and flag count.

The page uses daisyUI Card and Stats primitives, labels all numbers with their scale, and includes an explicit statement that the view is aggregate and user-published. It never renders a private loading payload into server HTML.

### 5.4 Profile links from known public surfaces

- A published entry may expose `profileUrl` in Draw/Recall ranking rows and unblocked Friend/League member projections.
- No URL is returned for an unpublished/deleted Profile, a blocked Friend/League projection, or the viewer's own subject capability.
- Existing ranking completion locks still apply: the Profile link does not unlock ranking entries before the visitor completes the required Daily.
- A Profile URL is informational only; opening it does not accept an invite, join a League/Party, create a Challenge, or change a relationship.

### 5.5 Report a Profile

- A connected recovery-profile viewer who is not the owner can request a private viewer projection for a currently published `profileKey` and receive a viewer-scoped `safetySubjectKey` with `source="profile"`.
- The public document/API remain cookie-invariant; report eligibility hydrates from a separate private no-store endpoint.
- The existing five reasons, optional 500-Unicode-character note, UUID idempotency, 24-hour semantic dedupe, and 20/day report quota apply.
- Public Profile reporting does not offer Block because anonymous public access cannot honor a viewer-specific block without making the public response cookie-dependent.
- Unconnected viewers see no report form and are directed to the existing Privacy policy for safety information; requesting eligibility creates no session.

## 6. Authoritative data flow

```mermaid
flowchart LR
  OWNER["Connected canonical owner"] --> MUTATION["Publish / unpublish / rotate"]
  MUTATION --> ROW["public_profiles publication row"]
  FACTS["Verified Draw / Recall / Map / collection facts"] --> PROJECTOR["Aggregate-only public projector"]
  ROW --> PROJECTOR
  PROJECTOR --> API["Cookie-invariant public API"]
  API --> PAGE["noindex public Profile"]
  PAGE --> VIEWER["Separate private viewer safety hydration"]
  VIEWER --> REPORT["Existing Social Safety report pipeline"]
```

`public_profiles` is a publication record, not a second progress ledger. All displayed facts are recomputed from existing canonical rows at read time and revalidated against current model/content publication gates.

## 7. API contract

### Owner

- `GET /api/v1/profiles/me` — private, no-store owner state; does not create a session on read.
- `POST /api/v1/profiles/me` — strict same-origin JSON, maximum 1,024 bytes, connected-account required.

```ts
type PublicProfileOwnerMutation =
  | { action: "publish"; requestId: string; displayName: string; consent: true }
  | { action: "update_name"; requestId: string; displayName: string }
  | { action: "unpublish"; requestId: string }
  | { action: "rotate"; requestId: string };
```

`requestId` is a strict UUID and payload-bound. Repeating the same request returns the first result; changing the action/name under the same ID fails with 409. `consent: true` is accepted only for `publish`; omission or false fails closed.

### Public

- `GET /api/v1/profiles/[profileKey]` — public aggregate projection or generic 404.
- `GET /profile/[profileKey]` — generic cookie-invariant shell; client fetches the public API.
- `GET /api/v1/profiles/[profileKey]/viewer` — private viewer report eligibility; no session creation for an unconnected visitor.

The public response uses `Cache-Control: public, no-store`, `Referrer-Policy: no-referrer`, no `Set-Cookie`, no `Vary: Cookie`, and no internal error distinction between unknown, unpublished, rotated, deleted, or malformed keys. Owner/viewer responses use `private, no-store`, `Vary: Cookie`, and `no-referrer`.

## 8. Persistence, account lifecycle, and concurrency

`public_profiles` stores canonical owner, unique 22-character public key, enabled state, revision, created/published/updated timestamps, and no copied Stats or collection facts. A separate receipt table stores owner, UUID request, payload digest, action, resulting revision/key, and time for bounded idempotency.

- Publish/unpublish/rotate lock the canonical owner row. Concurrent first publish returns one key; concurrent rotations commit one ordered revision and every response resolves to its own committed receipt result.
- Account merge is destination-wins when both sides have a publication. If only the source is published, its publication moves to the canonical destination. Any discarded source key closes immediately and is never redirected.
- Export contains the owner's enabled state, public key/URL, revision, and public timestamps; it contains no viewer/report state.
- Full profile deletion removes publication/receipts and closes the URL. Anonymous-data deletion for a linked browser does not delete the canonical account publication.
- Display Name removal or invalidation automatically unpublishes; it never silently chooses a replacement.

## 9. Privacy, SEO, and safety

- Profile HTML uses `robots="noindex, nofollow, nocache"`, no canonical/OG URL that identifies the Profile, no JSON-LD, no sitemap entry, and no analytics component.
- The generic server shell contains no Display Name, Profile key-derived private fact, Stats, Sticker, Trophy, Map, owner/session ID, or report eligibility. Public facts render only after the cookie-invariant API response.
- Public and private error bodies contain no owner existence signal beyond the published URL's generic 404 contract.
- The profile key is public, not an authentication or entitlement capability. It cannot authorize any mutation.
- Social Safety subject keys remain viewer-scoped HMAC values and never enter public HTML, public API, URL, metadata, analytics, logs, export, or error messages.

## 10. Zero-entitlement boundary

Publishing, unpublishing, rotating, renaming, opening, copying, system sharing, following a Profile link, fetching public facts, requesting viewer eligibility, and submitting a report must not call or modify Growth events/progress/claims, Pack access/grants/progress, Bounties, Archive Keys, Sticker/Trophy awards/equip, Stats goals, ranking consent, Friends, Leagues, Challenge, Party, Gallery visibility, or result-share publication.

## 11. Failure and edge cases

- Unconnected owner: 403 `PROFILE_ACCOUNT_REQUIRED`; no publication row or receipt.
- Missing/invalid/duplicate Display Name: 400/409 with no ranking or publication mutation.
- Publish without explicit `consent: true`: 400 and no receipt.
- Unknown/malformed/unpublished/rotated/deleted key: identical 404 public response.
- Current equipped Sticker no longer verifies: omit it without failing the Profile.
- Legacy Trophy content version: omit it; current-version count remains authoritative.
- No valid games: render zeros, never fabricate a grade, streak, or completion date.
- Corrupt/legacy unverifiable result or run: exclude it from public aggregates and count no side effect.
- Viewer is owner, unconnected, or publication closes during hydration: no report subject key.
- Report races with unpublish: the report may persist if the subject was valid at transaction start; public Profile remains closed and no automatic sanction occurs.

## 12. Verification gates

1. Pure projection tests: name/key validation, aggregate scales, current-version collectibles, public field allowlist, key rotation, and privacy token exclusions.
2. Memory/service tests: connected-account gate, independent consent, idempotency, concurrency, merge/export/delete, unpublish/republish, rotate/old-key 404, strict recomputation, and zero entitlement writes.
3. Supabase migration contract: constraints, RLS, service-role-only RPCs, receipts, canonical owner locks, name uniqueness, merge/export/delete hooks, and rollback compatibility.
4. Route tests: strict body/origin/UUID/size/content-type, no session on GET, private owner/viewer headers, cookie-invariant public HTML/API, generic 404, and no Set-Cookie.
5. Component tests: Account disconnected/draft/published states, explicit toggle + button, copy/manual fallback, rotate/unpublish confirmation, responsive Card/Stats markup, no private/commercial fields, report-only Social Safety.
6. Full automated suite, TypeScript, production build, and `git diff --check`.
7. Real browser at 1280 × 900 and 390 × 844: publish, copy/open, second-session public read/report, rotate/old URL closed, unpublish/new URL closed, republish, focus/confirmations, ≥44px controls, zero overflow, and zero console warning/error.
8. SEO regression: homepage unchanged; Profile HTML/API remain noindex/no-canonical/no-analytics/cookie-invariant and absent from sitemap.

## 13. Open questions

None for Increment 50. Public artwork showcase, profile discovery/search, vanity URLs, richer moderation/appeal, and OAuth are deliberately separate contracts.
