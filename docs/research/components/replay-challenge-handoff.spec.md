# Replay → Private Challenge Handoff — Increment 35

- Status: authoritative local implementation contract
- Date: 2026-07-18
- Scope: completed private Daily and Practice Draw results only
- Target files: `src/components/ResultPanel.tsx`, `src/components/ReplayPlayer.tsx`, `src/components/ChallengeCenter.tsx`, `src/lib/replay-video.ts`, `src/app/globals.css`
- Dependencies: the existing Increment 34 private Draw Challenge API and state machine; no new API, table, migration, identity provider or external service

## 1. Executive Summary

### Problem Statement

Replay currently ends at passive playback or local export. The same completed Daily or Practice result already supports a private Challenge on the result page, but Replay does not expose that next action. A player who becomes motivated while watching must close Replay, find a separate control and mentally reconstruct the relationship between the replayed flag and the invite.

### Proposed Solution

Make `Challenge a friend with this flag` a first-class Replay handoff. A completed private Daily or Practice Replay exposes a 44px Challenge action during playback, in the static fallback, and as the completed end-card action. Activating it closes Replay first and opens the one existing `ChallengeCenter` on the next animation frame. Opening the creator is read-only; only the existing explicit `Create private invite` action performs a POST. Both result-page and Replay entry points therefore share one component instance, one in-memory request ID and one created invite URL.

Locally exported Daily and Practice Replay videos end with generic `Challenge a friend / WITH THIS FLAG AT VEXLE.NET` copy. They never contain the bearer token, private route, QR code, result ID, account/session identity or Challenge capability data; the user drawing remains part of the Replay by design.

### Success Criteria

1. Eligible timeline Replay, completed end card and static fallback all provide the handoff; Pack, Archive, Challenge-mode, hidden results and public projections never do.
2. Opening Replay, watching, seeking, opening/cancelling Challenge, exporting or sharing creates zero Challenge rows and changes zero Growth/reward/entitlement state.
3. Only explicit confirmation in the existing creator issues one idempotent POST; repeated entry through either surface reuses the same `ChallengeCenter`, request ID and invite URL.
4. Replay closes before Challenge opens; no nested dialogs exist, Escape and focus recovery remain deterministic, and all primary controls are at least 44px.
5. The flow has no root horizontal overflow at 390×844 and remains fully reachable at 1280×720; reduced-motion, missing timeline, unavailable Clipboard/Web Share and unavailable/cancelled video export do not block the handoff.
6. Focused tests, the full suite, typecheck, production build, diff check and real desktop/mobile browser verification pass with the homepage SEO contract unchanged.

## 2. User Experience & Functionality

### Personas

| Persona | Need | Handoff value |
|---|---|---|
| Daily player | Turn a satisfying result into a shared moment without spoilers | One clear next step using the saved Daily result |
| Practice learner | Invite a friend to draw the same flag | Preserves the exact completed flag and current private invite semantics |
| Mobile player | Move between two dialogs without overlap or lost controls | Single-column, 44px actions and deterministic focus |
| Privacy-conscious player | Know when a private invite is actually created | Read-only preview first; explicit mutation and generic exported copy |

### User Stories

- As a player watching my completed Daily or Practice Replay, I want to challenge a friend with that flag so I can continue directly from the moment of reflection.
- As a player with a legacy result that has no timeline, I want the same next action next to the static fallback so data age does not create a dead end.
- As a cautious player, I want opening the Challenge creator to be reversible and write nothing until I explicitly confirm.
- As a player returning to the result action, I want to see the same invite I created through Replay instead of accidentally creating a second link.
- As a recipient of an exported Replay video, I want a generic product invitation without receiving the creator's private capability token.

### Canonical Flow

```mermaid
stateDiagram-v2
  [*] --> ResultReady
  ResultReady --> ReplayOpen: Watch replay / Replay options
  ReplayOpen --> ReplayComplete: playback reaches end
  ReplayOpen --> ChallengeRequested: Challenge from this replay
  ReplayComplete --> ChallengeRequested: Challenge from end card
  ChallengeRequested --> ChallengeCreatorOpen: close Replay, then next animation frame
  ChallengeCreatorOpen --> ResultReady: close without confirming / zero write
  ChallengeCreatorOpen --> CreatingInvite: explicit Create private invite
  CreatingInvite --> InviteReady: existing idempotent POST succeeds
  CreatingInvite --> ChallengeCreatorOpen: bounded error / retry same requestId
  InviteReady --> ResultReady: close
  ResultReady --> ChallengeCreatorOpen: result-page Challenge a friend
```

