# ResultPanel Specification

## Overview

- Increment 36 authority: `docs/research/components/draw-challenge-rematch.spec.md`; this document only maps that contract onto ResultPanel/ChallengeExperience component boundaries.
- Target files: `src/components/ResultPanel.tsx`, `src/components/ScoreBreakdownPanel.tsx`, `src/components/DailyResultInsights.tsx`, `src/components/GrowthRewardPanel.tsx`, `src/components/ReplayPlayer.tsx`, `src/components/ChallengeCenter.tsx` and `src/components/ChallengeExperience.tsx`.
- Parent state owner: `src/components/FlagGame.tsx`.
- Interaction model: the drawing workspace is replaced in place after Reveal; a restored Daily opens directly in the saved result state.
- Result data is server-authored: score, Grade, scoring version, weighted breakdown, stats and Daily insights are displayed but never calculated by this component.

## Component contract

`ResultPanel` receives country, result ID, score, Grade, `algorithmVersion`, `referenceExact`, optional persisted `scoreBreakdown`, optional `drawingTimeline`, mode, optional Pack title/progress, Today/Best/Streak, optional `dailyInsights`, optional private `dailyRecallHandoff`, optional server-authored `growthAward`, result/loading state, two canvas refs and callbacks for Practice/Daily/Pack/Recall navigation. Replay receives `nextDailyAt` and `calculatedAt` separately so Daily video locking advances from the server baseline instead of the device wall clock. A completed private Daily or Practice result may also render exactly one `ChallengeCenter`; `ResultPanel` holds its imperative `open()` ref and passes a payload-free handoff callback to Replay. Pack, Archive, Challenge-mode, hidden results and public projections must never receive that creator action.

Increment 36 does not add a Rematch action to `ResultPanel`, Replay, Gallery or a public projection. The participant-only entry belongs to `ChallengeExperience` after a completed Challenge comparison: the parent creator sees `Start a rematch`, the parent opponent sees `Challenge back`, and no other role/state renders it. The child keeps the same frozen flag/scoring provenance and two canonical participants, but both sides must submit fresh independent `mode="challenge"` results. Creation inserts only the new creator's empty entry; the intended opponent's empty entry is created or restored atomically only after `Accept rematch & draw`.

`scoreBreakdown` contains a version and weighted 0–100 components. New `spatial-colour-v4` results provide placement, palette, proportion and edges plus applicable `structure` and/or `emblem`; saved older results retain their original score, breakdown and algorithm version and are never recalculated in the browser. `referenceExact=false` means the saved row lacks a resolvable model pair: the panel, Replay, PNG and video must say `Current reference`, show an explanatory note and never claim the current image is the original correct asset.

`dailyInsights` is present only for a completed Daily and contains:

- `percentile` and `comparisonCount`;
- `personalBest` and `isPersonalBest`;
- `nextDailyAt` and the server baseline `calculatedAt`.

Practice and Pack results never render Daily statistics or the Daily insights block. Pack results instead render Sticker/Trophy progress and the next Pack action.

## DOM structure

```text
section.result-panel
├── header.result-intro
├── div.result-main
│   ├── div.compare-grid
│   │   ├── figure > canvas + figcaption "Your drawing"
│   │   └── figure > canvas + figcaption "Correct flag" or "Current reference"
│   └── div.score-readout > score + Grade + explanation
├── details.collapse.result-score-breakdown
│   ├── summary.collapse-title > weakest-dimension focus
│   └── div.collapse-content > weighted progress list + versions
├── section.card.growth-reward-panel (visible result only)
│   ├── valid-play decision + saved probability
│   ├── 12-step progress + Archive Keys
│   └── pending Pack candidates + owned grants
├── div.stats-row (Daily only: Today / Best / Streak)
├── div.stats.daily-insight-stats (completed Daily only)
│   ├── div.stat (percentile)
│   ├── div.stat (personal best)
│   └── div.stat (next Daily timer)
└── div.result-actions > explanation + Replay Player + Share Center + optional Challenge Center + optional Daily Recall handoff + next action + Stats + Daily Ranking (Daily only)
```

