# Party Draw Battle — Increment 43 Authoritative Specification

Status: authoritative for local implementation. This document resolves earlier 5/6-player wording and supersedes generic Party assumptions only for Draw Battle. Party Recall, Spy, additional Flag Pools, shareable Party Recap assets, public spectating, free-text chat, notifications and production deployment remain separate increments.

## 1. Product contract

- Rules version is `party-draw-v1`.
- A room contains one Host plus at most five friends: six players total.
- Two through six active players may start. Every active player must explicitly acknowledge the artwork notice and mark Ready before the Host can start.
- New rooms use the immutable `party-classics-v1` pool, the 16 published Daily v1 flags, and lock its content version for the match. Additional room-selectable pools belong to the Flag Pools increment.
- Every player starts with 100 Health and 0 Points. A match has at most 10 rounds.
- Every active, non-eliminated player draws the same server-selected flag during a 90-second server window. The correct reference and every other drawing/score remain hidden until the round locks.
- Server scoring uses the frozen flag/model/hash and current `spatial-colour-v4` algorithm. The client never submits a score, damage, placement, Health, Points or winner.
- Highest score in a round receives 1 Point. Every other submitted or timed-out player loses `highest score - own score` Health. Tied highest scores each receive 1 Point and take no damage.
- Health is clamped to 0. A player at 0 is eliminated and cannot enter later rounds.
- A match ends when one player remains, all remaining players are tied at 0 Health, or round 10 resolves. Final order is Points, Health, last-round score, then stable join order. If one survivor remains, that player is the winner regardless of the earlier ordering fields.
- A round locks when all eligible players have submitted or its server deadline passes. A missing submission scores 0 and has no stored drawing.
- The Host explicitly advances from a round result. GET, SSE reconnect and refresh never create a round, submit, score, advance or grant Growth.

## 2. Identity, names and room capabilities

- A user may open `/party/` without a session. Explicit Create or Join may create the normal HttpOnly anonymous session; preview GET never does.
- A room display name is 3–20 visible characters, normalized for whitespace, checked with the shared public-name moderation/reserved/contact-like rules and unique case-insensitively inside that room. It does not publish the player to global Ranking or create an account/profile.
- Create requires `{displayName, requestId}`. Join by short code or invite requires `{displayName, requestId}`. Repeating the same request ID returns the same player/lobby; using it for another semantic request conflicts.
- Every room has:
  - a 43-character high-entropy invite capability used only in `/party/:token`;
  - an eight-character Crockford-style short code for manual entry;
  - only separate domain SHA-256 digests stored in the database.
- Tokens/codes are deterministically reconstructable from lobby ID + create request ID + `VEXLE_PARTY_SECRET`; a changed or missing production secret fails closed.
- Short-code join is rate-limited atomically per session and rolling window. Invalid/expired/full codes return the same generic availability error and never reveal which condition matched.
- Rooms expire after two hours in Lobby or 30 minutes after match completion. Expiry is a server projection and closes future joins/mutations.

## 3. Lobby and Host controls

- Lobby states are `lobby`, `round-active`, `round-result`, `completed`, `closed`.
- Public invite preview shows only generic H1, Host display name, current player count, maximum six, and availability. It never includes lobby ID, player ID, code digest, invite digest, session or account data.
- A joined player sees the short code/invite URL, player list, Host badge, Ready/connected state, artwork notice and structured actions.
- Ready is explicit and reversible only while the lobby is waiting. It acknowledges: “Round results may show your drawing to the room; Party drawings do not enter Gallery or public sharing automatically.”
- Only the Host may start, advance or close. The Host cannot start with fewer than two active players, an unready player, or more than six players.
- A player may explicitly leave. Leaving in Lobby removes the seat. Leaving during a match sets Health to 0, records elimination and retains already revealed round facts; private drafts and unrevealed submissions are deleted.
- If the Host leaves or their data is deleted, the room closes. Host transfer is not implicit.

## 4. Server time, connection and reconnect

