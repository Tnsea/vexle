# Participant-only Draw Challenge Rematch Specification

> Status: Increment 36 implemented and locally accepted. The v1.1 follow-up for explicit cancellation and participant-only chain history was delivered in Increment 37 and is now governed by `draw-challenge-chain-history.spec.md`. This document remains authoritative for Rematch creation, fixed participants, fresh entries and linear-child semantics; the Increment 37 specification supersedes it where lifecycle cancellation, history projection or the 64-record chain ceiling is involved. Neither increment is deployed.

## 1. Executive Summary

### Problem Statement

The private Draw Challenge loop currently ends after one participant comparison. Its recovery actions send both players back to Daily or Practice, so the same two canonical participants cannot continue a fair rivalry without falling back to a new first-round invite that reuses one old result.

### Proposed Solution

Increment 36 adds a participant-only Rematch / Challenge Back chain. Either participant may explicitly create one private child Challenge from a completed comparison. The child freezes the same flag and scoring provenance, fixes the intended opponent to the other parent participant, and starts with two empty entries so both players submit fresh independent Challenge drawings.

### Success Criteria

- 100% of Rematch creation requests are derived server-side from a completed parent capability and current canonical participant; the client cannot choose a parent ID, opponent, flag, result or model.
- Concurrent creation by both parent participants produces one active child URL; identical retries return that URL and never create a second child.
- 100% of child entries begin empty and both completed sides contain newly scored `mode="challenge"` results rather than either parent result.
- An owner other than the two intended participants can neither accept nor submit and receives no prompt, drawing, score, Grade, result ID or participant identity.
- At 1280×720 and 390×844 the create, two fresh draws, waiting, share and completed comparison flows have no horizontal overflow, no console error and controls of at least 44px.

## 2. User Experience & Functionality

### User Personas

| Persona | Need | Product response |
|---|---|---|
| Original Challenge creator | Continue against the same person after comparison | `Rematch` creates a private child match in which both redraw |
| Original Challenge opponent | Send the challenge back after comparison | `Challenge back` creates the same child semantics with roles reversed |
| Intended opponent | Know that the next link is only for the prior opponent | The link is claimant-locked to that canonical owner and still requires explicit acceptance |
| Third-party token holder | Receive no participant or prompt data | A generic closed projection with no accept or drawing action |

### User Stories

- As a completed Challenge participant, I want to request a rematch so that the same opponent and I can both draw again under the same rules.
- As the other participant, I want the rematch link to reserve my seat without accepting on GET so that previews and forwarded links cannot steal it.
- As either rematch player, I want my submitted drawing to remain private until both entries are complete so that the comparison is fair.
- As a privacy-conscious player, I want the old match and new match to use separate capability URLs so that creating a child never mutates or republishes the parent.
- As a player earning play-based access, I want only a genuine fresh draw to enter the existing capped Growth rules so that invites, clicks and shares never become rewards.

### Acceptance Criteria

#### Entry and confirmation

- The entry appears only in a `completed` participant comparison. The parent creator sees `Start a rematch`; the parent opponent sees `Challenge back`.
- Guest/outsider, open, accepted, claimed, expired, cancelled and unavailable projections do not render it. ResultPanel, Replay, Gallery and public share pages do not render it.
- Activating the entry opens a native daisyUI `<dialog>` Modal. Opening, closing, Escape and backdrop cancellation perform no network mutation.
- The Modal states that both old drawings and scores stay in the parent, both new canvases start empty, the opponent is fixed and nothing is created until confirmation.
- Only `Create rematch` sends `POST /api/v1/challenges/:token/rematches` with strict body `{ requestId: UUID }`.

#### Creation and chain

- The parent must be `completed`, the frozen model must still be executable and publication-eligible, and the current canonical owner must be its creator or opponent.
- The child stores `kind="rematch"`, the immediate `parentChallengeId`, the other canonical owner as `intendedOpponentId`, and the same frozen flag/model/hash/algorithm/Grade provenance.
- `sourceResultId` remains the root frozen-source deletion anchor only. It is not attached to either child entry and never appears in the client projection.
- The new creator entry and future opponent entry both start with `resultId=null`, `resultMode=null`, `submissionRequestId=null` and `completedAt=null`.
- The child receives a new seven-day opaque capability. Its URL contains no owner, parent, result, flag, score, date, role or nickname; storage contains only the domain-separated token digest.
- The parent URL, token, entries, comparison and share text remain unchanged.
- One parent may have at most one non-cancelled child. The transaction locks the parent before lookup/create. Both-participant races and different request IDs restore the first child; a completed child advances the linear chain and the next round must derive from that child.
- If the only child is unfinished and server-expired, a later explicit create may atomically cancel it as `expired_replaced` and create one replacement. It never happens on GET.
- A caller reusing one request ID for a different parent receives a conflict. A retry for the same parent restores the exact same URL.

