# RecallMode Specification

## Overview

- Target files: `src/components/RecallMode.tsx`, `src/components/FlagRegionPainter.tsx`, `src/components/StructuredFlagPreview.tsx`, `src/lib/recall-mode.ts`.
- Scope: server-backed Daily, Practice and Pack Recall with shared `growth-v2` rewards, Pack Sticker progress, a separate spoiler-safe Recall Share Center, independent 0–450 Recall Stats, and a privacy-first Daily Recall ranking with its own public opt-in.
- Rules version: `recall-v1`.

## Flow

1. Intro states three rounds, exact flash times and multipliers without revealing any country, then shows Daily Draw unlock, Practice availability, or the selected Pack-only flag pool.
2. `Eyes up` uses a server-authored 900ms window, then shows the target flag once for the server-authored round duration.
3. Shape choice presents 6 deterministic candidates selected from the shared 19-template catalog: the correct template, same-family distractors first, then cross-family distractors.
4. Paint presents numbered regions and 8 colours. Choosing a colour advances to the next empty region; any region can be selected again.
5. Submit remains disabled with `Fill every part to submit` until all regions are filled, then changes to `Lock it in`.
6. Round result reveals the country only after server acceptance, then shows memory/correct comparison, Accuracy, Memory, Response and server points.
7. After round three, summary shows all rounds, total out of 450, Recall Rank, optional Daily Recall Streak and valid-play growth decision, with actions to share, replay, view Recall Stats, open Classic Build or return to Draw. A completed Daily also exposes the independent Daily Recall ranking; Practice and Pack explicitly do not enter that board.

## Rules and Scoring

| Round | Difficulty | Flash | Multiplier | Maximum |
|---|---|---:|---:|---:|
| 1 | Easy | 2.6s | ×1 | 100 |
| 2 | Medium | 2.1s | ×1.5 | 150 |
| 3 | Hard | 1.7s | ×2 | 200 |

- Memory strength stays at 100% for the first 2 seconds after the server flash end, then decreases linearly to a 45% floor at 30 seconds.
- Structural and region-colour accuracy reuse the versioned Build evaluator; base points multiply accuracy by memory strength before the round multiplier.
- Daily generation is deterministic by UTC date; Practice and Pack generation are locked to the server-created run UUID. Pack rounds only use flags from the authorized Pack. Stored rounds are authoritative after creation.
- Candidate arrays always contain six distinct valid templates, include the correct template, and vary the answer position; the legacy stored `czechia` alias remains accepted.
- Daily Recall requires a completed same-day Daily Draw. Daily Recall completion adds 2 growth steps; Practice and Pack add 1 up to the shared daily cap of 6.
- A run with any response under 750ms or over 5 minutes is saved but does not add growth steps. Source-key idempotency prevents duplicate progress.
- The server returns the saved probability outcome, next access probability and 12-step guarantee distance. A hit can create a saved three-candidate claim, and the shared Growth panel can write a permanent anonymous-session Pack grant.

## Recall Sharing

- Only a completed three-round run owned by the canonical session can create a 30-day signed Recall link. The Recall service reads `recall_runs` and `recall_rounds` directly and never calls completion repair, growth processing, Pack score writes, or any entitlement service.
- Recall uses a dedicated versioned HMAC token containing only its kind, run UUID and expiry. Existing Draw, Pack and Archive result tokens remain byte-compatible.
- The server validates `recall-v1`, all three completed rounds, recalculated points and Rank, frozen flag-model provenance, current Pack content version, and the public-surface publication gate both when creating and reading a link.
- Before the next UTC day, a Daily projection exposes only round number, multiplier, points, total `/450`, Recall Rank and Streak. Country, flag code, difficulty, accuracy, structure, region colours, model version and canonical hash are null or absent. Practice, Pack and post-reset Daily links may reveal country and reference provenance; expired links return 404. The public projection never returns user region colours, exact response time, growth state, access grants, or named internal session/run fields; the signed bearer token itself encodes the run UUID and expiry.
- The Share Center provides Web Share, copy result, copy public link, local 1080×1350 PNG and a selected-text fallback. PNG rendering accepts only the server-sanitized card projection; it does not read the already-revealed `RecallRunView`.
- Public Recall pages are `noindex, nofollow, nocache`, excluded from the sitemap and analytics, use `no-referrer`, and return a real 404 unavailable state for invalid, expired, deleted, unpublished or tampered results.
- Creating, opening, copying, downloading or system-sharing a Recall result never changes growth steps, probability, guarantee distance, Archive Keys, Pack access, Stickers or Trophies.

## Recall Stats and Daily Ranking

- `View Recall stats` opens `/stats?mode=recall`. The view aggregates completed Daily, Practice and Pack runs owned by the canonical session using an explicit 0–450 scale. It does not normalize points into Draw percentages or add them to All Draw.
- Recall Stats show Runs, Best and Average `/450`, Best Recall Rank, Current / Longest Daily Recall Streak, four UTC periods, a 30-day points chart and current-week activity. They do not show Draw Grade or the 85% Sticker line.
- Stats loading is a pure read of completed run/round data. Active, incomplete, inconsistent or unknown-rule runs do not enter the aggregation, and reading or sharing Stats never calls completion repair, Growth, Pack scoring or entitlement services.
- `View Recall ranking` is shown after a completed Daily Recall. The board supports Today and Last 7 Days, remains locked until the viewer completes today’s valid Daily Recall, and never reveals the three answers even after unlock.
- Practice, Pack and future Archive Recall never enter the Daily Recall ranking. Their summaries link only to private Recall Stats and explain the Daily-only boundary.
- Public Recall ranking requires a separate `recall_ranking_visible` choice. Draw `ranking_visible` cannot publish a Recall result, and Recall visibility cannot publish a Draw result. A shared Vexle public nickname may be reused, but the two consent flags remain independent.
- Leaving the Recall public board must work without completing the current Daily and removes public rows immediately without deleting the run, private placement, Stats or Draw visibility.
- Full contracts live in `recall-stats.spec.md` and `recall-daily-ranking.spec.md`.
- The private Stats view also contains `RecallDeepAnalysisPanel`; its strict round/flag/Pack/history contract lives in `recall-deep-analysis.spec.md` and never changes public sharing or ranking eligibility.

## Accessibility

- Steps, progress indicators, round results and fill state expose readable labels.
- Every template is a named button; every region exposes number, semantic label and filled/empty state.
- SVG regions support pointer, Enter and Space; palette buttons expose colour name and pressed state.
- Country text is absent from the intro, start, flash and answer API/DOM states; expired recovery does not return `flashTarget`.
- Result and summary receive focus and scroll into view after transition.

## Responsive Behavior

- Desktop keeps rules, templates, painter and comparison spacious within the existing editorial game panel.
- At 720px, headings, result comparison and actions stack without fixed-width overflow.
- At 540px, rule cards become rows, Stats become vertical, painter cards stack, palette remains touch-friendly and summary rows reflow.
- The acceptance viewport is 390×844 with no horizontal document overflow.

## Explicit Non-goals

- No client-authored score, response time, Streak, growth step or entitlement.
- No client-generated random outcome, candidate list, guarantee reset, Archive Key or access grant.
- No share, invitation or external action as a reward input.
- No public Profile URL, OAuth name publication, Recall percentile, challenge attribution or share analytics.
- No Practice, Pack or Archive Recall ranking; no League, Challenge or Party integration.
- Build Stats is implemented under its own `kind="build"` contract, and private weekly Recall goals
  are implemented under `weekly-active-days-v1`. Long-term comparisons, materialized
  analysis/ranking cache and production social moderation remain deferred.