The separate completed Challenge surface extends the contract without nesting inside `ResultPanel`:

```text
article.challenge-compare-card
├── heading + outcome
├── comparison order: You / Friend / Correct reference
├── participant-only article.challenge-rematch-card
│   ├── button "Start a rematch" or "Challenge back"
│   └── dialog.challenge-dialog
│       ├── frozen-flag / fresh-draw explanation
│       ├── button "Create private Rematch"
│       └── ready actions: share / copy / open / manual copy
└── existing private comparison share and recovery actions

section.challenge-state-card (child before completion)
├── creator: full fresh FlagGame immediately
├── intended opponent: read-only GET then "Accept Rematch & draw"
├── own saved/waiting state only
└── Rematch waiting actions: share / copy / manual copy / refresh
```

The result section is a labelled, focusable live region. The score Grade has an explicit accessible label, every native progress element announces its dimension, value and weight, the statistics groups have labels, and the countdown exposes one `role="timer"` natural-language value.

## Visual behavior

- Desktop result intro is an editorial headline with a server-scored status label.
- The main comparison uses two equal previews and a contrasting score card.
- Score explanation uses daisyUI Collapse and native daisyUI Progress components. It starts open, remains keyboard-toggleable and identifies the weakest dimension before listing every weighted component.
- A legacy result replaces the breakdown with a compact version notice; no new component values are inferred.
- Today/Best/Streak remain a compact three-column strip.
- Daily insights use a flat daisyUI Stats treatment: three equal columns, hard borders, muted surface and no card shadow or radius.
- Countdown uses stable tabular `HH : MM : SS` text inside the daisyUI Stats layout. The animated daisyUI number-strip variant is intentionally not used because its pseudo-number stacks rendered inconsistently in the target browser; the server-derived text remains authoritative.
- Actions preserve Share Center as the secondary action and Practice/next flag as the primary action. Daily results add explicit full Stats and Daily Ranking links; Practice keeps the return-to-Daily action instead of entering the Daily board.
- `Challenge a friend` appears immediately after Share Center for completed private Daily and Practice results only. It opens a native daisyUI Modal; opening is read-only, while `Create private invite` performs the write with a stable UUID `requestId`. Success exposes the seven-day expiry, system share, copy invite, manual-copy fallback and `Open challenge status`. Closing returns focus to the trigger.
- Eligible Replay displays `Challenge a friend with this flag` before completion, moves the action into the visible answer/score end card at completion, and retains it in static fallback. Clicking closes Replay before opening the same `ChallengeCenter` on the next animation frame; the two entry points share one request ID, ready invite and URL, and never create nested dialogs.
- Daily/Practice exported video outro uses generic `Challenge a friend / WITH THIS FLAG AT VEXLE.NET` copy. Pack/Archive keep the generic next-draw copy. Neither path can receive or render a private token, Challenge URL, QR code, result ID or user/session identity.
- Challenge creation never exposes the creator's drawing, score, Grade, answer or result ID in the URL. Creating, retrying, copying, system-sharing or opening the status does not award Growth or change probability, guarantee, Archive Key, Pack access, Sticker, Trophy, ranking consent or any other entitlement.
- A completed participant comparison renders one `challenge-rematch-card`; it never appears in the generic ResultPanel or Replay. The native daisyUI dialog says the parent drawings/scores stay unchanged, both new canvases start empty, the opponent is fixed and nothing is created before confirmation. Opening/closing, Escape, backdrop cancellation and ordinary close are read-only. Only `Create private Rematch` submits strict `{requestId: UUID}` to the parent-token Rematch endpoint. Ready state displays the new child's seven-day expiry; its URL is a fresh opaque capability and exposes no owner, parent, result, flag, score, date, role or nickname.
- Rematch creation leaves both parent drawings/scores unchanged, fixes the other parent participant as intended opponent and creates only the new creator's empty entry. The creator may draw immediately. The intended opponent's GET is read-only; `Accept Rematch & draw` atomically creates or restores only that opponent's empty entry. Both participants ultimately submit separate fresh results, and either may submit first.
- Rematch never renders or calls a saved-Daily binding path, even when the root source is an active Daily. Both sides save independent `mode="challenge"` results, which remain excluded from Draw Stats, Ranking, Streak, percentile, Gallery, Map, Pack, Archive and generic public result sharing.
- Before both child entries are complete, each participant receives only their own saved/waiting state. Waiting actions share/copy/manual-copy/refresh the current child URL; no opponent drawing, score, Grade or correct reference is returned early. Completion reuses `You / Friend / Correct reference`, integer high-score wins and exact-score tie behavior.
- Every completed child can expose the same role-specific entry for its direct next child. One parent has at most one non-cancelled child; retries and both-participant races restore it. An expired unfinished child is replaced only by a later explicit create, never by GET, refresh or waiting.
- Rematch create/open/close/accept/refresh/wait/compare/copy/share/cancel/expiry/replacement are zero-entitlement actions. Each genuine independent entry may request at most one existing capped Practice-family Growth step under the same timeline/server-time and daily-cap rules. There is no multiplier, boost, invite credit, commercial path, friend graph, notification, Party or public recap.
- A private completed Daily result renders `Continue to Daily Recall` only while the server handoff state is `available`, or `Resume Daily Recall` while it is `active`. `locked` and `completed` render no handoff; Practice, Pack, Archive and public share projections never receive or render it.
- The handoff button only switches the existing page to the Recall surface and transfers focus. It does not create a run, start the first timed flash or award anything. An `available` user must still activate `Start Daily Recall` in the Recall intro; an `active` user is restored by the existing server-owned recovery flow.
- Pack results label Replay/share assets as Pack, show the 85% Sticker target, expose Pack overview, and continue to the next Pack flag.
- Growth uses a daisyUI Card, Alert, Badge, Progress and default Buttons. It fetches current pending claims, but only renders while the result is visible so hidden Draw state does not duplicate requests during Recall/Build.
- Replay opens a square-corner daisyUI Modal with a Canvas player, Button controls, Range scrubber, version-aware copy, a sliding answer/score end card and an always-available static PNG fallback. The preview starts paused.
- A supported browser exposes `Export replay video`: `replay-video-v1` renders a deterministic 1080×1920, 30fps five-scene composition (brand intro, drawing, answer comparison, animated score, end card), records it locally with the first supported WebM/MP4 profile, reports determinate daisyUI Progress, and supports cancellation. Generated video frames and Blob data never leave the browser.
- Daily Replay is private to a completed result and explains that public shares remain spoiler-safe. Its full video action stays disabled until the server-derived reset interval expires; Practice can export immediately. Missing timeline, unsupported capture/codec, encode failure and user cancellation all preserve the PNG path. A legacy or oversized result opens the same dialog in explicit static-fallback state.