### Interaction Contract

- Eligibility is computed by `ResultPanel`: the result is complete, private, not hidden, has a persisted `resultId`, and mode is Daily or Practice.
- `ResultPanel` owns one ref to one `ChallengeCenter`. Replay receives only an optional `onChallenge` callback; it never knows the result ID, request ID, invite token or URL.
- During an eligible timeline Replay, a persistent handoff is available before completion. At completion the end card carries the same action without rendering a duplicate adjacent CTA. Static fallback exposes the persistent handoff.
- The action label is `Challenge from this replay`; adjacent copy states `Challenge a friend with this flag` and `Nothing is created until you confirm.`
- The Replay handler stops playback/export work, invokes `closeDialog()`, then invokes `onChallenge` in `window.requestAnimationFrame`. A Challenge dialog must never be opened while Replay remains open.
- The existing result-page `Challenge a friend` control and Replay callback open the same creator state. No second `ChallengeCenter`, request ID generator, fetch path or invite cache is allowed.
- `ChallengeCenter.open()` remains a no-op when disabled or when `resultId` is absent. Merely opening it resets transient status/manual-copy UI but does not reset a ready invite or send a request.
- Existing Challenge creation, share sheet, Clipboard, manual-copy, privacy, expiry, Daily spoiler and idempotency behavior remain authoritative.

### Accessibility and Responsive Requirements

- The CTA is a semantic daisyUI Button with an accessible name and a minimum 44px block size.
- Replay closes before focus is moved into the newly opened Challenge modal. Closing Challenge restores focus to its canonical result-page trigger, which remains the stable owner of the dialog.
- Busy export/download state disables handoff rather than silently abandoning an in-flight file operation. Status text explains that opening the creator creates nothing.
- Reduced motion keeps the replay paused but does not hide or delay the CTA. Static fallback uses the same keyboard and screen-reader path.
- At 390×844 the handoff card and actions stack to one column, text wraps, and `documentElement.scrollWidth === clientWidth`. At 1280×720 the scrollable modal keeps CTA, close and create controls reachable.
- No action depends on hover, color alone or playback completion. Modal labels, descriptions, live status and alert roles remain valid.

### Acceptance Criteria

- Timeline and missing-timeline Daily/Practice render the handoff when `onChallenge` is supplied.
- The completed end card contains the CTA; before completion or in static fallback the persistent handoff contains it, with no duplicate visible CTA.
- Pack, Archive and Challenge-mode do not receive `onChallenge`; hidden/private-ineligible results render neither Replay handoff nor Challenge creator.
- Source and browser tests prove Replay close precedes next-frame Challenge open and that only one `ChallengeCenter` instance exists.
- Opening/cancelling through both entry points causes no `/api/v1/challenges` request. Explicit Create causes one POST; double activation/retry reuses the existing idempotency behavior and ready invite.
- Exported Daily/Practice outro is generic and deterministic; captured text excludes `/challenge/`, tokens, result IDs and user/session identifiers. Pack/Archive outro remains the generic draw-next copy.
- Daily video lock, spoiler-safe share, timeline parsing, static PNG fallback and Challenge Growth rules do not regress.
- The homepage title, description, canonical, robots, H1, JSON-LD, favicon, sitemap membership and SEO content layout are unchanged.

### Non-Goals

- Rematch/Challenge-back chains, two fresh drawings, friend graph, notifications, nicknames, League, Party, public recap, public opponent artwork or public indexing.
- Recall, Build, Pack, Archive, Challenge-mode, hidden result or public-share entry points.
- Automatic invite creation, automatic creator popup at playback completion, auto-navigation or a new primary result-page CTA.
- Rewards, Growth steps, probability boosts, Archive Keys, Pack access, Stickers, Trophies or any commercial/paid mechanic for watching, seeking, exporting, sharing, opening or creating an invite.
- Video upload, server rendering, private link/QR embedding, system video sharing, new API endpoints, schema changes, migrations or OAuth.

