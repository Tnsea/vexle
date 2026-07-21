# Daily Bounties Specification — Increment 39

**Status:** Local implementation and verification complete; staging and production pending
**Rules/content version:** `daily-bounty-v1`
**Scope:** Local Increment 39 only; production deployment is excluded

This document is the authoritative product, UX, storage, API, privacy, and
verification contract for Increment 39. If an older roadmap paragraph or data
model conflicts with this specification, this specification wins for Daily
Bounties. Event behavior remains governed by `live-event-pack.spec.md`.

## 1. Executive Summary

### Problem Statement

Vexle has a server-authoritative Growth system and temporary Event access, but
it does not yet offer a repeatable daily objective loop. Adding Bounties without
a separate contract would risk counting one drawing multiple times, rerolling
Growth rewards, leaking Bounty results into competitive surfaces, or turning a
global Event overlay into a personal entitlement.

### Proposed Solution

Add a dedicated Draw-only Daily Bounty mode. Every UTC day has one persisted,
immutable board containing the same three targets for every player. A player
must first complete the current UTC Daily Draw, may then make unlimited Bounty
attempts before reset, and explicitly claims a target only with a qualifying
server-scored result of at least 65. Each target claim and its Growth mutation
are atomic. After all three targets are claimed, a separate explicit reward
action grants one eligible Growth Pack temporarily until the next UTC reset.

The Bounty account domain is independent of Live Events. Event access remains a
global time-derived overlay; Bounty progress, claims, rewards, and grants are
canonical private owner facts.

### Success Criteria

1. Every application instance resolves the same three frozen targets for the
   exact interval `[00:00:00.000Z, next 00:00:00.000Z)` and rejects mutations at
   or after the end boundary.
2. A server result can advance at most one Bounty target globally, a target can
   be claimed once per canonical owner and board, and any retry or concurrent
   request produces one stored outcome.
3. A successful target claim atomically stores the claim, one eligible-play /
   Archive increment, the correct Growth steps, and exactly one Growth roll.
   The third target grants three steps total: one target step plus the two-step
   completion bonus.
4. A completed board creates at most one reward record and at most one active
   Bounty temporary Pack grant. Reads, attempts, failed scores, Replay, sharing,
   invitations, purchases, and Event transitions create none.
5. Bounty results remain absent from Stats, Ranking, Map, Gallery, sharing,
   Replay, Challenge, Daily streak, percentile, Pack progress, Stickers, and
   Trophies, while appearing in the owner's private account export.
6. `/bounties/` has one visible `h1`, a stable canonical URL, no personalized
   server HTML, action targets of at least 44 CSS pixels, and no root overflow at
   390×844. Existing homepage and header SSR content and homepage SEO contracts
   remain unchanged.
7. Memory and Supabase implementations pass the same functional, atomicity,
   UTC-boundary, merge/export/delete, HTTP, browser, SEO, and full-regression
   tests before Increment 39 can be described as locally complete.

## 2. User Experience & Functionality

### User Personas

- **Returning Daily player:** wants a clear next activity after completing the
  Daily Draw and a finite 1/3 → 3/3 objective loop.
- **Growth-focused anonymous player:** wants progress and temporary content
  access to be earned only through real play and to survive refreshes.
- **Cross-device recovery user:** expects merged data not to duplicate target
  claims, Growth rolls, Archive increments, or temporary rewards.
- **Fair-play and support reviewer:** needs every claim and grant to be
  attributable to a frozen board, qualifying result, canonical owner, rules
  version, and idempotent mutation.

### User Stories and Acceptance Criteria

#### US-1 — Discover today's board after Daily Draw

As a Daily player, I want the completed Daily result to show a Bounty next step
so that I can continue without the game starting automatically.

Acceptance criteria:

- Before the current UTC Daily Draw is complete, `/bounties/` shows a locked
  explanation, the reset time, `0/3`, and a link back to the Daily Draw.
- The prerequisite is specifically a completed **current UTC Daily Draw** for
  the same canonical owner. Recall, Build, Practice, Pack, Archive, Challenge,
  prior-day Daily, local storage, and client assertions do not satisfy it.
- Once the Daily Draw result is persisted, its `ResultPanel` shows a gold-ticket
  Daily Bounties link with private client-loaded progress.
- Opening the page, loading progress, following the link, or returning from a
  result never creates an attempt, result, claim, Growth event, reward, or grant.
- No Bounty entry is added to the homepage or global header during this
  increment, and their server-rendered content remains byte-for-byte unchanged
  except for unrelated user work outside this scope.

#### US-2 — Draw any of three globally identical targets

As an eligible player, I want to choose one of today's three targets and draw it
with familiar tools so that the task feels like Vexle rather than a separate
mini-game.

Acceptance criteria:

- The board contains exactly three distinct targets in a stable order. Every
  player and application instance sees the same target flags, threshold, and
  frozen provenance for that UTC date.
- Each target uses the full existing `FlagGame` surface, drawing tools,
  reference rendering, `spatial-colour-v4` scoring path, score breakdown, and
  shared server-returned Grade configuration.
- Bounty is a dedicated result mode, `mode="bounty"`; it is not Practice, Pack,
  Daily, Archive, or Challenge.
- The target country is visible before drawing. The correct reference and score
  are revealed only through the normal submitted-result state.
- The player may submit unlimited attempts for any unclaimed target before the
  board's exact UTC end. There is no grace period after reset.
- Submission performs a server UTC and frozen-provenance preflight before the
  result insert. At exactly `endsAt`, submission fails and writes no result.
- Every submitted Bounty result is server-scored. Client-provided score, Grade,
  eligibility, target completion, board phase, or clock values are ignored or
  rejected.