#### Acceptance and fresh play

- The rematch creator is allowed to draw from the child link immediately but creation itself does not submit an entry.
- The intended opponent's GET is read-only. `Accept rematch & draw` creates/restores only that opponent entry.
- Any other canonical owner receives a generic closed/claimed projection and cannot accept, submit or infer the country.
- Both participant submissions use the existing full FlagGame, drawing tools, eraser, timeline, PNG validation, frozen model resolution and server scoring.
- Rematch never reads, binds or consumes a Daily result, even when the frozen source was Daily or its date is still active. Both sides save independent `mode="challenge"` results.
- Either participant may submit first. Before both complete, each participant sees only their own saved/waiting state and never receives the other side's drawing, score or Grade.
- Each entry has its own stable UUID `submissionRequestId`. The first successful result is immutable and every retry returns it without rescoring or replacement.
- Result insertion, entry completion and final Challenge state transition are atomic. The child becomes `completed` only after both entry results exist.

#### Waiting, sharing and comparison

- After a creator drawing is saved, the page offers `Share rematch link`, `Copy rematch link`, manual-copy fallback and `Refresh status`. Sharing is explicit and uses only the current child URL.
- A submitted intended opponent sees `Waiting for your friend`; neither side receives the other result before completion.
- Completed comparison preserves DOM/mobile order `You`, `Friend`, `Correct reference`; higher integer score wins and equal scores tie with no time or Grade tiebreak.
- Copy/system share use a text-only summary plus the child private URL. No public recap, public opponent artwork or discovery page is created.
- A completed child again offers Rematch / Challenge Back and therefore forms a linear participant-only chain.

#### Growth and zero-commercialization

- Create, open, close, accept, refresh, wait, compare, copy, system share, cancel, expiry and replacement create zero Growth, probability, guarantee, Archive Key, claim, access grant, Sticker, Trophy or consent writes.
- Each genuinely independent rematch entry may request at most one existing Practice-family Growth step under the shared daily cap and the same meaningful timeline/server-time checks.
- Growth idempotency is bound to the immutable entry ID. It is not bound to the parent, bearer token, invitation, share action or client result ID.
- Rematch adds no step multiplier, probability boost, invitation credit or commercial path.
- Rematch results stay excluded from Draw Stats, Ranking, Streak, percentile, Gallery, Map, Pack, Archive and generic public result shares.

#### Accessibility and responsive behavior

- The confirmation uses native dialog focus trapping and returns focus to the originating Rematch/Challenge Back button on close.
- Busy states expose `aria-busy`; ordinary updates use `role="status"`; errors use `role="alert"`; successful child navigation is explicit.
- Create, accept, submit, share, copy, refresh and cancel controls have a minimum 44px target.
- At 390×844 Modal content, action rows, waiting/share cards and comparison artwork are single-column; long private URLs wrap and `scrollWidth === clientWidth`.
- At 1280×720 the comparison and confirmation actions remain reachable without fixed overlays or nested dialogs.

### State Machine

```mermaid
stateDiagram-v2
  [*] --> ParentCompleted
  ParentCompleted --> ConfirmOpen: Rematch / Challenge back
  ConfirmOpen --> ParentCompleted: Close / Escape / Backdrop
  ConfirmOpen --> ChildOpen: Explicit Create rematch
  ChildOpen --> CreatorDrawing: Creator opens child
  ChildOpen --> OpponentReady: Intended opponent GET
  OpponentReady --> OpponentDrawing: Explicit Accept
  CreatorDrawing --> CreatorSubmitted: Fresh submit
  OpponentDrawing --> OpponentSubmitted: Fresh submit
  CreatorSubmitted --> Completed: Opponent already submitted
  OpponentSubmitted --> Completed: Creator already submitted
  CreatorSubmitted --> Waiting: Opponent incomplete
  OpponentSubmitted --> Waiting: Creator incomplete
  Waiting --> Completed: Other fresh submit
  Completed --> ConfirmOpen: Next linear rematch
  ChildOpen --> Expired: Server time exceeds TTL
  Waiting --> Expired: Server time exceeds TTL before both complete
  Expired --> ChildOpen: Explicit replacement from completed parent
  ChildOpen --> Cancelled: Delete / self-merge / compliance invalidation
  Waiting --> Cancelled: Delete / self-merge / compliance invalidation
```

### Non-Goals

