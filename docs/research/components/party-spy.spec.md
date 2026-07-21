# Party Spy — Increment 45 Authoritative Specification

Status: authoritative for local implementation. This document extends the completed Increment 43 Draw Battle and Increment 44 Recall Battle contracts without changing their stored rows or behavior. The public `vexle.org` page checked on 2026-07-19 currently describes Draw Battle but does not publicly expose a complete Spy flow; Party Spy here is therefore the concrete implementation of the already-approved full-parity roadmap, not a claim that every rule below is currently visible on the competitor site.

## 1. Executive Summary

### Problem Statement

Vexle has a working private Party room, synchronized Draw/Recall rounds and reconnect-safe server state, but the planned social-deduction mode still lacks a role-safe four-player loop. A loose Spy implementation would risk exposing the selected flag or secret role in shared JSON, allowing out-of-turn drawing, or leaving voting and tie handling ambiguous.

### Proposed Solution

Add `party-spy-v1` as a third Host-configurable Party mode for exactly four players. Every match contains four rounds so each player is Spy exactly once and draws each 2×2 canvas quadrant exactly once; operatives briefly see the full flag, the Spy receives only a coarse hint, players draw their assigned regions in fixed server windows, then private ballots determine whether the operatives caught the Spy.

### Success Criteria

- Exactly four connected, active and Ready players are required to start; no fifth seat can join or be retained after a Spy configuration.
- Across a normal four-round match, each player is Spy once and receives each region index once; role, turn and flag assignment are deterministic from stored server facts but unpredictable without the Party secret.
- Before the vote result, no response to one player contains another player’s secret role, private ballot, current draft, selected flag for a Spy viewer, or unrevealed region pixels.
- Out-of-turn drafts/submissions, self-votes, duplicate votes and writes after their server deadline fail atomically; request retries return the original result.
- Focused tests, the full repository suite, typecheck, production build, scoped diff, and real 1280×900/390×844 briefing→four turns→vote→result checks pass with no root overflow or console errors.

## 2. User Experience & Functionality

### User Personas

- **Host**: wants a private, quick social-deduction game with an unambiguous start condition and no manual scorekeeping.
- **Operative**: wants enough visual information to draw one part accurately and a fair private vote after seeing the assembled work.
- **Spy**: wants a vague but non-identifying clue, a real drawing turn and a fair chance to blend in without receiving the answer through the network.
- **Reconnecting participant**: wants their seat, own role, current phase, committed regions and private ballot state restored without replaying the briefing.

### User Stories

#### Story 1: Configure and start Spy

As a Host, I want to select Spy in the existing Party lobby so that exactly four Ready players begin one fair match.

Acceptance criteria:

- Public create and Host lobby settings offer Draw, Recall and Spy.
- Spy has no Recall difficulty. Selecting Spy changes `maxPlayers` to 4; switching to Spy with more than four active seats returns `409 PARTY_SPY_CAPACITY` and does not evict anyone.
- A Spy lobby may wait with 1–3 players, but start requires exactly four active players whose connection state is `connected` and whose Ready acknowledgement matches the latest configuration.
- A semantic mode change resets every Ready acknowledgement in one transaction. Repeating the same configuration or request ID is idempotent and does not reset Ready twice.
- Spy cannot be configured, joined or started after the lobby phase.

#### Story 2: Receive a private briefing

As a participant, I want to learn only my own role and permitted clue so that the deduction remains fair.

Acceptance criteria:

- Every round begins with 900ms `Eyes up`, followed by a 3,500ms briefing.
- An operative receives the frozen full-flag reference during the briefing, without the country name.
- The Spy receives no flag code, country, model version, canonical hash, image, puzzle object or exact template. The Spy sees only one coarse layout family (`bands`, `crosses`, `focus` or `split`) and one colour-count bucket (`two`, `three`, or `four-plus`).
- Every viewer receives only their own `operative | spy` role. No shared player row, event payload or analytics property contains role information.
- Refresh/reconnect after the briefing never replays the reference or clue. A participant who already saw a briefing cannot be made to forget it; this remains a casual trust-based game.