- A score below 65 is a saved private Bounty attempt but cannot be claimed. A
  score of exactly 65 is claimable.
- A qualifying result does not advance progress automatically. The result state
  offers an explicit `Claim ticket` action and may also offer `Try again` before
  reset.

#### US-3 — Explicitly claim one target

As a player with a qualifying result, I want an explicit and retry-safe claim so
that I understand when the ticket and Growth progress are awarded.

Acceptance criteria:

- `Claim ticket` submits the target key, qualifying result ID, and stable UUID
  request ID through the target branch of the documented claim endpoint.
- The result must belong to the canonical owner, current board, selected target,
  `daily-bounty-v1`, frozen flag/model/scoring provenance, and the still-active
  UTC interval, and must have server score `>=65`.
- One result can back exactly one Bounty target claim globally. A result already
  used for any Bounty target cannot be used again, including after account
  merge.
- One canonical owner can claim each board target once. Claims for the other
  targets require their own independent results.
- Target 1 and target 2 each award one Growth step. The claim that completes the
  third remaining target awards three Growth steps in one decision: one target
  step plus the two-step board completion bonus.
- Bounty steps do not consume the shared six-step Practice-family UTC cap.
- The Bounty result itself receives zero base Practice-family Growth. Failed,
  unclaimed, or merely viewed results receive zero Growth.
- Each successful target claim increments eligible-play / Archive progress once
  and invokes the existing Growth decision pipeline exactly once, regardless of
  whether it awards one or three steps. It can cross the starter milestone,
  Archive threshold, probability threshold, or 12-step guarantee according to
  the existing versioned Growth rules, but it cannot produce a second roll.
- Claim, Growth steps, eligible-play / Archive increment, milestone effects,
  exactly one Growth roll, and any pending Growth reward decision are committed
  atomically. A failure leaves all of them absent.
- The result screen and board update to a text-labelled gold ticket state of
  `1/3`, `2/3`, or `3/3`. Color and iconography are never the only status cue.

#### US-4 — Select the temporary Pack reward

As a player who claimed all three targets, I want to choose a Growth Pack for
temporary access so that the daily completion has a clear, non-commercial
benefit.

Acceptance criteria:

- After the third target transaction commits, the board enters
  `reward_pending` if at least one eligible Growth Pack is not permanently owned.
- The player explicitly submits the reward branch of the same claim endpoint.
  It is a separate mutation from the third target claim.
- Eligible choices are published `accessType="growth"` Packs whose frozen
  content version remains available and for which the canonical owner has no
  active permanent grant. Open Packs are not choices. A live Event overlay does
  not make a Pack permanently owned and does not change Bounty eligibility.
- The server revalidates eligibility under the same owner/reward transaction;
  a stale client list cannot grant an invalid Pack.
- A Pack reward transaction atomically creates one terminal Bounty reward record
  and one `source="bounty"` temporary access grant with `startsAt` equal to the
  server commit time and `endsAt` equal to the board's next UTC reset.
- Reward persistence is idempotent by canonical owner and board. The board can
  never produce a second temporary Pack grant, even with retries, two tabs,
  concurrent requests, account merge, or a changed client selection.
- If all Growth Packs are permanently owned, the explicit reward action uses the
  `all_owned` selection. The server verifies that no eligible Pack exists,
  records the board reward as `all_owned`, and creates no redundant access grant.
- If the last eligible Pack becomes permanently owned before selection, a stale
  `pack` selection fails closed; the refreshed state permits the server-verified
  `all_owned` completion.
- The success state shows the selected Pack and precise UTC expiry, or an
  all-owned completion message. It does not imply permanent ownership.

#### US-5 — Reset, recover, merge, export, and delete safely

As an anonymous player, I want Bounty state to obey the same private account
lifecycle as my other progress without duplicating rewards.

Acceptance criteria:

- The board interval is exactly `[dateKeyT00:00:00.000Z,
  nextDateKeyT00:00:00.000Z)`. Device time, timezone, URL date, cached page, and
  client countdown never determine eligibility.
- At exact reset, all old-board attempts and mutations stop; no run grace exists.
  `GET /today` resolves the new board. Old claims remain private account history,
  while the old Bounty temporary grant is inactive.
- Permanent Growth Pack grants are never removed or shortened by Bounty reset.
- Every private read and mutation resolves the canonical anonymous session owner
  before checking prerequisite, results, claims, rewards, or grants.
- Account merge deduplicates by board/target and result, keeps only one semantic
  Growth source per target, and keeps at most one board reward. It never sums
  duplicate target steps or eligible-play / Archive increments.
- For duplicate pre-merge target claims, the earliest valid `claimedAt`, then
  stable claim ID, is canonical. For duplicate board rewards, the earliest valid
  completion, then stable reward ID, is canonical; extra Bounty grants are not
  retained as independent entitlements.
- Private account export includes Bounty result metadata and drawing data under
  the existing result export policy, frozen board/target provenance, claim
  status and awarded steps, reward status/Pack/expiry, and active or historical
  Bounty grant facts. It excludes raw session IDs, mutation request IDs, random
  material, internal row locks, and service-only audit metadata.
- Session/account deletion removes owned Bounty results, claims, Growth events,
  rewards, Bounty access grants, and idempotency receipts. Public immutable board
  definitions remain because they contain no participant data.
- A merged-away or deleted owner cannot read or mutate its former Bounty state.

### End-to-End User Flow

1. The user completes today's UTC Daily Draw.
2. `ResultPanel` client state shows `Daily Bounties · 0/3` and links to
   `/bounties/` without starting a game.
3. `/bounties/` loads the private board projection. The user selects one of the
   three target cards and explicitly starts its Draw surface.
4. The user submits. The normal server scoring result appears.
5. Below 65, the user can retry. At 65 or above, the user can retry or explicitly
   `Claim ticket`.