- Friend graph, following, friend search, invite attribution, shared-play counters or friend entitlements.
- Inbox, email, Push, notification badges, realtime presence or delivery receipts.
- Nicknames, chat, comments, reactions, reports, public Profile, League or Party.
- Public match recap, public opponent artwork, spectators, discovery or indexing.
- Recall, Build, Pack or Archive Challenge.
- Reusing either parent drawing/score, Challenge-mode ResultPanel entry, Replay entry, Daily bind or a second Daily attempt.
- Automatic creation, automatic acceptance, automatic sharing or a dialog that opens on page load.
- Rewards for creating, sharing, watching or winning; probability changes; any purchase or commercial logic.
- Production deployment in this increment. Existing Supabase staging and release gates remain in force.

## 3. AI System Requirements (Not Applicable)

No AI model, generative API, inference service or probabilistic content decision is used. Flag selection, provenance, scoring, roles and lifecycle are deterministic server rules.

## 4. Technical Specifications

### Architecture Overview

```mermaid
flowchart LR
  Compare["Completed participant Compare"] --> Modal["Read-only confirm dialog"]
  Modal -->|"POST token/rematches + requestId"| Service["Challenge service"]
  Service --> Tx["Parent-locked Rematch transaction"]
  Tx --> Child["New digest-only child capability"]
  Child --> Creator["Creator fresh FlagGame entry"]
  Child --> Accept["Intended opponent explicit accept"]
  Accept --> Opponent["Opponent fresh FlagGame entry"]
  Creator --> Atomic["Atomic result + entry commit"]
  Opponent --> Atomic
  Atomic --> Compare2["Participant-only comparison"]
  Compare2 --> Modal
```

### Integration Points

- `POST /api/v1/challenges/[token]/rematches`: same-origin, bounded strict JSON, existing session required, participant-only service derivation.
- Existing `GET /api/v1/challenges/[token]`, `POST .../accept` and `POST .../entries` gain rematch projections while retaining source-Challenge v1 compatibility.
- `draw_challenges` gains `challenge_kind`, `parent_challenge_id` and `intended_opponent_session_id`; rules allow `draw-challenge-v1` and `draw-challenge-rematch-v1`.
- `draw_challenge_entries` permits an empty creator entry and a creator `mode="challenge"` submission only for rematch transactions.
- Memory and Supabase adapters expose the same create-race, intended-opponent accept and either-role completion semantics.
- `ChallengeExperience` owns one confirmation Modal, stable request ID, synchronous in-flight guard, child navigation and rematch waiting/share UI.

### Security & Privacy

- Parent token plus a canonical participant session is required to create. The request body cannot name internal entities or content.
- All JSON success and error responses remain `Cache-Control: private, no-store`, `Vary: Cookie` and `Referrer-Policy: no-referrer`; mutations retain complete same-origin validation.
- `/challenge/**` keeps the cookie-invariant loading shell, `noindex, nofollow, nocache`, no canonical/sitemap membership and analytics exclusion.
- Outsider projections omit prompt, intended owner, role membership, parent identity, drawings, scores, Grade, reference, result IDs, entry IDs, model hash and Growth state.
- Account merge rewrites creator, intended opponent and entry ownership to canonical IDs. If both sides collapse to one owner, the child and its chain become `void_self_merge` and rematch Growth sources are voided under the existing account rule.
- Account/anonymous deletion invalidates every challenge where the owner is creator, intended opponent or accepted entry. Export includes only private owned state and own drawings, never capability token/digest, opponent internal IDs or opponent artwork.

## 5. Risks & Roadmap

### Phased Rollout

1. **MVP / Increment 36:** same frozen flag, participant-locked linear child, two fresh Draw entries, waiting/share and participant comparison.
2. **v1.1 / Increment 37 (implemented locally):** explicit cancellation, participant-only private chain history and an atomic 64-record ceiling, governed by `draw-challenge-chain-history.spec.md`; real Supabase migrations `004` through `010`, lifecycle/concurrency/capacity validation and deployment approval remain release gates.
3. **v2.0:** identity-backed friend graph and notifications only after separate moderation, privacy and delivery contracts.

### Technical Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Both participants create simultaneously | Split chain and different URLs | Parent row lock plus one-active-child uniqueness; return first child |
| Existing model assumes creator already has a result | Old result accidentally becomes new entry | Separate `challenge_kind`; nullable creator result; transaction assertions for two empty rematch entries |
| Forwarded link steals the seat | Unintended participant sees or submits | Intended canonical opponent stored server-side; outsider GET/accept fail closed |
| Daily source leaks into a second attempt | Fairness and Stats corruption | Rematch always independent `mode="challenge"`; current-Daily bind branch disabled by kind |
| One side sees the other's early result | Competitive spoiler | Discriminated waiting projections and serialization tests before both complete |
| Merge/deletion leaves orphan chain | Private artwork survives ownership | Parent/intended/entry lifecycle coverage in Memory and SQL migrations |
| Local concurrency differs from PostgreSQL | Green tests but production race | Serialized Memory mutation plus PostgreSQL row locks, partial unique index and concurrent tests |