#### Story 3: Draw four regions in order

As a participant, I want one bounded drawing turn and the previously committed regions as context so that the group constructs one flag without simultaneous overwrites.

Acceptance criteria:

- The 900×540 canvas is divided into four immutable rectangles: top-left `(0,0,450,270)`, top-right `(450,0,450,270)`, bottom-left `(0,270,450,270)` and bottom-right `(450,270,450,270)`.
- Each player owns one region per round and receives exactly one 45-second turn. Turn order and region assignment are stored server facts.
- Only the current player receives a submission nonce, can save a draft or can submit. Earlier committed regions are visible; later regions remain blank. Other players see the current drawer and countdown but never the current draft.
- Pointer, Brush, Fill, Eraser and shape writes are clipped to the assigned rectangle. The server stores a complete 900×540 PNG/timeline but every composite/result renderer crops only the assigned rectangle, so pixels outside the region can never alter the assembled flag.
- Early submission locks that player’s region but does not change the next server-authored turn start. A missed turn becomes an explicit blank/timed-out region.
- A reconnect during the viewer’s active turn restores only that viewer’s draft and remaining server time. A reconnect after the turn restores the committed region and cannot reopen editing.

#### Story 4: Vote and score the round

As a participant, I want a private ballot after all four regions so that the group can identify the Spy without seeing other votes first.

Acceptance criteria:

- Voting opens after the fourth turn for 30 seconds. The assembled four-region flag and one labelled region card per player are visible to all remaining participants.
- Every active participant may cast one vote for another player; self-votes, unknown targets, duplicate semantic votes and post-deadline votes are rejected. A request-ID retry restores the original ballot.
- Before result, a viewer sees only whether they have voted and their own selected target. Vote counts, other targets and the Spy identity are absent from JSON/SSE/DOM.
- The Spy is caught when at least two of the three operative ballots target the Spy. Missing operative votes are abstentions. The Spy’s ballot appears in the final tally but cannot make or break the operative majority.
- If caught, all three operatives receive 1 Point. If not caught, the Spy receives 1 Point. Health and score-gap damage are not used in Spy.
- Result reveals the country/reference, Spy identity, all ballots, caught/escaped status, four committed/blank regions, assembled artwork and updated Points.

#### Story 5: Finish a fair match

As a group, I want balanced roles and deterministic standings so that one session has a clear ending.

Acceptance criteria:

- A full match contains exactly four rounds. A secret server permutation assigns each player as Spy once. Region/turn order rotates by round so each player draws each quadrant once.
- Host `advance` creates the next round only from `round-result`; after round four the lobby becomes `completed` without a fifth round.
- Final standings sort by Points descending, successful Spy escapes descending, correct operative ballots descending, then stable join order. The UI labels ties resolved by the stable rule and never invents Health damage.
- Explicit Host close keeps existing semantics. If a non-Host leaves or exceeds the 45-second reconnect grace during a match, their current/future region becomes blank and their vote abstains; the current round completes, then the match ends early with the remaining stored standings because a fixed-four next round is no longer valid.
- A participant with at least one meaningful, validated region in a completed/early-completed match may receive the existing single idempotent `sourceType="party"` Growth request. Role, vote, catching the Spy, winning and number of Points add no steps or probability.

### Non-Goals

- Semantic flag-part segmentation; Increment 45 uses fixed 2×2 geometric regions for every `party-classics-v1` flag.
- Voice/video, free-text chat, reactions, public spectating, public matchmaking, kick/replace-seat controls or audience voting.
- User-selectable Classics/Whole World/Growth Pack/Live Event pools; those belong to Party Flag Pools.
- Public Party Recap cards, public artwork URLs, social discovery, notifications or friend-to-room shortcuts.
- Configurable player count, turn length, briefing length, number of rounds, starting Health or scoring weights.
- AI-generated clues, moderation, scoring or role assignment.
- Production deployment.

## 3. AI System Requirements