- Heartbeat interval is 5 seconds. A player is `connected` for 15 seconds after last server-observed activity, `reconnecting` through 45 seconds, then `disconnected`.
- During an active round, a player whose reconnect grace expires is eliminated at the next authoritative mutation/projection. Refresh or reconnect inside the grace restores the same player, Health, Points, active round, deadline and private draft.
- Refresh uses the existing HttpOnly session and lobby capability/authorized lobby ID. It never creates a second player seat.
- A private draft contains only the viewer’s current PNG snapshot and bounded drawing timeline. It is replaced, not appended, and limited to 3 MiB decoded PNG plus the existing timeline limits.
- Draft save is debounced client-side and idempotent server-side. Drafts are invisible to every other player and removed after round resolution, leaving or deletion.
- Reconnecting after the round locked restores the round result, not an editable canvas.

## 5. Realtime transport and ordering

- Client mutations use same-origin JSON HTTP with UUID request IDs. Server-to-client state invalidation uses `GET /api/v1/party/lobbies/:lobbyId/events` as `text/event-stream`.
- Every stored event has `eventId`, `lobbyId`, strictly increasing `serverSequence`, `serverTime`, `type` and a minimal non-secret payload.
- The event stream resumes from `Last-Event-ID` or `after`, returns ordered events, sends a keepalive and reconnect hint, and closes periodically so platform resources are bounded. The browser reconnects automatically.
- Events are notifications, never the sole fact source. On any later sequence the client refetches the private authoritative state and ignores duplicate/out-of-order sequences.
- Increment 43 emits the applicable subset: `lobby.state`, `lobby.player.joined`, `lobby.player.left`, `lobby.player.ready`, `round.prepare`, `round.start`, `round.lock`, `round.result`, `player.connection.changed`, `player.reconnected`, `match.result`, `lobby.closed`.
- Event payloads never contain drawings, scores before lock, submission nonce, invite token/code, internal session IDs or Growth facts.

## 6. Submission and integrity

- Active round state returns flag country/code, frozen model version/hash, algorithm version, starts/locks timestamps and a viewer-specific HMAC submission nonce. The nonce is never stored in plaintext.
- Submit accepts only `{roundId, requestId, submissionNonce, drawingDataUrl, drawingTimeline}` before `locksAt` from an alive eligible player.
- The server validates lobby/round/player binding, nonce digest, current published frozen model, PNG size/shape and the existing meaningful timeline/time rules before calling scoring.
- Result + submission + score + lock/finalization are atomic. Same request ID is idempotent; a different second submission is rejected.
- Round result exposes integer score, damage, placement, Points/Health after the round and submitted drawings only after lock. A missing submission is explicit and has no fabricated drawing.
- Party drawings/results never enter generic `results`, Stats, Ranking, Streak, percentile, World Map, Gallery, Pack progress, Sticker, Trophy, Challenge, Share or Replay.

## 7. Growth and zero-commercial boundary

- Create, preview, join, ready, heartbeat, reconnect, draft, start, waiting, round submit itself, round result, advance, copy, share, leave and close do not award anything.
- When the match reaches `completed`, each non-risk-rejected participant with at least one meaningful server-scored submission receives exactly one idempotent `sourceType="party"` Growth request under the existing shared Practice/Pack/Challenge/Party daily cap. Source key is private and player-specific.
- Match completion does not grant a bonus, multiplier, guaranteed Pack, currency, referral credit or winner-only advantage. Winning and number of invited players do not change odds.
- Growth remains the existing `growth-v2` server CSPRNG/12-step guarantee system; Party adds a valid-play source, not a second reward system.

## 8. Account lifecycle and retention

- Canonical account merge moves Party player ownership, drafts, submissions, receipts and Growth source ownership to the destination. Duplicate seats in one lobby collapse deterministically to the earlier joined seat; the duplicate becomes left/eliminated and its unrevealed private data is removed.
- Account export contains only the viewer’s own minimal match facts: rules version, role, status, round count, final Points/Health, created/completed times. It contains no lobby/player/round/submission IDs, token/code/digests, other names, other drawings or event payloads.
- Deleting an anonymous session or account removes its private drafts and drawings. A deleted Host closes the room; a deleted non-Host leaves/eliminates. Other players’ own data is not deleted.
- Completed room metadata and revealed score rows may be retained for 30 days for reconnect/result review, then deleted. Raw Party drawings have the same 30-day maximum and are never public by default.

