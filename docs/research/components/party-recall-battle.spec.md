# Party Recall Battle — Increment 44 Authoritative Specification

Status: authoritative for local implementation. This specification extends Increment 43 without changing completed Draw Battle semantics. The public competitor flow observed on 2026-07-19 uses a synchronized flag flash followed by the ordinary drawing canvas; therefore this document supersedes earlier generic PRD wording that described Party Recall as the single-player structure-and-region Recall flow. Party Spy, selectable Flag Pools, configurable round timers/starting Health, Party Recap assets, public spectating, chat, notifications and production deployment remain separate increments.

## 1. Product contract

- Recall rules version is `party-recall-v1`; existing Draw rooms remain `party-draw-v1`.
- A Party lobby has an immutable capability and membership but a Host-configurable pre-match mode: `draw` or `recall`. New create requests may choose the initial mode; omitted mode remains Draw for backward compatibility.
- Recall difficulty is `easy`, `medium` or `hard`, defaulting to `medium`. Difficulty controls the synchronized visible flash only: 3,500ms, 2,500ms or 1,500ms. Increment 44 continues using the frozen `party-classics-v1` pool; complexity-specific and user-selectable pools belong to the Flag Pools increment.
- Mode/difficulty may change only while the room is in `lobby`. A semantic configuration change atomically clears every player’s Ready acknowledgement, increments the server sequence and emits a minimal state event. Repeating the same request ID is idempotent; a no-op configuration does not clear Ready.
- Recall Battle keeps Draw Battle’s two-to-six players, 100 starting Health, zero starting Points, maximum ten rounds, 90-second answer window, score-gap damage, tied high-score Points, elimination and final ordering.
- A Recall round briefly shows the same server-selected flag to all eligible viewers at the same server times, hides it, then opens the existing drawing workspace. The country name may remain visible; the correct flag image cannot reappear before lock.
- Submitted drawings are scored from 0–100 by the frozen flag/model/hash and `spatial-colour-v4`. Party Recall does not call the single-player `recall-v1` structure/template/region/multiplier pipeline and does not produce 0–450 Recall points, Recall Rank, Recall Streak or Recall Stats.
- The highest drawing score receives 1 Point. Every other submitted or timed-out player loses `highest score - own score` Health. Missing submissions score 0 and store no drawing. All Draw Battle match-end rules remain unchanged.

## 2. Server timeline and synchronized flash

- Host `start` or `advance` creates exactly one new round and freezes one flag/model/hash.
- Recall round timestamps are server-authored:
  - `preparedAt = mutation time`;
  - `flashStartsAt = preparedAt + 900ms` for an accessible “Eyes up” phase;
  - `flashEndsAt = flashStartsAt + difficulty flash duration`;
  - `startsAt = flashEndsAt` for the drawing/response window;
  - `locksAt = startsAt + 90,000ms`.
- Before `flashStartsAt`, eligible viewers see the country and “Eyes up”, not the flag image or drawing tools.
- From `flashStartsAt` inclusive to `flashEndsAt` exclusive, eligible viewers see the correct flag image, country, explicit “Memorize it” text and a server-derived countdown. Drawing tools and submission remain unavailable.
- At `flashEndsAt`, the correct image is removed from the rendered DOM and the ordinary Party drawing workspace opens. Refresh/reconnect during drawing never replays the flash.
- Players already received enough public catalog data to render the flash, so Increment 44 does not make an impossible anti-devtools claim. The server and UI prevent ordinary replay and do not add a reference action, but Party Recall remains a casual trust-based mode rather than a cheat-proof competition.
- A player already eliminated before a later round begins receives textual round progress and no `flashTarget`; a player who saw an earlier flash cannot be made to forget it.
- The browser derives phase from `serverNow` plus monotonic elapsed time. Device wall-clock changes cannot extend or replay the flash or submission deadline.
- GET/SSE/heartbeat cannot create a flash, move a timestamp, replay a flash, submit, lock, advance or award Growth.

## 3. State and privacy projections

- `PartyLobbyStateResponse.rulesVersion` and `lobby.mode` discriminate Draw and Recall. Recall lobbies expose `recallDifficulty`; Draw lobbies expose `null`.
- Active Recall `PartyRoundView` exposes nullable `flashStartsAt`/`flashEndsAt` and a viewer-filtered `flashTarget` only while that viewer is active, eligible and server time is inside the flash window.
- `flashTarget` contains the already-frozen flag code/model/hash needed for the explicit flash view. It is `null` outside that window and for players eliminated before the round.
- The regular puzzle definition remains available to an eligible drawing client so refresh after the flash can restore the same workspace without replaying the visual reference. UI code must not render that definition as a correct reference before lock. Result projections may render the reference for all remaining room participants.
- Before lock, other-player drawings, scores, templates, colors and submission details remain hidden exactly as in Draw Battle. Viewer drafts remain owner-only.
- Locked results may expose the flag code/reference, drawings, integer scores, damage, placements and updated Health/Points to room participants.
- SSE payloads contain mode/difficulty and phase invalidation only; they never contain a correct flag code, flash target, drawing, score, nonce, capability or Growth fact.

## 4. Lobby and API contract

