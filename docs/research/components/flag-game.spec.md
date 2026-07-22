# FlagGame Specification

## Overview
- Target file: `src/components/FlagGame.tsx`
- Screenshot: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Interaction model: pointer + click + keyboard + daily time state.

## DOM Structure
`section.board.vexle-board > section.game-panel.vexle-game`, containing game head, Draw/Recall/Build tabs and the active mode. Draw contains prompt, optional Practice help bar, DrawingCanvas, DrawingTools, action row and ResultPanel; Recall and Build replace that workspace with their own structured flow. `/challenge/[token]/` reuses the same Draw workspace through an explicit challenge context rather than adding a fourth public tab.

## Computed Styles
- Board uses the warm editorial surface, hard 1px borders and square corners shared by the current site.
- Game workspace is `minmax(0,1fr) 304px` with a 24px gap on desktop.
- Prompt uses a large display country name and a bordered status column.
- Practice help bar uses `1fr auto`; Skip and Hint buttons have at least 44px touch height.
- Open Hint is a full-width flat Alert beneath the help row.
- Action row contains Reveal, plus Start practice only while drawing the Daily.

## Content and Logic
- The versioned Daily rotation remains the original audited 16-flag pool; the shared Draw / Recall / Build catalog now contains 90 `flag-model-v4` models across `flag-template-set-v1` and v2. Historical `flag-model-v3`, v2 and v1 results remain bound to their frozen 89-entry, 86-entry and 78-entry manifests.
- Daily mode is server-deterministic and only selects complete models; Practice returns a random flag excluding the requested current flag.
- All 90 current catalog entries return `modelDetail=complete` for the versioned gameplay model. Shared `flag-scene-v2` fixed-symbol layers, weighted bands, mirrored geometry, key overlays and `validMask` boundaries are consumed by Draw, Recall and Build. Increment 22's eight models are grouped in `Bands & Stars`, Increment 24's eight in `Curves & Constellations`, and Increment 25's `pt/hr/np` in the fifth Open Pack `Heraldry & Shapes`; Mexico remains excluded from gameplay and public release behind the SEGOB authorization gate. The retained `structural` Alert remains the fallback for future catalog additions that intentionally omit a material construction, and the UI never presents a stylized gameplay model as official artwork.
- Daily first paint never exposes a real catalog country before the private no-store Daily response is authoritative. It renders a neutral Skeleton with mode-accurate assistive text; restored/backgrounded pages immediately hide the prior prompt and revalidate on `pageshow`, visible `visibilitychange`, and focus.
- Daily reset scheduling uses the response's server-authored `serverNow` and `endsAt` interval. Device wall time never decides UTC rollover; the post-reset request is no-store, and every successful same-day revalidation replaces the server timing anchor and rearms the timer.
- The private Daily GET stays outside the scoring, Bounty and submission module graph. A newly issued session skips impossible result/Stats/Recall reads; a returning raw session overlaps canonical-owner resolution and its private Daily projection in one network round, then discards and refetches only when account resolution identifies another canonical owner. The idempotent session create/touch runs through Next's guaranteed post-response work and every later mutation still ensures the session before writing. The response remains `private, no-store`, varies on Cookie and exposes only aggregate timing through `Server-Timing` and `X-Vexle-Daily-Duration`.
- Canvas supports Brush, Fill, Eraser, Rect, Circle, Line, Star and 50-step Undo/Redo.
- Daily, Practice, Pack and independent Challenge results are server-scored and persisted through the anonymous session API. Independent Challenge results use `mode="challenge"`; they never masquerade as Practice and are explicitly excluded from Stats, Ranking, Streak, percentile, Gallery, World Map, Pack, Archive and generic result sharing.
- Each effective canvas operation records a `drawing-timeline-v1` event with tool, colour, size, relative time and normalized geometry. Canvas Undo/Redo branches and movable Circle/Star geometry stay synchronized with the Replay recorder.
- Result state preserves `algorithmVersion` and the server-authored `scoreBreakdown`; Reveal and Daily restore both feed the same result explanation component.
- Starting a new puzzle clears the prior score breakdown. Old saved v1 results keep a null breakdown and display a compatibility notice instead of being recalculated.
- Practice Skip uses a same-origin POST and never creates a result or changes stats.
- Practice Hint is fetched on demand and exposes structure, colour count and separate-emblem presence only. `practice-hint-v2` counts fixed-layer colours and reports only emblem-role layers, never their colour, position or shape.
- Switching puzzle resets Hint, canvas and history state.
- Reveal submits the validated timeline beside the PNG; restored Daily results reuse the saved timeline and legacy results keep a `null` Replay fallback.
- Recall opens an independent server-backed Daily / Practice / Pack flow and never reuses or reveals the active Draw answer before a Recall round is submitted.
- Recall uses three versioned rounds: 2.6 seconds at ×1, 2.1 seconds at ×1.5 and 1.7 seconds at ×2, followed by a 450-point summary and Recall Rank.
- Daily Recall unlocks only after the same session completes Daily Draw; Practice remains always available; Pack Recall requires server access and selects all three flags from that Pack. Scores, response time, Daily Recall Streak, valid-play growth, Sticker and Pack access grants are server-authored. Recall ranking remains unavailable until its own server model ships.
- A completed private Daily Draw result consumes the server-authored `dailyRecallHandoff` projection. `available` renders `Continue to Daily Recall`, `active` renders `Resume Daily Recall`, and `locked` / `completed` render no action. Practice, Pack, Archive, Gallery, Stats, Ranking and public shares never render this projection.
- The result action only selects the existing Recall surface and moves focus to its programmatically focusable entry. It never starts a run or timed flash: `available` still requires the user to press `Start Daily Recall`, while `active` uses canonical-owner recovery. Returning to Draw preserves the saved result, and Recall state changes refresh the local projection so a completed run cannot leave a stale Resume action.
- The handoff date is the server UTC `dateKey`, not the client clock. A previous-day or foreign localStorage run cannot alter the current canonical owner projection.
- Challenge context accepts a server-frozen puzzle only after the current canonical owner reserves the opponent seat. It hides Draw/Recall/Build tabs, Practice Skip/Hint, ordinary result actions, generic Share/Replay/Growth panels and any creator-only data until the participant-only comparison is available.
- When the source is the active UTC Daily, the invite never reveals the prompt before acceptance. An opponent with an existing matching Daily must explicitly bind it; an incomplete opponent completes the one authoritative Daily flow. If UTC reset occurs before that Daily saves, the canvas remains intact and the user explicitly chooses `Submit as challenge only`, producing `mode="challenge"` instead of a stale or second Daily result.
- Practice and post-reset Daily sources use the frozen independent Challenge Draw. Submission includes a UUID `submissionRequestId`, validated PNG/timeline and frozen model/hash; result insertion, entry binding and completion are atomic and retries return the immutable first result.
- Challenge comparison is not rendered by the normal ResultPanel. `ChallengeExperience` shows participant-only `You`, `Friend`, and `Correct reference` panels after both entries complete; higher integer score wins and equal scores tie without a time or Grade tiebreak.
- A valid Draw timeline, completed Recall run, or completed Classic Build run enters the same `growth-v2` ledger. Sharing never submits a growth event.
- Only a genuinely independent, valid Challenge completion may request one Practice-family Growth step under the shared daily cap. Creating, opening, accepting, binding an existing Daily, waiting, comparing or sharing writes no Growth or entitlement state; a bound Daily keeps only its ordinary Daily Growth source.
- Build receives the current `mode` and `puzzleId`, restores a server run, and exposes the answer only after a 100-point win or the sixth attempt. Pack Build revalidates access and writes the final server score to the Sticker Book.

## Responsive Behavior
- <=900: canvas and control dock stack; control dock uses a compact two-area layout.
- <=720: prompt, control dock and Practice help return to one column; Hint Alert stacks its text.
- <=720: any future structural-model Alert also stacks label and explanation without widening the document.
- <=720: score breakdown components also stack to one column and their headings wrap without fixed-width children.
- <=540: Practice actions stack into full-width buttons; workspace padding and canvas shadow are reduced.
- <=390: tool grid returns to two columns.
- <=540: Recall rules become compact rows, result Stats become vertical, summary rows reflow and all primary actions remain full-width reachable.
- At 390×844 the Challenge workspace and comparison are single-column, 5:3 artwork stays fluid, long status copy wraps, primary controls remain at least 44px high and no fixed CTA may be covered by the soft keyboard.