6. The claim transaction updates the ticket, Growth, one roll, and one
   eligible-play / Archive increment together. The UI announces the saved
   `1/3`, `2/3`, or `3/3` state and returns focus to the relevant target card.
7. Steps 3–6 repeat with an independent result for each remaining target.
8. At `3/3`, the page shows either eligible non-permanently-owned Growth Packs or
   a verified all-owned state. The user explicitly completes the reward action.
9. The page shows the temporary Pack, access action, and exact expiry, or the
   all-owned completion. At next UTC reset, the new `0/3` board replaces it.

### UI States and Interaction Contract

The page state is a discriminated union; combinations outside this list fail
closed rather than being inferred from several booleans:

| State | Meaning | Primary UI |
|---|---|---|
| `loading` | Private board state is unresolved | Skeletons with `aria-busy="true"`; no play/claim action |
| `error` | Personalized state could not be verified | Alert and explicit Retry; no play/claim action |
| `daily_required` | Current UTC Daily Draw is incomplete | Locked explanation and `Play today's Daily` |
| `active` | Daily prerequisite met and targets remain | Three target cards with saved ticket states |
| `drawing` | User explicitly opened one target | Existing full `FlagGame` with Bounty context |
| `result_below_threshold` | Saved score is 0–64 | Score explanation and `Try again` |
| `result_claimable` | Saved score is 65–100 and target unclaimed | `Claim ticket` plus optional `Try again` |
| `claiming_target` | Target mutation is in flight | Disabled action, stable request ID, status announcement |
| `reward_pending` | All three targets claimed; eligible Packs exist | Pack selector and explicit reward action |
| `reward_all_owned` | All three claimed; server sees no eligible Pack | Explicit verified `Complete all-owned reward` action |
| `completed_pack` | One temporary Pack grant stored | Pack title, access link, and UTC expiry |
| `completed_all_owned` | Completion stored without redundant grant | All-owned acknowledgement |
| `expired` | Previously loaded board crossed reset | No mutation; refresh to current board |

Additional interaction requirements:

- Each target card always displays target name, position, threshold, best saved
  Bounty score if any, textual ticket status, and reset context.
- Network retry reuses the original request ID until a terminal response is
  received. A client must not silently generate a new ID for the same click.
- Mutation success is announced through a polite live region. Validation and
  network failures use `role="alert"`. Focus returns to the claimed target or
  reward summary, never to the document start.
- Ticket, target, and reward actions are keyboard reachable, focus-visible, and
  at least 44×44 CSS pixels. Loading and in-flight controls expose busy/disabled
  state without removing surrounding status text.
- At 390×844, target cards, score/actions, ticket progress, and Pack choices form
  one readable column, long names and UTC timestamps wrap, and
  `document.documentElement.scrollWidth === clientWidth`.
- Reduced-motion users receive the same score, ticket, and reset information
  without relying on animation.

### Non-Goals

- Recall, Build, Pack, Archive, Challenge, Party, or League Bounty modes.
- Automatic claim on result submission or automatic reward selection.
- A Bounty leaderboard, percentile, streak, Stats scope, Map source, Gallery
  source, Sticker/Trophy source, Replay, share card, or Challenge source.
- Base Practice-family Growth for a Bounty result; Bounty progress is awarded
  only by a successful explicit target claim.
- Purchases, subscriptions, advertising, paywalls, virtual currency, referrals,
  invite redemption, share requirements, multipliers, or boosts.
- Changing Event dates, Event eligibility, Event grace, Event public APIs, or
  writing Event overlay state to personal grants.
- CMS/admin authoring, draft/approval workflow, manual targeting, notifications,
  Queue/Cron product infrastructure, or operations UI. Increment 39 uses the
  immutable `daily-bounty-v1` publisher contract.
- Google/Apple OAuth, public Profile, friend graph, Party, League, or realtime
  presence.
- Production deployment or bypassing existing release gates.

## 3. AI System Requirements

### Applicability

No AI or machine-learning system is part of Daily Bounties. Target publication,
UTC phase, flag/reference geometry, scoring, Grade, valid-play qualification,
Growth probability, CSPRNG, claim eligibility, Pack access, and account lifecycle
are deterministic or explicitly randomized by existing server rules. No model is
allowed to select targets per user, infer eligibility, alter scores, personalize
rewards, or moderate a claim.

### Tool Requirements

- Existing deterministic Flag model/reference renderer and `FlagGame` tools.
- Existing server-authoritative `spatial-colour-v4` scoring and versioned Grade
  configuration.
- Existing server CSPRNG and `growth-v2` reward decision pipeline.
- Canonical server UTC clock, Memory storage adapter, and Supabase Postgres
  adapter with contract parity.

### Evaluation Strategy

AI evaluation is not applicable. Correctness is established by fixed fixtures,
golden scoring tests, state-machine tests, database constraints, concurrent
integration tests, browser verification, and exact UTC-boundary tests described
in Section 4.

## 4. Technical Specifications

### Architecture Overview

```mermaid
flowchart TD
  P["Persisted daily-bounty-v1 board"] --> G["GET /api/v1/bounties/today"]
  D["Current UTC Daily Draw completion"] --> G
  G --> UI["/bounties/ private client state"]
  UI --> FG["Existing FlagGame in bounty mode"]
  FG --> R["Server-scored private Bounty result"]
  R --> C["Explicit target claim"]
  C --> TX["Atomic claim + steps + eligible play/archive + one Growth roll"]
  TX -->|"1/3 or 2/3"| UI
  TX -->|"3/3"| RP["Reward pending or verified all-owned"]
  RP --> RC["Explicit reward claim"]
  RC --> RTX["Atomic reward + temporary access grant"]
  RTX --> A["Pack access resolver"]
  E["Global Live Event overlay"] --> A
  PG["Permanent grants"] --> A
```

