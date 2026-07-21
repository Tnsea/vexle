# Private Leagues — Increment 42 authoritative specification

Status: local implementation and desktop/mobile browser acceptance complete; Supabase staging and production deployment pending
Source of truth: `docs/VEXLE-FULL-FEATURE-PARITY-PRD.md` §2.4.15 and US-16
Rules version: `private-league-v1`

## 1. Outcome

Private Leagues let a connected Vexle recovery profile create or join a private group of at most 25 active members, compare valid Daily Draw performance for Today and the current UTC seven-day window, and inspect a deliberately small public projection for active members.

The feature is social play, not a reward or commercial surface. Creating, joining, approving, sharing, viewing, leaving, rotating a code, removing a member, or closing a League never grants access, advances Growth, changes probability, advances pity, awards Archive Keys, or creates a Challenge.

## 2. Entry points

- Connected profiles see **Private Leagues** inside `/account`.
- `POST /api/v1/leagues` creates a League and returns the current invite code and invite URL.
- The code and URL resolve to the same high-entropy capability at `/league/:token`.
- Anyone may open the generic invite page without registration. Public GET is cookie-invariant and creates no session, membership, or analytics event containing the token.
- Joining is a separate explicit POST. It requires an existing connected recovery profile and an existing moderated public Ranking name.
- A visitor missing either prerequisite is directed to `/account` or `/rankings/daily`; the failed request creates no session and no pending member.

## 3. Identity and privacy

- The canonical account owner session is the League identity. Linked devices resolve to it.
- League display names are snapshots of the user-controlled public Ranking name at create/join time. OAuth name, email, recovery-code material, account ID, device ID, and session ID never enter a League response.
- Creating or joining is explicit consent to show that public-name snapshot to other League members. Turning off the global Daily/Recall ranking later does not silently rename a saved League row.
- Only an active member of an active League can read another active member's public profile projection.
- Pending, rejected, removed, left, deleted, or closed members expose no public profile projection.
- Former members may remain in a bounded historical ranking snapshot, identified only by their saved public-name snapshot and former status.
- Invite pages, Account League UI, API responses, logs, analytics, and referrers must not expose the raw token outside the invite URL and explicit copy/share actions.

## 4. League lifecycle

### 4.1 Create

- Name: normalized Unicode text, 3–40 characters, no control characters, URLs, email addresses, impersonation/reserved names, or blocked terms.
- Join policy: `open` or `approval`.
- The creator becomes `owner / active` and counts toward the 25-member ceiling.
- Creation produces one active high-entropy invite capability. The database stores only `sha256:<64 hex>`.
- Create is idempotent per canonical owner and UUID `requestId`. Reusing the request for another action is a conflict.

### 4.2 Join

- A valid current capability is required for every new or renewed request.
- `open`: the eligible user becomes active immediately if the League has capacity.
- `approval`: the eligible user becomes pending; the Owner must approve or reject.
- Repeating the same request is idempotent. Repeating join while already active/pending returns current state.
- Owner/self join is idempotent and cannot create a second member row.
- Active membership is capped at 25 including Owner. Pending requests do not count as members, but are capped at 25 to bound abuse.
- A removed/rejected/left user may explicitly request again only with the current capability.
- A closed League or rotated/unknown capability cannot be joined.

### 4.3 Owner controls

The Owner can:

- change join policy;
- approve or reject a pending request;
- remove an active non-owner member;
- rotate the invite code, revoking the prior capability immediately;
- close the League.

Every mutation requires a UUID `requestId`, is same-origin, is idempotent, and writes an immutable owner/member audit event. An Owner cannot remove, reject, or demote themselves and cannot transfer ownership in v1.

### 4.4 Leave and close

- An active member can leave explicitly. The Owner must close instead of leaving.
- Leave/removal captures immutable valid Daily rows for the current UTC day and preceding six UTC days before the member loses profile access.
- Closing captures the same bounded snapshot for all active members, revokes the invite capability, disables join and profile access, and leaves a final ranking projection available to former members who can still list the closed League.
- Account deletion closes Leagues owned by that account and snapshots/removes ordinary memberships before personal play data disappears.
- Account merge canonicalizes League memberships. Owner wins over member; active wins over pending; duplicate memberships collapse without exceeding 25.

