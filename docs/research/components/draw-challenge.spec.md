# Async Same-Flag Draw Challenge Specification

## Scope

- Increment 34 adds one private, asynchronous, one-versus-one Draw Challenge. A completed Daily or Practice Draw result can create a seven-day invite; the first different canonical owner to accept completes the same flag and then both participants can compare.
- This is the documented Phase 4 Challenge loop, not Party. It has no room presence, realtime clock, health, chat, audience, League, friend graph or notification system.
- Challenge reuses the existing freehand `FlagGame`, Drawing Canvas, Drawing Tools, timeline validation, server scoring, Grade rules, anonymous canonical owner and `growth-v2` ledger. It must not ship a reduced or duplicated drawing surface.
- Recall, Build, Pack and Archive Challenge creation are explicit non-goals for this increment. Challenge results do not enter Draw Stats, Daily Ranking, percentile, Streak, World Map, Gallery, Pack progress, Sticker or Trophy.

## Authoritative model and lifecycle

- Rules version is `draw-challenge-v1`. The server stores the source flag code, `flagModelVersion`, `canonicalAssetHash`, scoring algorithm version and Grade configuration version at creation.
- Creation is allowed only for a completed Daily or Practice result owned by the current canonical owner, with a resolvable model pair, the current executable scoring version and a publication-eligible flag.
- A Challenge uses an opaque capability token with at least 256 bits of server-derived entropy. The URL contains no owner, result, flag, score, date or nickname. The database stores only a domain-separated token digest.
- Creation accepts a UUID `requestId`. The token is deterministically derived from the random Challenge UUID, request ID and a dedicated server secret, so retrying the same owner/request pair returns the same link while the database still stores no bearer secret.
- The default acceptance/completion TTL is seven days. Only unfinished `open`/`accepted` invitations project as `expired`; a `completed` comparison is not removed by invite TTL and remains recoverable by its two participants while the frozen revision is still resolvable and publication-eligible. Account/source deletion, explicit cancellation or a later compliance/revision gate can close it. Stored states are `open`, `accepted`, `completed` and `cancelled`; `expired` is a server-time projection and never depends on the client clock.
- The first non-creator canonical owner to accept owns the only opponent seat. Repeated acceptance by that owner restores it; another owner receives a stable claimed response. The creator and any session resolving to the creator can never accept.
- Submission uses a UUID `submissionRequestId`. A completed entry is immutable: every retry returns the first result, and a different payload cannot rescore or replace it.

## Current Daily fairness branch

- When the source is the currently active UTC Daily, opening the invite does not reveal the country, flag code, model payload, creator score, Grade, drawing or correct reference.
- Accepting reserves the opponent seat. If that owner already has the canonical Daily result for the source date, an explicit `Use my saved Daily result` action atomically binds it; opening the link never binds or exposes it automatically.
- If that owner has not completed Daily, the Challenge page runs the existing unique Daily flow. It must not create an independent second attempt. A successfully saved Daily result is then attached to the reserved entry and keeps its normal Daily Growth, Stats, Ranking and Streak semantics; Challenge adds no second Growth event.
- If the UTC reset occurs before the Daily submission is saved, the stale Daily cannot enter the old Daily cohort. The canvas is preserved and the user must explicitly confirm `Submit as challenge only`; the saved mode is then `challenge` and uses independent Challenge Growth rules.
- After the source UTC day, an owner with a matching historical canonical Daily still binds that result. Otherwise the accepted opponent receives an independent Challenge Draw using the frozen model.
- Before the source Daily reset, only the two canonical participants can read the completed comparison. A third token holder never receives the comparison, either before or after reset.

## Independent Challenge Draw

- Independent entries use `mode="challenge"`; they must never masquerade as Practice. All existing Stats, Gallery, Map, Ranking, Pack, Archive and generic result-share projections explicitly exclude this mode.
- The challenge submission endpoint validates the accepted canonical owner, TTL, frozen model pair, executable algorithm, PNG limits and `drawing-timeline-v1`, then scores the frozen flag on the server.
- The accepted client resolves the exact returned model/hash pair before enabling the Canvas. Compare uses a participant-only server-rendered raster from the same resolved model used by scoring, so the response does not need to expose the internal canonical hash.
- Result insertion, entry binding and Challenge completion are one atomic database operation. A failed or losing race must not leave an orphan result, Gallery item, Stats row or Growth source.
- Creator and opponent scores are compared as integers under the same frozen algorithm. A higher score wins; equal scores are a tie. Completion time and Grade never break a tie.
- The comparison contains only the two submitted drawings, score, Grade, outcome text, the correct reference and safe timestamps. It contains no session/account ID, result ID, token digest, timeline, internal asset hash or Growth state for the other participant.