The browser never computes eligibility. Server services perform the following
ordered operations:

1. Resolve server time and canonical owner.
2. Load or deterministically materialize the persisted current board.
3. Validate board `daily-bounty-v1` content hash and frozen provenance.
4. Validate the current Daily Draw prerequisite for private play/claim state.
5. For result submission, preflight owner, board phase, target, and frozen
   scoring/model provenance before inserting a private Bounty result.
6. For target claim, execute one owner/board transaction containing all claim and
   Growth effects.
7. For reward claim, execute one owner/board transaction containing the terminal
   reward and optional temporary grant.

### Board Publication and UTC Contract

- Rule and content version is exactly `daily-bounty-v1`.
- A deterministic server publisher maps each UTC `YYYY-MM-DD` date key to three
  distinct, currently authorized, published, full-model flag targets from a
  versioned eligible catalog. Client input never participates.
- The same immutable version must produce the same ordered target keys and
  provenance for a date on every instance. A version change requires a new
  rules/content version; it cannot rewrite a started board.
- The storage layer persists the board under a unique `date_key`. Concurrent
  first materialization uses insert-on-conflict followed by byte-equivalent
  content-hash validation. A mismatching existing board fails closed instead of
  choosing one instance's content.
- Idempotent materialization of public board content may occur while serving the
  first `GET /today`; this is not an owner mutation and cannot write a result,
  claim, Growth event, reward, grant, or session-derived board variant.
- Board target provenance freezes target position/key, flag code, flag catalog
  version, flag model version and hash, scoring algorithm version, Grade rules
  version, threshold `65`, and board content hash.
- `starts_at` is date-key midnight UTC. `ends_at` is the next midnight UTC.
  Phase is `active` only when `starts_at <= serverNow < ends_at`.
- Missing, malformed, duplicate-target, unauthorized/unpublished flag, partial
  model, content-hash mismatch, unknown rules version, or invalid interval causes
  `BOUNTY_BOARD_UNAVAILABLE`; it never falls back to a client or per-instance
  random board.

### Domain and Storage Schema

Migration `202607180011_daily_bounties.sql` must add or change the following
storage contract. Exact SQL naming may follow repository conventions, but the
semantic keys and constraints are mandatory.

#### `bounty_boards`

| Field | Contract |
|---|---|
| `id` | Stable UUID primary key |
| `date_key` | UTC date, globally unique |
| `rules_version` | Exactly `daily-bounty-v1` |
| `content_hash` | Hash of the complete ordered frozen projection, globally unique per content |
| `starts_at`, `ends_at` | Exact UTC half-open interval; `starts_at < ends_at` |
| `threshold` | Exactly 65 for v1 |
| `created_at` | Server timestamp; not phase authority |

Rows are immutable after first successful publication. Update/delete is denied
through application mutation paths.

#### `bounty_board_targets`

| Field | Contract |
|---|---|
| `board_id` | Foreign key to board |
| `target_key` | Stable public key unique within board |
| `position` | Integer 0, 1, or 2; unique within board |
| `flag_code` | Authorized published target |
| `flag_catalog_version` | Frozen catalog source |
| `model_version`, `model_hash` | Frozen full Flag model provenance |
| `scoring_version`, `grade_rules_version` | Frozen scoring display provenance |
| `threshold` | Exactly 65 and equal to board threshold |

The persisted board must have exactly three distinct target keys and flag codes.
Storage/service validation rejects partial boards.

#### Existing `results` / drawing result record

- Add `mode="bounty"` to the discriminated result constraint.
- Add nullable Bounty provenance fields or an equivalent normalized relation:
  `bounty_board_id`, `bounty_target_key`, `bounty_rules_version`, and frozen
  board/model/scoring references.
- These fields are all present for Bounty mode and all absent for other modes.
- Unlimited result rows are allowed for the same owner/board/target.
- Bounty results use the existing private drawing payload and score breakdown,
  but all non-Bounty projectors fail closed on `mode="bounty"`.

#### `bounty_claims`

| Field | Contract |
|---|---|
| `id` | Stable UUID primary key |
| `owner_id` | Canonical anonymous/account session owner |
| `board_id`, `target_key` | Claimed target provenance |
| `result_id` | Qualifying owned Bounty result; globally unique in this table |
| `request_id` | Stable UUID mutation key in the owner's Bounty namespace |
| `steps_awarded` | 1, or 3 only for the claim completing the board |
| `growth_decision_id` | Exactly one existing Growth decision/source |
| `claimed_at` | Trusted server timestamp inside board interval |

Mandatory uniqueness:

- `(owner_id, board_id, target_key)` — one target claim.
- `result_id` — one result can claim one Bounty target globally.
- `(owner_id, request_id)` — one request meaning in the Bounty mutation
  namespace.

The semantic Growth source key is `(daily-bounty-v1, canonical owner, board,
target)`, not only the mutable claim row ID, so merge/retry cannot duplicate it.

#### `bounty_rewards`

| Field | Contract |
|---|---|
| `id` | Stable UUID primary key and Bounty grant source ID |
| `owner_id`, `board_id` | Unique reward owner and board |
| `request_id` | Stable UUID mutation key |
| `status` | `pack_granted` or `all_owned` |
| `pack_key`, `pack_content_version` | Required for `pack_granted`; absent for `all_owned` |
| `starts_at`, `ends_at` | Server completion time and board reset; no interval for redundant grant in `all_owned` |
| `completed_at` | Trusted server timestamp before board end |

Mandatory uniqueness:

- `(owner_id, board_id)` — one terminal reward.
- `(owner_id, request_id)` — one request meaning.