## 5. Ranking contract

### 5.1 Valid input

- Only saved `mode="daily"` results are eligible.
- A row is valid only when its algorithm version, flag-model version, canonical-asset hash, date key, score bounds, and server provenance pass the same integrity gates as Daily Ranking.
- Challenge, Practice, Pack, Archive, Bounty, Recall, Build, Party, cancelled rows, and client-provided aggregates are excluded.
- The server derives UTC windows and ranking values; clients choose only `today` or `7-days`.

### 5.2 Today

- Active members with a valid result sort by score descending, completion time ascending, then stable member key.
- Active members without a valid result follow completed members and show `Not drawn yet`.
- Recent former members use the immutable snapshot for today's UTC date and never regain profile access.

### 5.3 Last 7 Days

- Window is today plus the preceding six UTC dates.
- Sort by total valid score descending, completed days descending, average descending, latest completion ascending, then stable member key.
- The row exposes total score, rounded average, completed days, and today's completion state.
- Former snapshots age out naturally when their captured UTC dates leave the current seven-day window.

### 5.4 No side effects

Ranking GETs are stable reads. They do not refresh names, materialize results, change membership, or award anything.

## 6. Public member projection

An authorized active viewer receives only:

- saved public-name snapshot and equipped Sticker, if any;
- World Map: geography version, threshold, total entities, playable entities, unlocked count, and progress percentage;
- Sticker Collection: earned Sticker country, pack, earned time, and equipped state;
- Trophies: earned Pack key and Pack title;
- public Draw stats: today's Daily score, all-time Daily best, Daily streak, Daily count, and Practice count.

The projection excludes drawings, per-country scores, Gallery visibility, result IDs, exact play timeline, recovery/account/device identifiers, friend graph, email, OAuth identity, IP, and entitlement state.

## 7. API contract

Private endpoints are `private, no-store`, vary by Cookie, and reject cross-origin mutations:

- `GET /api/v1/leagues` — viewer League list and prerequisites.
- `POST /api/v1/leagues` — `{ name, joinPolicy, requestId }`.
- `GET /api/v1/leagues/:leagueId?period=today|7-days` — League detail, members, pending requests for Owner, and ranking.
- `PATCH /api/v1/leagues/:leagueId` — `{ action: "set-policy"|"close", joinPolicy?, requestId }`.
- `POST /api/v1/leagues/:leagueId/code/rotate` — `{ requestId }`.
- `PATCH /api/v1/leagues/:leagueId/members/:memberId` — `{ action: "approve"|"reject"|"remove", requestId }`.
- `POST /api/v1/leagues/:leagueId/leave` — `{ requestId }`.
- `GET /api/v1/leagues/:leagueId/members/:memberId/public` — active-member public projection.

Capability endpoints add `no-store`, `noindex`, and `no-referrer`:

- `GET /api/v1/leagues/invites/:token` — generic preview; no cookie/session mutation.
- `POST /api/v1/leagues/invites/:token/join` — explicit join with `{ requestId }`; does not create an anonymous session.

Responses use opaque League/member UUIDs only inside authenticated private endpoints. No response includes token digest, owner session ID, member session ID, audit actor ID, or raw result row.

## 8. UI contract

### 8.1 Account League Center

- Prerequisite Alert when recovery profile or public name is missing.
- Create Card with League name Input and join-policy Select.
- League List with member count, viewer role/status, policy, and closed state.
- Selected League Card with Stats for members, pending requests, and today's completions.
- Tabs for Today and Last 7 Days.
- Desktop Table and mobile List show rank, public name, score aggregate, completion, and former-state Badge.
- Clicking an active member opens a keyboard-trapped native `dialog` Modal with the public projection.
- Owner management uses explicit confirmation Modal for remove and close; approvals/rejections remain direct but labelled.
- Invite code and invite URL support copy and the platform share sheet. Sharing is optional and never a reward condition.