## 3. AI System Requirements

Not applicable. The handoff, eligibility, video copy and Challenge creation are deterministic product logic. No model call, generated text, prompt, classifier, safety filter or fallback AI provider is introduced.

## 4. Technical Specifications

### Architecture

```text
ResultPanel
├── ReplayPlayer(onChallenge -> challengeCenterRef.current.open)
├── ShareCenter
└── ChallengeCenter(ref = challengeCenterRef)  # sole owner of requestId/invite state
```

- `ChallengeCenter` uses `forwardRef`/`useImperativeHandle` to expose the smallest possible public handle: `{ open(): void }`.
- `ReplayPlayer` receives an optional zero-argument callback. The callback's presence is the complete UI eligibility signal; Replay does not duplicate mode/security policy.
- `ResultPanel` wires the callback only for complete eligible Daily/Practice results and attaches the same ref to its existing Challenge instance.
- `replay-video.ts` selects Daily/Practice outro copy from the already-authoritative mode. The encoder format, filename, codec negotiation and `replay-video-v1` serialization contract remain unchanged because only rendered editorial copy changes.

### API and Data Integration

- No new endpoint, request/response field, query parameter, cookie, storage key, analytics field, database column, index, RPC or migration.
- The only mutation remains `POST /api/v1/challenges` from `ChallengeCenter.createChallenge()` after explicit confirmation, with the existing strict `{ resultId, requestId }` payload and same-origin/private response contract.
- Existing request-ID lifecycle is preserved across both entry points. A failed POST retries the same UUID; a successful response remains in the single component instance.

### Security and Privacy

- Replay receives no capability token and cannot serialize or export one. Export copy is a fixed product-domain phrase only.
- No private Challenge URL appears in Replay canvas pixels, video metadata, static result card, analytics, referrer, DOM data attributes or SEO markup.
- Opening/closing dialogs and exporting local media are zero-write operations. Challenge creation/share remain zero-entitlement operations; only the existing valid independent opponent completion can request the already-defined capped Growth step.
- Existing bounded payload, CSRF/same-origin, canonical owner, seven-day TTL, no-store, `Vary: Cookie`, `no-referrer` and `noindex` Challenge controls are unchanged.

### Verification Matrix

| Layer | Required evidence |
|---|---|
| Unit/component | Eligibility, timeline/fallback rendering, close-before-open order, one shared ref/instance, generic video outro and no private identifiers |
| Regression | Full test suite, typecheck, production build and `git diff --check` |
| Desktop browser | 1280×720: complete result → Replay → CTA → same creator; no POST before confirm; one POST after confirm; invite persists when reopened |
| Mobile browser | 390×844: same flow, controls ≥44px, keyboard/focus usable, no horizontal overflow |
| Privacy/SEO | No console/page errors or unexpected analytics; homepage SEO snapshot and content order unchanged |

## 5. Risks & Roadmap

### Risks and Mitigations

- **Nested modal/focus race:** close Replay synchronously and open Challenge on the next animation frame; retain one canonical Challenge trigger for focus return.
- **Duplicate invitations:** never mount a Replay-specific creator; expose the existing component handle and preserve its request-ID/state lifecycle.
- **CTA duplication:** render the persistent handoff only before completion/fallback and move the active action into the visible end card at completion.
- **Private-token leakage:** keep the callback payload-free and test all video `fillText` output against sentinel private identifiers.
- **Mobile modal height:** keep the existing scrollable `100dvh` boundary and stack handoff content/actions below 540px.
- **Reward confusion:** state explicitly that opening creates nothing and preserve the existing zero-entitlement Challenge boundary.

### Roadmap

1. Increment 35: implement and locally verify this Replay handoff without new persistence.
2. Release gate: verify alongside pending Supabase migrations for the broader local product before any production claim.
3. Later standalone increment: specify and implement Challenge-back/rematch data semantics, including frozen source, intended opponent, concurrency, deletion/merge and Growth behavior.
4. Later social phases: identity-backed friends/notifications and real-time Party only after separate privacy, moderation and infrastructure contracts.