For `pack_granted`, the same transaction inserts or resolves exactly one existing
`access_grants` row with Bounty reward ID as source, selected Pack as scope, and
board `ends_at` as expiry. For `all_owned`, no access-grant row exists.

#### Idempotency receipts and audit

- A request ID stores or reconstructs a digest of action kind and canonical body.
  Reusing it with a different date key, action, target, result, selection kind,
  or Pack is `IDEMPOTENCY_CONFLICT`.
- Same request and same body returns the original success/error terminal envelope
  without another roll or write.
- A new request for the same already-claimed target and same result returns the
  existing claim with `deduplicated: true`; a different result returns
  `BOUNTY_TARGET_ALREADY_CLAIMED`.
- A new request for an already-completed reward and the same selection returns
  the existing reward with `deduplicated: true`; a changed selection returns
  `BOUNTY_REWARD_ALREADY_CLAIMED`.
- Audit events contain board date/key, target position, score band, step count,
  Growth rule version, reward status, selected Pack key if any, and trusted
  timestamps. They never contain drawings, cookies, recovery codes, request IDs,
  CSPRNG material, or internal owner IDs in analytics payloads.

### Target Claim Transaction

Under one canonical owner/board lock and one storage transaction, the service:

1. Resolves request idempotency before any eligibility mutation.
2. Rechecks server time, current Daily prerequisite, board integrity, owner,
   target, result provenance, result score, and all uniqueness constraints.
3. Counts existing canonical target claims. The new claim awards `3` steps only
   if it is the third distinct target; otherwise it awards `1`.
4. Inserts the target claim.
5. Inserts one semantic eligible-play event and increments eligible play /
   Archive progress once. Crossing the existing Archive cadence grants at most
   the normal one resulting key for this increment.
6. Adds the claim's one or three Bounty steps outside the Practice-family daily
   cap, applies existing starter/guarantee counters, and evaluates exactly one
   server CSPRNG Growth decision using the post-step state.
7. Persists the Growth decision and any pending candidate reward state.
8. If this is target three and no non-permanently-owned Growth Pack exists,
   exposes `reward_all_owned`; it does not create a reward until the player's
   separate explicit all-owned action.
9. Commits all writes or rolls all of them back.

The drawing result submission is deliberately outside this transaction and has
zero base Growth. The result becomes a claim candidate, not a reward source.

### Reward Claim Transaction

Under the same canonical owner/board lock discipline, the service:

1. Resolves request idempotency before mutation.
2. Requires the active board, current Daily prerequisite, three distinct target
   claims, no existing board reward, and server time before `ends_at`.
3. Recomputes the eligible Growth Pack set from the authoritative Pack registry,
   frozen content versions, and active permanent grants.
4. For `selection.kind="pack"`, requires the submitted Pack in that set.
5. For `selection.kind="all_owned"`, requires the set to be empty.
6. Inserts one `bounty_rewards` row and, only for `pack`, one Bounty temporary
   `access_grants` row in the same transaction.
7. Returns the terminal private projection after commit. Any error leaves both
   reward and grant absent.

### Pack Access Resolution

The only server access precedence after Increment 39 is:

1. Open Pack.
2. Active permanent personal grant.
3. Current global Live Event overlay.
4. Active personal Bounty temporary grant.
5. Locked.

This order preserves Event semantics as global and derived. If Event and Bounty
temporarily open the same Pack, the UI may explain Event as the current source;
the Bounty grant remains a private fact until its own reset and becomes visible
only if it is still active after Event access ends. Neither source creates,
extends, revokes, or converts the other. A later permanent grant wins and
survives both boundaries.

### API Contract

All Bounty JSON responses, including errors, use:

- `Cache-Control: private, no-store`
- `Vary: Cookie`
- `Referrer-Policy: no-referrer`
- `Content-Type: application/json`

Private APIs resolve the existing HttpOnly SameSite session and canonical owner.
`GET /today` may establish the ordinary anonymous session when absent, but that
is the only permitted read-side owner write. It never writes Bounty progress,
Growth, rewards, or grants. POST requires the established session and current
Daily prerequisite.

#### `GET /api/v1/bounties/today`

Returns a strict private projection:

```json
{
  "serverNow": "2026-07-18T12:00:00.000Z",
  "board": {
    "dateKey": "2026-07-18",
    "rulesVersion": "daily-bounty-v1",
    "startsAt": "2026-07-18T00:00:00.000Z",
    "endsAt": "2026-07-19T00:00:00.000Z",
    "threshold": 65,
    "dailyPrerequisite": "complete",
    "progress": { "claimed": 1, "total": 3 },
    "targets": [],
    "reward": { "status": "locked" }
  }
}
```

Each target contains only stable target key/position, public flag display data,
frozen display version, threshold, claim state, best owned Bounty score, and a
safe launch payload for `FlagGame`. It never returns a drawing, another owner's
state, internal board/result/owner IDs, raw model hash unless already required by
the existing safe puzzle contract, Growth random material, or private grant rows.

Reward states are exactly `locked`, `pending`, `all_owned`, `pack_granted`, and
`completed_all_owned`. `pending` returns eligible Pack display choices. Every
mutation revalidates rather than trusting this list.

#### Existing result submission with `mode="bounty"`

The existing result endpoint adds a strict Bounty request branch containing the
board date key, target key, puzzle/model/scoring provenance, and drawing payload.
It rejects unknown fields and client score/eligibility. It returns the normal
private result/score/Grade plus:

```json
{
  "bounty": {
    "dateKey": "2026-07-18",
    "targetKey": "target-1",
    "threshold": 65,
    "claimable": true,
    "claimed": false,
    "endsAt": "2026-07-19T00:00:00.000Z"
  }
}
```