## 9. API and page contracts

- `GET /party/`: public, indexable, Cookie-invariant product shell with one H1, create/join forms and no private state in SSR/RSC.
- `GET /party/:token`: force-dynamic generic invite shell, `noindex, nofollow, noarchive, nosnippet`, no canonical, no sitemap/analytics, no viewer/session lookup in document rendering.
- `POST /api/v1/party/lobbies`: explicit create; may attach a new session cookie.
- `POST /api/v1/party/lobbies/join`: explicit short-code join; may attach a new session cookie.
- `GET /api/v1/party/invites/:token`: Cookie-invariant no-store preview.
- `POST /api/v1/party/invites/:token/join`: explicit invite join; may attach a new session cookie.
- `GET /api/v1/party/lobbies/:lobbyId`: participant-only state; never creates a session.
- `PATCH /api/v1/party/lobbies/:lobbyId`: strict actions `ready`, `start`, `advance`, `heartbeat`, `leave`, `close`.
- `PUT /api/v1/party/lobbies/:lobbyId/draft`: replace viewer private draft.
- `POST /api/v1/party/lobbies/:lobbyId/rounds/:roundId/submit`: atomic authoritative submission.
- `GET /api/v1/party/lobbies/:lobbyId/events`: participant-only ordered SSE.
- Mutations require full same-origin, JSON content type, bounded bodies and stable errors. Private success/error responses use `private, no-store`, `Vary: Cookie`, `no-referrer`; capability responses also set X-Robots-Tag.

## 10. UI and accessibility

- `/party/` supports Create Room and Join by Code without hiding the privacy/zero-reward explanation.
- Lobby uses player Cards/List, Ready controls, artwork notice, invite/code copy/share and Host start/close controls.
- Active match uses a server countdown, Health/Points player strip, one shared drawing workspace and explicit Submit. Timer color is not the only urgency signal.
- Round result shows ranked cards with actual submitted drawing thumbnails, score, damage and current Health/Points, then Host-only Next Round or final result.
- Completed match shows a non-shareable local podium/standings summary. Shareable recap/card belongs to the Party Recap increment.
- Desktop may use a compact scoreboard Table; mobile uses a single-column List. Controls are at least 44px, long names wrap, code input does not force horizontal overflow and dialogs use native focus behavior.
- Connection, Ready, eliminated and winner states have text labels, not color alone. Reduced motion does not change competitive deadlines.

## 11. Validation gates

- Unit: name/code/token, deterministic pool, damage/ties/order, max rounds, connection windows, nonce and event ordering.
- Service/Memory: create/join 2–6, duplicate/rate limit/full, ready/start, same flag, private drafts, hidden pre-lock facts, submit/idempotence, timeout, damage/elimination, survivor/round-cap completion, reconnect, leave/close, Growth exactly once, merge/export/delete.
- Migration: digest-only, RLS/service-role-only, capacity, receipts, events, sequence, nonce, score constraints, lifecycle triggers and one transaction.
- API: explicit session creation only on create/join, preview Cookie invariance, private headers, same-origin, size/strict JSON, participant authorization, capability noindex and SSE resume semantics.
- UI: indexable `/party/`, private `/party/:token`, lobby/active/result/completed states, Table/List breakpoints, 44px actions, focus/status text and no token in analytics/sitemap.
- Local release: focused tests, full tests, typecheck, production build and `git diff --check`.
- Separate production gates: real Supabase migration/rollback and two-connection concurrency, multi-instance ordered SSE/load test, Redis/queue decision, 1,000-room load, real 1280×900/390×844 browser reconnect/overflow/console, production secrets, HTTP/SEO smoke and explicit deploy approval.