Party Spy uses no AI model, generative API, embedding, classifier or probabilistic content service. Flag selection, coarse hint derivation, secret role permutation, region assignment, deadlines, vote outcome and standings are versioned deterministic server rules. Random-looking assignment is derived with the Party HMAC secret and then stored; the browser never chooses or predicts it.

Evaluation strategy:

- Exhaustively test the 89 published `flag-model-v3` flags to ensure the hint allowlist contains only the four layout families and three colour buckets.
- For at least 1,000 generated four-player lobbies, verify each four-round role/region schedule is balanced and contains no duplicate assignment within a round.
- Inspect every Spy/operative/shared projection and SSE payload with forbidden-field tests; any flag/role/ballot leak fails closed.

## 4. Technical Specifications

### Architecture Overview

The existing Next.js Party client continues to fetch one authoritative `PartyLobbyStateResponse`, receive minimal invalidation over SSE and send same-origin JSON mutations. The service layer creates/stores the full Spy round, but `projectPartyState(viewer)` produces role-specific briefing, turn, draft and ballot fields. Memory and Supabase adapters must implement the same transaction, deadline and idempotency behavior.

State sequence:

```text
lobby
  -> prepare (900ms)
  -> briefing (3,500ms)
  -> turn 1 (45s)
  -> turn 2 (45s)
  -> turn 3 (45s)
  -> turn 4 (45s)
  -> voting (30s)
  -> round result
  -> Host advance / completed after round 4
```

All phase boundaries are server timestamps stored when the round is created. Early region submission and early completion of all ballots do not rewrite briefing/turn deadlines; all-ballots-complete may lock the vote result early in the vote transaction. GET and SSE never create a round, role, region, ballot or Growth fact.

### Versioned Constants and Assignment

- Rules version: `party-spy-v1`.
- Mode: `spy`; `recallDifficulty=null`.
- Pool: frozen `party-classics-v1`.
- Capacity: exactly 4 for start and at most 4 for join.
- Match rounds: 4.
- Prepare: 900ms; briefing: 3,500ms; each turn: 45,000ms; voting: 30,000ms.
- Flag selection continues the deterministic Party flag sequence and freezes flag/model/hash.
- `spyPermutation = HMAC-SHA256(VEXLE_PARTY_SECRET, "party-spy-role-v1:lobbyId:createRequestId:sortedPlayerIds")`, converted to a stable Fisher-Yates permutation and stored as one `spy_player_id` per round.
- Region order starts from stable join order and rotates left by `roundIndex - 1`. The player at turn `t` receives region `t`; across four rounds every player receives regions 0–3 exactly once.
- The hint uses the frozen model’s template family and distinct pattern colour count bucket only. Fixed-symbol colours, country, exact template label/ID, region count and emblem presence are not included.

### API and Viewer Projection

Existing create/configure bodies extend `mode` to `draw | recall | spy`:

- Create: `{displayName, requestId, mode?, recallDifficulty?}`. Difficulty is accepted only for Recall.
- Configure: `{action:"configure", requestId, mode, recallDifficulty?}`. Spy rejects difficulty and rejects conversion with more than four active seats.
- Invite preview exposes `mode:"Spy"`, `playerCount`, `maxPlayers:4` and availability; it exposes no role/round/flag.

Existing draft and submit endpoints remain versioned by the lobby mode:

- Spy draft accepts the existing bounded drawing/timeline shape but only for the viewer’s active turn/region and nonce root.
- Spy submit accepts the existing drawing/timeline/request/nonce shape, clips logical ownership to the assigned region and creates one immutable `party_spy_regions` row.
- `POST /api/v1/party/lobbies/:lobbyId/rounds/:roundId/votes` accepts strict `{targetPlayerId, requestId}` with same-origin, JSON content type, UUID request and a 512-byte limit.

Spy `PartyRoundView` uses a discriminated `spy` payload. Shared fields include phase, briefing/turn/voting timestamps, current turn, committed/blank region summaries and assembled-region inputs. Viewer-private fields include only:

- `viewerRole: "operative" | "spy"`;
- operative `briefingTarget` only during briefing, or Spy `hint` only during briefing;
- the viewer’s assigned region/turn and submission nonce/draft only during their active turn;
- the viewer’s own ballot state during voting.

Result fields add the revealed Spy, country/reference, every ballot, caught status and tie-break counters. Outside result, no player row or round payload contains another role or ballot.

SSE remains invalidation-only. New safe event types are `spy.briefing`, `spy.turn`, `spy.region.locked`, `spy.voting`, `spy.vote.received` and `spy.result`; payloads may contain round/turn/region index, deadline or submitted count, but never flag code/model/hash, role, Spy ID, target voter/target pair, nonce, drawing or hint.

### Data Model and Migration

Create separate migration `202607190003_party_spy.sql` after Draw and Recall:

- Extend lobby rules/mode checks for `party-spy-v1` / `spy`; Spy requires null difficulty, `max_players=4`, `max_rounds=4`.
- Extend rounds with nullable Spy briefing/voting timestamps and confidential `spy_player_id`, constrained null for Draw/Recall and complete for Spy.
- Add `party_spy_regions(round_id, player_id, turn_index, region_index, starts_at, locks_at, request_id, drawing_png_base64, drawing_timeline, submitted_at, timed_out_at)` with one player/turn/region per round and immutable submitted payload.
- Add `party_spy_votes(round_id, voter_player_id, target_player_id, request_id, created_at)` with one voter per round, no self target and immutable semantic retry.
- Add result counters either to the existing player row (`spy_escapes`, `correct_spy_votes`) or a bounded per-round result table; do not overload Draw `last_round_score`.
- Replace create/mutate/state/draft/submit/export/merge/delete RPC projections atomically. Existing Draw/Recall rows, request digests, receipts, events, results and invite reconstruction remain byte/semantic compatible.
- RLS is enabled on all new tables. `public`, `anon` and `authenticated` have no table or RPC privileges; only explicit business RPCs are granted to `service_role`.
- Account export includes only the viewer’s mode, role outcome per completed round, Points/tie counters and timestamps. It omits selected flag, other roles, ballots, drawings, lobby/player/round IDs, token/code/digests and event payloads.
- Merge canonicalizes the viewer’s seat without merging two seats in the same lobby; self-collision follows the existing Party close/fail-closed rule. Delete removes the viewer’s unrevealed draft/ballot and anonymizes or removes owned regions under the existing retention contract.

### Security and Privacy

- The Spy projection must not call or serialize the general Party puzzle projector before result. A shared browser bundle may contain the public catalog, but it cannot identify the selected flag without a leaked flag code/model/hash.
- Operative briefing reference is returned only in its server window. Refresh after the window receives neither reference nor exact hint.
- Other-player region drafts and every ballot remain server-private. Committed regions are participant-visible only after their turn locks; public preview/document never returns them.
- The private token page remains `noindex, nofollow, noarchive, nosnippet`, no canonical, no analytics and absent from sitemap. JSON/API responses stay `private, no-store`, Cookie-varying and `no-referrer`.
- Request/semantic idempotency, lobby/player authorization, body limits, rate limits, deadline checks and stored rule revision checks apply before every write.
- Role secrecy is enforced by response allowlists and network-payload tests, not by CSS hiding.

### Growth and Zero-Commercial Boundary

- Creating/configuring/joining a Spy room, receiving a role, viewing a briefing, saving/submitting a region, voting, catching/escaping, winning, result viewing, copying or sharing the private invite produces no direct reward.
- A completed match reuses the single existing Party completion source. A participant needs at least one meaningful server-validated region; mode, role, Points, vote correctness and result do not change requested steps, CSPRNG probability, guarantee progress, candidate count or winner odds.
- Spy adds no price, ad, subscription, paid role, virtual currency, bonus, multiplier, invite credit, winner boost or separate entitlement ledger.

### UI and Accessibility