The endpoint preflights the Bounty interval and prerequisite before result write
and bypasses every base Growth/Stats/Ranking/Map/Gallery/Pack projector.

#### `POST /api/v1/bounties/:dateKey/claim`

The endpoint accepts JSON of at most 4 KiB, requires same-origin `Origin`/`Host`,
and accepts exactly one of two discriminated bodies with no unknown fields.

Target claim:

```json
{
  "action": "claim_target",
  "requestId": "00000000-0000-4000-8000-000000000000",
  "targetKey": "target-1",
  "resultId": "00000000-0000-4000-8000-000000000001"
}
```

Reward claim with Pack:

```json
{
  "action": "claim_reward",
  "requestId": "00000000-0000-4000-8000-000000000002",
  "selection": {
    "kind": "pack",
    "packKey": "growth-nordic-lines"
  }
}
```

Verified all-owned completion:

```json
{
  "action": "claim_reward",
  "requestId": "00000000-0000-4000-8000-000000000003",
  "selection": { "kind": "all_owned" }
}
```

Success returns the complete current private board projection plus a mutation
envelope with `action`, `deduplicated`, trusted awarded steps for target claims,
one safe Growth decision summary, and terminal reward/grant expiry for reward
claims. It never returns CSPRNG material or internal records.

#### Stable Errors

| HTTP | Code | Meaning / zero-write guarantee |
|---|---|---|
| 400 | `INVALID_JSON` | Malformed, oversized, non-object, or wrong content type |
| 400 | `INVALID_BOUNTY_REQUEST` | Unknown/missing field, invalid UUID, or invalid discriminant |
| 403 | `SAME_ORIGIN_REQUIRED` | Origin/Host validation failed |
| 401 | `SESSION_REQUIRED` | POST has no valid established private session |
| 404 | `BOUNTY_NOT_FOUND` | Unknown date, target, result, or Pack public key without internal distinction |
| 409 | `DAILY_DRAW_REQUIRED` | Current board's UTC Daily Draw is incomplete |
| 409 | `BOUNTY_RESULT_INELIGIBLE` | Wrong owner/mode/board/target/provenance or non-final result |
| 409 | `BOUNTY_SCORE_TOO_LOW` | Trusted score is below 65 |
| 409 | `BOUNTY_TARGET_ALREADY_CLAIMED` | Target has a different canonical result claim |
| 409 | `BOUNTY_RESULT_ALREADY_CLAIMED` | Result already backs any Bounty target |
| 409 | `BOUNTY_REWARD_NOT_READY` | Fewer than three canonical target claims |
| 409 | `BOUNTY_PACK_NOT_ELIGIBLE` | Pack is invalid, open, unavailable, or permanently owned |
| 409 | `BOUNTY_ALL_OWNED_MISMATCH` | Client asserted all-owned while an eligible Pack remains |
| 409 | `BOUNTY_REWARD_ALREADY_CLAIMED` | Terminal reward exists with different selection |
| 409 | `IDEMPOTENCY_CONFLICT` | Request UUID was previously bound to different semantics |
| 410 | `BOUNTY_BOARD_EXPIRED` | Server time is at/after board end; no grace and no mutation |
| 503 | `BOUNTY_BOARD_UNAVAILABLE` | Frozen board is missing or invalid; no fallback board |

Constraint races are translated to these envelopes; raw database errors,
existence distinctions, owner IDs, and stack traces are never returned.

### Security and Privacy

- The server is authoritative for UTC time, Daily prerequisite, target flag,
  result ownership, score, Grade, frozen provenance, claim count, Growth state,
  Pack ownership, reward eligibility, and access expiry.
- Mutation paths are same-origin, strict JSON, bounded, rate-limited per canonical
  owner and IP using existing privacy-preserving controls, and transactional.
- Result IDs are private identifiers and must never enter analytics, HTML,
  metadata, canonical URLs, sitemap, client storage, logs, or share payloads.
- Bounty result drawings follow existing private drawing retention, ownership,
  export, and deletion controls. They are never returned by Gallery or public
  content APIs in v1.
- Board definitions contain no participant data and may be shared across owners;
  personalized progress always uses private no-store JSON.
- A client countdown is display-only and is anchored to `serverNow` plus
  `performance.now()`. It cannot keep an expired mutation open.
- Services fail closed on unknown rules versions, stale model/catalog versions,
  unavailable Pack content, account self-merge/deleted owners, or partial storage
  records.

### SEO Contract

- `/bounties/` is the only page URL. It has a unique title and description,
  canonical `https://vexle.net/bounties/`, one visible `h1`, visible static rule
  text, Open Graph URL, and breadcrumb JSON-LD describing only server-rendered
  content. It may be indexed and is added once to the sitemap.
- The server-rendered page is a cookie-invariant generic shell. It contains no
  target-of-the-day, progress, score, result, Pack choice, session marker, or
  other personalized state. Hydration loads all private state from `GET /today`.
- Date keys, target keys, result IDs, claim requests, filter/query variants, and
  API URLs are not canonical pages and never enter the sitemap.
- Increment 39 intentionally adds the `/bounties/` route and its sitemap entry.
  It must not change homepage title, description, canonical, robots, unique
  `h1`, existing JSON-LD graph, favicon, visible server content, or global header
  server HTML.

### Account Lifecycle Contract

- Canonicalization occurs inside every transaction after locking the involved
  session/account mapping. A stale pre-merge owner value is never trusted.
- Merge operates on semantic keys, not summed counters. Duplicate target claims
  produce one canonical target Growth event and one roll; duplicate board
  rewards produce one terminal reward and at most one temporary Bounty grant.
- Result ownership is migrated before rebuilding claim links. A result cannot be
  attached to two targets after merge.