## Daily insight rules

- `percentile: null` displays an em dash and identifies the result as the first valid result in the pool.
- A numeric percentile reads “Better than N% of M other player(s) today.”
- A current personal best states that the round matches the best; otherwise the gap from the best is shown.
- Countdown initializes from `nextDailyAt - calculatedAt`, advances from `performance.now()` and clamps at zero.
- The reset target is always shown as an explicit UTC timestamp.
- Refresh restoration must reuse the server response; it must not resubmit the canvas or infer the metrics from client storage.

## Responsive behavior

- Above 720px, Daily insights render in three equal columns.
- At 720px and below, Daily insight Stats switch to one column with horizontal dividers; `grid-auto-flow: row` overrides the daisyUI default implicit column flow.
- At narrow widths, comparison canvases stack, the score card follows them, the action group stacks and all result content stays inside the viewport.
- At 390px, the Daily Recall handoff stacks with the other result actions, remains at least 44px high and introduces no horizontal page overflow.
- At 390px, Challenge creation actions stack in one column, long invite text wraps, every action remains at least 44px high and the scrollable dialog fits within `100dvh` without document overflow.
- At 390px, the participant-only Rematch card/dialog, intended-opponent acceptance, fresh drawing, waiting/share actions and completed three-artwork comparison all use one column. Long child URLs wrap, all create/accept/submit/share/copy/refresh/cancel controls remain at least 44px high, and `scrollWidth === clientWidth`.
- At 1280×720, the role-specific entry, confirmation actions and completed comparison remain reachable without a fixed overlay or nested dialog. Closing the confirmation returns focus to the exact `Start a rematch` / `Challenge back` trigger.
- At 540px and below, Replay becomes one column, playback controls, video/static actions and determinate progress stack, and the scrollable modal stays within `100dvh` without horizontal overflow.
- At 540px and below, a non-visible Replay end card uses `display:none` so it cannot leave a large blank block before the handoff. The completed card returns as the same one-column grid; the handoff and all export actions remain full-width and at least 44px high.
- At 720px and below, the score component grid becomes one column; headings stack and numeric weights remain unbroken.
- The 390px breakpoint rules are statically verified: no fixed-width child is introduced, each Daily insight card occupies the full Stats width, and the countdown is kept as one unbroken inline group.