### 8.2 Invite landing

- Generic noindex page shows League name, Owner public name, policy, active member count, 25-member cap, and current availability.
- It never shows member list, scores, pending count, or private profile data.
- `Join League` is the only state-changing primary action and appears only for an active preview.
- Success distinguishes `joined` from `approval requested` and links to Account.

### 8.3 Responsive/accessibility

- No horizontal page overflow at 320 CSS px.
- Tables are hidden in favor of semantic Lists on narrow screens; controls wrap without reordering destructive actions ahead of safe actions.
- Tabs expose `role="tablist"`, `role="tab"`, `aria-selected`, and labelled panels.
- Dialogs have unique labels, Escape/backdrop close, visible focus, and disabled busy controls.
- Loading, empty, error, incomplete, pending, former, full, and closed states have text labels; color is never the only cue.

## 9. Security and operations

- Token is a 43-character base64url HMAC capability with at least 256 bits of server-derived entropy; database keeps only its SHA-256 digest.
- Production requires `VEXLE_LEAGUE_SECRET` with at least 32 characters. Development fallback is permitted only outside production or with memory DB.
- Rotate revokes the previous digest atomically.
- Unknown, malformed, rotated, and closed capabilities return the same generic unavailable language.
- Member capacity and owner authorization are enforced in the database transaction, not only the service/UI.
- Mutation receipts bind actor + request ID to one action and reject cross-action reuse.
- Audit records contain action and entity identifiers but never raw capabilities, OAuth/email data, drawing payloads, or recovery secrets.
- Tables use RLS and are denied to browser roles; service-role access is limited to explicit RPCs.
- `/league/:token` is absent from sitemap and analytics route tracking. Response headers set `X-Robots-Tag: noindex, nofollow, noarchive`, `Cache-Control: private, no-store`, and `Referrer-Policy: no-referrer`.

## 10. Acceptance gates

1. Create open and approval Leagues; owner counts toward exactly 25.
2. Anonymous preview is cookie-invariant; join requires connected account/public name and explicit POST.
3. Open join, pending join, approve, reject, remove, leave, policy change, rotate, and close are authorized, idempotent, audited, and capacity-safe.
4. Old capabilities fail immediately after rotation/close.
5. Today/7 Days ranking uses only valid Daily rows and visibly includes incomplete active members.
6. Leave/removal/close preserves bounded ranking history and removes profile access.
7. Public projection returns only the fields in §6.
8. Account merge/export/delete preserve the lifecycle rules in §4.4 without token or identity leakage.
9. League activity never changes Growth, Archive Keys, access grants, probability, or pity.
10. 320 px and desktop UI contracts pass; invite routes remain noindex/no-referrer/no-store and excluded from analytics/sitemap.
11. Focused service/API/UI/database tests, full suite, TypeScript, production build, and diff checks pass locally.
12. Local real-browser QA passes independently of Memory-DB tests; real Supabase staging and production deployment remain separate release gates and must not be claimed from local evidence.

## 11. Current local evidence

- Independent desktop Owner and member sessions completed an approval League: both established eligible profiles and valid Daily results, the member requested access, the Owner approved, and Today/Last 7 Days rankings showed both players.
- A separate 1280×900 Owner plus 390×844 member run completed an open League invite/join flow. The invite document and Account League Center had no horizontal overflow; the desktop Table hid in favor of the mobile List; Today/Last 7 Days tabs selected the correct labelled panel and both member names remained visible.
- Browser inspection found 40px invite actions and then a 40px policy Select. Both were raised to at least 44px; the final mobile pass measured every interactive control at 44px or more, with zero console/page errors.
- The capability page returned HTTP 200 with one generic H1, no canonical or analytics, `noindex`, `private, no-store`, and `no-referrer`. These results complete the local browser gate only; migration compilation, RLS/RPC ACL, double-connection capacity races, staging smoke, and deployment remain pending.
- The final integrated repository regression passes 491/491 tests; focused UI assertions now lock the 44px invite actions, tabs, ranking-name buttons, and policy Selects.