- Export is a consistent owner snapshot. Bounty result, claim, reward, and grant
  sections reconcile to each other or the export fails closed.
- Delete cascades in an order that cannot leave an active Bounty grant or orphan
  Growth source. A deletion rollback restores the complete pre-state.

### Testing and Verification Matrix

#### Pure rules and unit tests

- `daily-bounty-v1` produces exactly three distinct globally stable targets and
  a stable content hash for date fixtures across leap day, month/year boundary,
  and repeated calls.
- Board validation rejects missing/extra/duplicate targets, wrong threshold,
  unknown version, unauthorized flag, partial model, bad hash, non-midnight
  boundary, overlap, or interval other than one UTC day.
- Phase tests cover `startsAt - 1ms`, `startsAt`, `endsAt - 1ms`, and `endsAt`.
- Score 64 is not claimable; score 65 and 100 are claimable.
- Steps are `+1`, `+1`, `+3` in any target order; the third claim invokes one
  Growth roll, not three.
- Bounty steps do not consume the six-step Practice-family cap. Each target
  increments eligible-play / Archive progress exactly once.
- Growth fixtures cover k=1, k=11, a three-step crossing of k=12, guaranteed
  outcome/reset, starter threshold crossing, Archive cadence crossing, and
  candidate exhaustion.
- Access precedence covers Open, permanent, Event, active Bounty, expired
  Bounty, and locked, including Event+Bounty on the same Pack.

#### Storage contract and concurrency tests

- Memory and Supabase adapters pass identical board, result, target claim, reward,
  access, merge, export, and delete contract suites.
- Same request/same body retry returns one claim, one Growth event/roll, one
  eligible-play increment, and the original response.
- Same request/different action, date, target, result, selection, or Pack returns
  `IDEMPOTENCY_CONFLICT` and preserves the original state.
- Simultaneous claims for one owner/target with same and different results have
  one winner and one semantic Growth source.
- Simultaneous claims of two targets with the same result have one winner.
- Simultaneous second/third target claims serialize correctly: exactly one claim
  receives the +3 completion award, total Bounty steps are five, and each target
  has one roll.
- Reward claim before the third target fails. Concurrent reward requests for the
  same/different Packs create one terminal reward and at most one grant.
- A permanent grant racing Bounty reward selection yields either a valid
  temporary choice from the locked pre-state or a clean not-eligible/all-owned
  post-state, never a redundant or partial grant.
- Injected failure after every transaction stage proves all-or-nothing target and
  reward effects.
- Merge duplicates across two owners without double steps, rolls, Archive
  increments, reward, or grants; export reconciles; delete removes all private
  state and invalidates the old owner.

#### Service and HTTP integration tests

- Before Daily completion, board is readable only as `daily_required`; attempts
  and claims fail. Current Daily Draw completion unlocks it; Recall/Build and old
  Daily do not.
- Result submission validates owner/date/target/model/scoring, saves unlimited
  attempts before reset, rejects at exact reset, and writes zero base Growth.
- Strict bodies reject unknown fields, bad UUIDs, wrong discriminants, client
  score, oversized JSON, wrong content type, and cross-origin mutation.
- GET and every POST success/error carry private no-store, Cookie vary, and
  no-referrer. No response leaks another owner or internal identifiers.
- Reads, refresh, page navigation, result view, Retry, Replay, share, invite,
  purchase-shaped input, and Event phase changes preserve Bounty/Growth/grant
  counts.
- Bounty results remain excluded from every Stats, Ranking, percentile, streak,
  Map, Gallery, share, Replay, Challenge, Pack progress, Sticker, and Trophy
  projector, and appear only in the private export.
- Temporary grant is usable after commit, expires exactly at next reset, and does
  not remove permanent grants or alter Event phase/access.

#### Browser and accessibility tests

- Production build Chromium at 1280×900 and 390×844 covers loading, network
  error, Daily required, active, below-threshold, claimable, 1/3, 2/3, 3/3,
  stale selection, Pack-granted, all-owned, and reset rollover states.
- Full `FlagGame` tools work in Bounty mode; result/claim remains explicit and
  refresh restores server state without automatic mutation.
- Every primary action is at least 44×44 CSS pixels, keyboard/focus-visible,
  correctly busy/disabled, and has textual status. Live/alert announcements and
  focus return are verified.
- At 390×844, `scrollWidth === clientWidth`, no card/action is clipped, UTC text
  wraps, and the browser console has zero warning/error output.
- Daily ResultPanel link appears only in completed Daily result context and does
  not alter homepage or global header SSR.

#### SEO and regression gates

- `/bounties/` has unique metadata, one `h1`, exact canonical, visible static
  content, breadcrumb JSON-LD, sitemap membership, and no personalized SSR/RSC
  payload.
- Homepage/layout/header metadata and content hashes match the pre-Increment 39
  baseline except the intentional sitemap addition and unrelated user changes.
- Run all new focused tests, the full `npm test` suite, `npm run typecheck`,
  production `npm run build`, built-server HTTP tests, and `git diff --check`.
  The repository has no lint script, so Increment 39 must not claim lint evidence.

#### Local verification evidence — 2026-07-18

- The complete local suite passes 413/413. Daily Bounty domain, storage,
  service, HTTP and UI focused regression also passes after the final
  authoritative-board refresh fix; `npm run typecheck`, production
  `npm run build`, and `git diff --check` pass.
- Production-build browser verification covers the locked board, current-Daily
  prerequisite, active three-target board, full Bounty Draw tools, a saved 47%
  below-threshold result, retry copy, and returning to a freshly re-read board
  that immediately shows `Best today 47%` without a manual reload. Automated
  service/UI tests cover the 64/65 claim boundary, 1/3–3/3, reward choices,
  all-owned completion, idempotency, and exact UTC reset branches.