## Verification hooks

- `aria-label="Daily result for {country}"` identifies restored and freshly submitted Daily results.
- `aria-label="game statistics"` identifies Today/Best/Streak.
- `aria-label="Daily result insights"` identifies percentile, best and reset data.
- `progress[aria-label]` exposes each component score and weight.
- The rendered version line contains both `algorithmVersion` and the persisted breakdown version.
- `[role="timer"]` provides the current natural-language countdown for browser tests.
- `button "Watch replay"`, `slider "Seek drawing replay"`, `button "Export replay video"`, `progressbar "Replay video export progress"` and the final live status expose the player/export lifecycle; Daily uses disabled `button "Video locked until reset"`, while legacy results use `button "Replay options"`.
- `button "Continue to Daily Recall"` and `button "Resume Daily Recall"` are mutually exclusive and Daily-only. Clicking either leaves Growth, claims, grants, collection, ranking and share state unchanged.
- `button "Challenge a friend"` is present only for completed private Daily/Practice results and follows Share Center in DOM order. `dialog` creation states expose busy/status/error semantics, reuse the same `requestId` for retry, and restore focus to that trigger on close.
- `button "Challenge from this replay"` is present only when the parent supplies the eligible callback. Source/browser tests require Replay close before next-frame `ChallengeCenterHandle.open()`, one mounted Challenge creator, no nested open dialog, and the same ready invite after entering from either surface.
- `button "Start a rematch"` is present only for the parent creator in a completed participant comparison; `button "Challenge back"` is present only for the parent opponent. Guest/outsider/open/accepted/claimed/expired/cancelled/unavailable, ResultPanel, Replay, Gallery and public projections expose neither button.
- `dialog[aria-labelledby="challenge-rematch-dialog-title"]` opens without mutation, supports close/Escape/backdrop cancellation and restores focus. Its explicit create state exposes busy/status/alert semantics and stable requestId retry; ready state exposes current-child share, copy, open and manual-copy actions.
- Rematch child tests assert that create produces only the creator's empty entry; the intended opponent's GET remains read-only and `button "Accept Rematch & draw"` atomically creates/restores that participant's empty entry. Both sides then submit separate fresh results with stable immutable submissionRequestIds.
- Waiting hooks expose own-saved state, `Share Rematch link`, `Copy Rematch link`, manual-copy text and refresh without opponent result data; the submitted-player state renders `Waiting for your friend’s fresh drawing.` Completed DOM order is `You`, `Friend`, `Correct reference`, and the direct child comparison again exposes the role-specific next-round entry.
- Service/browser checks cover one non-cancelled child per parent, both-participant create races, completed-parent restore, explicit-only expired replacement, outsider generic closed state, private/no-store + `Vary: Cookie` + no-referrer JSON, cookie-invariant noindex HTML, no canonical/sitemap/analytics, merge self-void, deletion invalidation and owner-only export. Increment 36 local verification passed with focused 33/33, HTTP 4/4, migration-contract 12/12 and full-suite 346/346 evidence; real Supabase staging and deployment remain pending.