- Create body becomes `{displayName, requestId, mode?, recallDifficulty?}`. `mode` defaults to `draw`; `recallDifficulty` is accepted only for `recall` and defaults to `medium`.
- `PATCH /api/v1/party/lobbies/:lobbyId` adds strict action `configure` with `{requestId, mode, recallDifficulty?}`. Only the Host may call it in `lobby` state.
- Configure rejects extra fields, unsupported values and Recall difficulty on Draw mode. Existing `ready/start/advance/heartbeat/leave/close` shapes remain strict.
- Invite preview exposes only generic host/count/capacity/availability plus `mode: "Draw Battle" | "Recall Battle"` and Recall difficulty when applicable. It remains Cookie-invariant, no-store and session-free.
- Join APIs do not accept a mode or difficulty. A joiner accepts the room’s current public configuration and must acknowledge Ready after the latest configuration revision.
- Existing Party JSON/SSE caching, same-origin, body limit, stable error, participant authorization, no-referrer and capability noindex contracts remain unchanged.

## 5. Data and migration

- `party_lobbies.rules_version` accepts only `party-draw-v1` or `party-recall-v1`; `mode` accepts only `draw` or `recall` and must match rules version.
- Add nullable `recall_difficulty` constrained to `easy|medium|hard`, required only for Recall.
- Add nullable `flash_starts_at` and `flash_ends_at` to `party_rounds`. Both must be null for Draw; both must be present and ordered before `starts_at` for Recall.
- Existing Draw rows are backfilled/retained as `party-draw-v1`, `draw`, null difficulty and null flash timestamps without changing IDs, digests, receipts, events or results.
- Migration `202607190002_party_recall_battle.sql` must replace, not weaken, the prior literal checks; preserve RLS/service-role-only ACL; update create/mutate/state RPC projections atomically; and stay compatible with an application rollout that can still read Draw rows.
- Account merge, export, deletion, room expiry, 30-day retention and Host deletion behavior apply identically. Minimal export adds only `mode` and Recall difficulty; it still omits other names, drawings, scores and identifiers.

## 6. Growth and zero-commercial boundary

- Changing mode/difficulty, viewing a flash, waiting for a flash, reconnecting, drawing, submitting, result viewing, winning, copying or sharing the private invite awards nothing.
- Completed Recall Battle reuses the single existing Party completion award: each compliant participant with at least one meaningful server-scored drawing receives exactly one idempotent `sourceType="party"` Growth request under the existing shared cap.
- Mode and difficulty do not change requested steps, probability, guarantee progress, Pack candidates or winner odds. Recall adds no multiplier, bonus, currency, paid configuration, invite credit or separate entitlement ledger.

## 7. UI and accessibility

- Public create UI offers Draw Battle and Recall Battle with short, non-commercial explanations. Selecting Recall reveals Easy/Medium/Hard; selecting Draw removes that field.
- Joined lobby shows one shared mode card. Host may change mode/difficulty before start; non-Hosts see the current locked controls as text. A change announces that Ready states were reset.
- Recall lobby Ready notice explicitly says the flag will flash once and cannot be replayed after it disappears.
- Recall active UI has four textual states: preparing, memorizing, drawing and locked/waiting. Timer color is never the only signal.
- During flash, focus stays on a status heading and no disabled canvas is mounted behind it. When drawing opens, focus moves once to the drawing heading without stealing focus after user interaction.
- Reduced motion removes decorative transitions but never changes server phase times. Screen readers receive one announcement at flash start and one at drawing start, not a 250ms countdown stream.
- Desktop/mobile scoreboard, drawing workspace, result Table/List and completed standings reuse Increment 43. Controls remain at least 44px, long names wrap and 390px has no root/main horizontal overflow.

## 8. Validation gates

- Unit: mode/difficulty normalization, default compatibility, flash durations/timeline, deterministic flag, phase/viewer target projection and unchanged 0–100 damage/ties/order.
- Service/Memory: Draw regression; Recall create/configure/reset Ready/join/start; same timestamps/flag for all eligible viewers; eliminated target isolation; refresh during prepare/flash/drawing/result; no flash replay; hidden pre-lock facts; submit/timeout/damage/elimination/advance/completion; Growth once; merge/export/delete.
- Migration: compatible Draw rows, matched rules/mode/difficulty, flash timestamp checks, service-role-only ACL/RLS, configure receipt and atomic sequence/event behavior.
- API: strict create/configure bodies, Host-only/lobby-only config, preview Cookie invariance, private headers, same-origin, participant authorization and SSE ordering without flag leakage.
- UI: public mode selector, Host/non-Host lobby controls, Ready reset notice, four Recall phases, no reference after flash, existing result/completed breakpoints, 44px actions, focus/status text, no token in analytics/sitemap.
- Local release: focused tests, full tests, typecheck, production build, `git diff --check`, and real 1280×900/390×844 prepare→flash→draw→result checks with no overflow or console errors.
- Separate production gates: real Supabase `202607190001` then `202607190002` migration/rollback and two-connection configuration/start races; multi-instance synchronized phase/SSE tests; 1,000-room load; production secret; HTTP/SEO smoke; explicit deploy approval.

## 9. Explicit non-goals

- Party Spy, four-region drawing, secret roles, hints and voting.
- Classics/Whole World/Growth Pack/Live Event selection or host access inheritance.
- Configurable 30/45/70/90-second rounds or 50/100/200 starting Health.
- Single-player structured Recall template selection, region painter, 0–450 totals, Recall Rank/Streak/Stats/Ranking or Recall Share Center.
- Public Party Recap/card, public opponent artwork, spectator links, chat, reactions, friend notification or discovery/indexing.
- Commercial rewards, purchases, advertisements, subscriptions, boosts, winner bonuses or invite incentives.
- Production deployment.