- At 1280×900 and 390×844 the page has one `h1`, no root horizontal overflow,
  no browser console warning/error, and all target/result primary actions are
  at least 44 CSS pixels high. The mobile drawing/result/cards remain within
  the 375 CSS-pixel content viewport.
- Built `/bounties` HTML is byte-identical with and without a Cookie, contains
  no target/progress/result projection, has the expected title, description,
  canonical, Open Graph URL, `index, follow`, one `h1`, and two JSON-LD nodes,
  and appears exactly once in the sitemap. The built homepage retains its
  existing title, description, canonical, robots, one `h1`, and JSON-LD graph.
- This evidence is local only. No real PostgreSQL/Supabase migration replay,
  multi-instance UTC test, deployment, or production smoke test was performed.
  The repository has no lint script, so lint is not claimed.

### Migration and Release Gates

`202607180011_daily_bounties.sql` is mandatory and must include:

- tables, foreign keys, checks, partial/unique indexes, and result-mode/provenance
  constraints described above;
- fixed-search-path functions/RPCs for atomic claim, reward, canonical merge,
  export, and delete integration;
- explicit revoke/grant policy so browser roles cannot call service-only
  mutation functions directly;
- RLS/ACL proof that one owner cannot read or mutate another owner's results,
  claims, rewards, grants, or idempotency receipts;
- forward/rollback behavior compatible with feature-flagged rolling application
  deployment. The feature remains disabled until schema and application readers
  are both compatible.

Local success is not production evidence. Before deployment, real Supabase
staging must replay and roll back migrations `202607180004` through
`202607180011` in order and verify:

- SQL compilation, constraints, indexes, triggers/functions, `search_path`, RLS,
  RPC grants, and service-role-only entry points;
- two-connection target/reward/merge/delete/permanent-grant races and transaction
  fault injection;
- old/new application rolling compatibility and feature-flag rollback;
- account merge/export/delete, existing Challenge/Rematch/History/Cancel,
  Gallery ZIP capacity, Pack progress, and prior migrations' gates remain green;
- at least two application instances sharing Postgres resolve the same persisted
  board and enforce exact UTC start/end while their local clocks and request
  arrival order differ;
- production-build browser, HTTP, privacy, accessibility, SEO, and homepage/header
  regression gates pass before a separate deployment approval.

## 5. Risks & Roadmap

### Technical and Product Risks

| Risk | Impact | Mitigation / required evidence |
|---|---|---|
| One result claims multiple targets | Inflated Growth and unfair completion | Global unique result claim plus owner/board/target constraint and concurrent two-target test |
| Retry or two tabs create multiple rolls | Probability and guarantee corruption | Stable request digest, semantic Growth key, owner/board lock, one transaction, fault/concurrency tests |
| Third claim receives wrong bonus | Total is not five steps or creates three rolls | Count canonical distinct claims under lock; assert +1/+1/+3 and one roll per claim |
| Device/app clock crosses reset differently | Old board remains claimable | Postgres/server UTC preflight on every result/claim/reward; persisted date board; multi-instance boundary test |
| Board changes after publication | Players receive different targets or scoring | Immutable v1 algorithm, unique date row, frozen provenance/content hash, equality check and fail closed |
| Stale Pack selector grants owned/unavailable content | Redundant or unusable reward | Recompute eligibility in reward transaction; permanent-grant race and all-owned tests |
| Bounty contaminates Event semantics | Global opening becomes personal or changes precedence | Separate tables/source, explicit access priority, Event regression and zero-side-effect tests |
| Bounty results leak into competitive/public views | Privacy and ranking integrity failure | Discriminated mode, explicit projector exclusions, static forbidden-dependency tests and HTTP/export matrix |
| Merge doubles old-owner progress | Extra steps, Archive keys, rolls, or grants | Semantic-key merge, deterministic winner rules, transaction lock order, duplicate-owner fixtures |
| Migration partially deploys | Result writes fail or older app misreads mode | Schema-first feature flag, 004–011 staging replay/rollback, old/new rolling tests |
| Random rewards confuse or pressure younger users | Trust/compliance risk | Existing disclosed probability/guarantee only, no monetization, one auditable roll per earned claim, legal review before deployment |

### Phased Rollout

1. **Contract freeze — complete:** this document fixes v1 mode, board, score,
   steps, roll, claim/reward, access, owner, API, UI, privacy, and release rules.
2. **Local domain and storage — complete:** immutable board content,
   Memory/Supabase adapters, migration `202607180011`, Bounty result mode, atomic
   target/reward services, access resolver, and account lifecycle are present
   and pass their local contract suites.
3. **Local product surface — complete:** `/bounties/`, private clients, full
   `FlagGame` flow, ResultPanel ticket handoff, reward selector, recovery states,
   responsive/accessibility contracts, metadata, and sitemap are implemented.
4. **Local verification — complete:** focused/unit/concurrency/HTTP/UI tests,
   413/413 full regression, typecheck, production build, real-browser responsive
   flow, built HTML SEO checks, and diff validation pass locally.
5. **Staging gate — pending:** replay/rollback `004`–`011`, verify real Postgres
   ACL/RLS/concurrency/account/multi-instance UTC behavior and every retained
   release gate.
6. **Production release — excluded from Increment 39:** deployment requires a
   separate explicit approval after staging and production regression evidence.

### Exit Criteria

Increment 39 is locally complete only when every Success Criterion and testing
row above has direct current-state evidence, no High/Medium security finding
remains, no unresolved contract ambiguity remains, and docs/code agree. It must
still be described as **not deployed** until the `004`–`011` staging chain,
multi-instance UTC checks, production browser/HTTP/SEO checks, and deployment
approval have all succeeded.