## Growth, entitlement and zero-commercialization rules

- Create, open, accept, bind, refresh, wait, compare, copy, system share, cancel and expiry produce zero Growth, probability, guarantee, Archive Key, claim, access grant, Sticker, Trophy or ranking-consent writes.
- Binding an existing Daily result produces zero Challenge Growth because the Daily result already owns its authoritative Growth source.
- One genuinely independent, completed Challenge Draw may request one Practice-family Growth step through `sourceType="challenge"`, subject to the shared Practice/Pack/Challenge/Party daily cap and the same meaningful-interaction/time checks as other Draw modes. The time gate requires both a valid client timeline and at least 750 ms between server-recorded acceptance and result creation; an impossible timeline/server-time relationship is risk-rejected.
- The Growth idempotency key is bound to the immutable Challenge entry, not the bearer token or a client-supplied result ID. A retry can repair a missing post-commit Growth projection but cannot award twice.
- Challenge completion is play, not payment. Links, invitations, comparison and sharing never improve unlock probability or become a condition for receiving an entitlement.
- If account merge resolves creator and opponent to the same canonical owner, the Challenge becomes `void_self_merge`; its Challenge Growth source is excluded from the merged ledger. Existing normal Daily Growth remains untouched.

## Privacy, account and deletion lifecycle

- Challenge responses are discriminated projections. `open` and `accepted` responses never serialize creator score, Grade, drawing, timeline or correct reference; hiding complete objects with CSS is forbidden.
- A completed comparison is visible only when the current canonical owner is the creator or opponent. Other token holders receive a closed state without participant content.
- Every Challenge JSON API response, including every success and error branch for create, open, accept, entry submission and result recovery, uses `Cache-Control: private, no-store`, appends `Cookie` to `Vary` without discarding an existing member, and sends `Referrer-Policy: no-referrer`. Mutations require complete same-origin validation.
- The `/challenge/[token]/` document response is a completely cookie-invariant Next.js 16 App Router loading shell. It performs no server-side viewer/session resolution and serializes no Challenge state, prompt, puzzle, participant, score, drawing, reference or error projection. `ChallengeExperience` obtains every viewer-dependent projection client-side from the JSON API after hydration.
- The HTML shell uses `Cache-Control: private, no-store` and `Referrer-Policy: no-referrer`, but does not add `Cookie` to `Vary`: it preserves Next 16's framework-generated RSC/router negotiation members (`RSC`, `Next-Router-State-Tree`, `Next-Router-Prefetch`, `Next-Router-Segment-Prefetch`, plus any transport-level member such as `Accept-Encoding`). The shell is `noindex, nofollow, nocache`, has no canonical and remains absent from sitemap.
- `/challenge/**` is excluded from analytics before route data is loaded. It is `noindex, nofollow, nocache`, has no canonical, is absent from sitemap and never sends the capability token in analytics, metadata, logs or outbound referrer. The sole intentional disclosure is the user-triggered copy/system-share action for the private capability URL itself; no additional public share payload receives the token.
- Account merge moves Challenge ownership to the canonical owner and handles self-merge as described above. Device revoke does not delete canonical Challenges.
- Account export includes private created/joined Challenge state and the user-owned drawing snapshot, but never exports token or token digest. Anonymous data deletion and full account deletion invalidate every Challenge involving that owner and remove its comparison snapshots; the other participant's unrelated result and Growth record are not silently deleted.
- Source result deletion invalidates the invite. No Challenge artwork survives as an anonymous public orphan.

## UX state machine

### Creator result action

- `Challenge a friend` appears after `Share result` on completed Daily and Practice results only.
- It opens a daisyUI Modal. Opening is read-only. `Create private invite` performs the mutation and explains that the creator's artwork and score remain hidden until the opponent submits.
- Success provides expiry, system share, copy invite, manual-copy fallback and `Open challenge status`. Retrying keeps the original `requestId`.

### Invite and acceptance

- `/challenge/[token]/` renders a daisyUI Card with `loading`, `open`, `accepted`, `completed`, `expired`, `claimed` and `unavailable` projections.
- A guest explicitly presses `Accept & draw`; link preview bots and GET requests never reserve the seat.
- For Practice or expired Daily sources, the invite may show the country prompt but not the creator result or reference. The frozen puzzle is returned only after acceptance.
- For an active Daily source, the invite says that the Challenge uses today's one authoritative Daily attempt without exposing the prompt. Acceptance then offers the canonical Daily flow or explicit binding of a saved result.
- An accepted creator sees `Your friend is drawing`; a different token holder sees `This challenge has already been claimed`, with no participant data.

### Compare