- `/party` uses one three-option daisyUI Join for Draw/Recall/Spy. Spy copy states “Exactly 4 players · one secret role · four drawing regions”. Recall difficulty disappears for Draw/Spy.
- Lobby uses the existing Cards and Alert pattern. Spy capacity/start requirements are textual and announced when configuration resets Ready.
- Briefing uses one focused status heading. Operatives see the full reference; the Spy sees a neutral clue card. No disabled drawing canvas is mounted behind briefing.
- Drawing uses the existing drawing desk and tools with a visible 2×2 overlay, active-region outline, region name and current drawer. Non-current viewers receive a waiting card instead of a disabled canvas.
- Voting uses labelled 44px radio-card buttons and one explicit `Lock my vote`; selecting alone is read-only. Result uses desktop Table/mobile List for ballots and standings.
- Colour is never the only role/turn/result signal. Screen readers receive one phase announcement per boundary, not countdown ticks. Reduced motion removes decoration without changing deadlines.
- At 390px, scoreboard, composite, four region cards, candidate list and result stack to one column; root/main do not horizontally overflow. Long names wrap. All mode, Ready, drawing, vote and advance actions are at least 44px.

### Validation Gates

- Unit: mode/rules normalization, capacity, four-round secret permutation, region rotation, timeline boundaries, hint allowlist, majority outcome and final tie-break order.
- Service/Memory: configure rejection with five seats; exactly-four start; viewer-specific operative/Spy briefing; no refresh replay; all four turns/drafts/submits/timeouts; prior-region visibility; vote privacy/idempotency/self rejection/deadline; caught/escape Points; four-round balance; early completion; Growth once; reconnect/leave/close; merge/export/delete.
- Migration: compatible Draw/Recall rows and digests; matched mode/rules/capacity/round counts; role/region/vote constraints; receipts/events; service-role-only ACL/RLS; account lifecycle and no browser grants.
- API: strict create/configure/vote bodies, same-origin/content type/byte limits, Host/lobby/participant authorization, public preview invariance, private cache headers and SSE payload forbidden-field scans.
- UI: three-mode selector, Host/non-Host Spy lobby, capacity/Ready notices, prepare/briefing role variants, four sequential region states, clipped tools, waiting, private vote, result/standings, keyboard/focus/live status and no token/role in analytics/sitemap.
- Local release: focused tests, full tests, typecheck, production build, scoped `git diff --check`, and real 1280×900/390×844 four-participant briefing→four turns→vote→result with no root overflow, undersized primary controls or console warning/error.
- Separate production gates: real Supabase `202607190001`→`202607190002`→`202607190003` migration/rollback; two-connection configure/start/turn/submit/vote races; multi-instance clock/SSE ordering; 1,000-room load; production secret; HTTP/SEO smoke; explicit deploy approval.

## 5. Risks & Roadmap

### Phased Rollout

- **Increment 45 local**: fixed-four lobby, balanced four-round roles/regions, coarse hints, sequential clipped drawing, private voting, Points, reconnect, tests and browser QA.
- **Staging gate**: real SQL compile/rollback, RLS/RPC inspection, concurrency, multi-instance timing and load.
- **Later Party increments**: selectable Flag Pools, public/private Party Recap assets, policy-gated artwork sharing, friend notifications and optional spectating/chat.

### Technical Risks

- **Role leak through shared projector**: use a discriminated Spy projector that never constructs the general puzzle for a Spy viewer before result; scan serialized payloads for flag/role fields.
- **Out-of-region pixels**: clip pointer/tools in the client and crop the assigned rectangle in every composite/result renderer; never trust or display the rest of the submitted PNG.
- **Sequential wait feels long**: fixed 45-second turns keep total active drawing under three minutes; future timer configuration is versioned out of Increment 45.
- **Disconnect breaks fixed-four fairness**: preserve the seat through the current round, use blank/abstain for missed windows, then end the match early instead of silently replacing a role.
- **Vote races or premature reveal**: one transactional ballot per voter, result only after all eligible votes or deadline, and response allowlists before result.
- **Secret rotation after key change**: every round stores its assigned Spy/regions; existing rooms never recompute from a new secret and fail closed if their stored revision is incomplete.