- Completion moves focus to the comparison heading and announces one textual result: `You win by N points`, `Your friend wins by N points` or `Tie at N%`.
- Mobile order is `You`, `Friend`, `Correct reference`. Labels, scores, Grades and outcome do not rely on colour.
- Participants can copy a text-only match summary or use the system share sheet with the same private Challenge URL. The first increment does not publish the opponent's artwork as a separate public recap.
- Primary recovery actions lead to today's Vexle or a new Practice result. Rematch, friend graph, notifications and public match recap remain later Phase 4 increments.

## Accessibility and responsive requirements

- Modal focus is trapped by the native `<dialog>` and returns to `Challenge a friend` on close. Invite, accept, submit, retry, copy and navigation controls are at least 44 px high.
- Loading and saves expose `aria-busy`; ordinary state changes use `role="status"`; failures use `role="alert"`; focus returns to the actionable error or preserved submission control.
- Invite and Compare are fully keyboard/reader operable. The shared freehand Canvas retains its existing visual-input limitation and must not be falsely described as keyboard-drawable; surrounding rules, state and results remain understandable without pointer-only controls.
- At 390×844 all Challenge cards, actions and 5:3 artwork are single-column, long copy wraps, soft-keyboard input does not cover a fixed CTA, and `scrollWidth === clientWidth`.
- At 1280×720 the comparison may use two participant columns with the reference below or alongside, without moving actions below an unreachable fold.

## Verification matrix

- Owner-only Daily/Practice creation, idempotent create retry, high-entropy token and hash-at-rest.
- Foreign, missing, unsupported-mode, legacy/unresolvable and publication-blocked source results fail closed with zero Challenge or entitlement writes.
- Open/accepted serialization and rendered DOM contain no creator score, Grade, drawing, timeline, reference or internal IDs.
- Active Daily incomplete, saved-Daily binding, concurrent Daily completion, UTC reset during drawing and expired-source independent Draw.
- Atomic accept race, self/canonical-self rejection, submit retry, double click, changed payload and only-one-result/entry/Growth assertions.
- Frozen flag/model/hash/algorithm agreement, Win/Loss/Tie and participant-only comparison.
- Challenge mode exclusion from Stats, Ranking, Streak, percentile, Gallery, Map, Pack, Archive and generic result share.
- Create/open/accept/bind/compare/share zero-write snapshots; independent valid completion at most one capped Growth source; Daily binding no duplicate source.
- Canonical merge, self-merge invalidation, export secret exclusion, anonymous deletion, account deletion and device revoke.
- Mutation CSRF and payload limits; every Challenge JSON success/error has private/no-store, `Vary: Cookie` and no-referrer.
- Missing/chunked `Content-Length` cannot bypass the pre-parse byte ceiling. Create/result quotas are checked while the canonical session lock is held in the same database transaction; local Memory operations use the same serialized semantics, and the application single-flights submissions per canonical owner before PNG scoring.
- Same-token Challenge HTML fetched without a cookie and with creator/opponent/outsider cookies is the same loading shell, contains no viewer data, sets private/no-store and no-referrer, preserves Next 16 RSC `Vary` members without adding `Cookie`, and remains noindex with no canonical/sitemap entry. Hydration then fetches the correct viewer projection exclusively from the JSON API.
- Typecheck, Challenge service/API/Memory/SQL/component tests, full suite, production build, diff check, 1280×720 and 390×844 real-browser flow, console, overflow and unchanged homepage SEO baseline.

### Local acceptance evidence · 2026-07-18

- Challenge/HTTP-focused tests pass 27/27; the final full suite passes 328/328. Typecheck, production build and diff check pass.
- The production build completes a real-pointer Practice create → accept → draw → submit → participant compare flow at 1280×720 and 390×844. All three artworks remain 5:3, interactive controls are at least 44px, the document has no horizontal overflow, and console warnings/errors, page errors and analytics requests are zero.
- A cookie-free preview and completed outsider read create no session; a cookie-free invalid entry returns 403 and still creates no cookie. The outsider receives no artwork. Document/API cache, `Vary`, referrer and noindex boundaries match this specification.
- The homepage SEO snapshot is unchanged before and after the flow: title, description, canonical, robots, one H1, one JSON-LD block and favicon. This evidence covers the local Memory database and production build only; real Supabase/PostgreSQL migration, permissions and distributed concurrency remain release blockers, so this increment is not deployed.

## Non-goals

- Recall or Build Challenge, Pack/Archive creation entry, Party, League, friends, OAuth/public Profile, nickname/free-text moderation, email/Push, spectators or realtime state.
- Public match discovery, public opponent artwork, comments, reactions, chat, rewards for invitations/shares or any commercial purchase path.
- Events, Bounties, CMS, Mexico publication, production deployment or bypassing the existing Supabase `004`–`007` release gates.
