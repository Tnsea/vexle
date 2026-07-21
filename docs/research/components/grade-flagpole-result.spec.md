# Grade Flagpole Result — Increment 53

## 1. Executive Summary

**Problem Statement**: Vexle already computes a server-side Grade from F through S+, but ordinary results do not persist the Grade label/version that was awarded, and the comparison page presents Grade as a static text block. A later Grade-table change could silently rewrite historical results, while a fresh Reveal lacks the competitor-inspired score count and Grade flagpole moment.

**Proposed Solution**: Persist an immutable Grade snapshot (`grade_label` + `grade_config_version`) on every Draw result, backfill existing rows with `grade-table-v1`, and return that saved snapshot through every existing result surface. Replace the static result Grade with an accessible Grade flagpole presentation that counts to the server score and raises once only after a newly accepted Reveal; restored Daily, Practice, Pack, Archive, Bounty, Share, Stats, Challenge, Party, and historical results render their saved final state without replaying the entrance.

**Success Criteria**:

- Every newly inserted or legacy Draw result has one valid saved Grade label and one valid version identifier; API reads never recompute a saved row against the current table.
- The confirmed `grade-table-v1` thresholds remain 85 for Grade A/Sticker eligibility, 90 for the enhanced result motion/A+, and 95 for S Tier; all F–S+ bands live in the server-owned versioned registry.
- One successful fresh Reveal animates the visible score from 0 to the authoritative server score and raises the Grade flag once; reopening or refreshing the same result is immediately stable.
- Reduced-motion users receive the final score and Grade immediately, and assistive technology hears the final result without frame-by-frame announcements.
- The result page has no document-level horizontal overflow at 1280×720 and 390×844, keeps at least 44 CSS-pixel interactive targets, and does not alter indexable homepage copy or metadata.

## 2. User Experience & Functionality

### User Personas

- A first-time player who needs a clear, rewarding conclusion immediately after Reveal.
- A returning learner who expects an older result to retain the Grade originally awarded.
- A motion-sensitive or assistive-technology user who needs the same information without decorative animation noise.

### User Stories

- As a player, I want my score and Grade to resolve together so the comparison has an understandable finish.
- As a returning player, I want a saved result to show its original Grade so future rules cannot rewrite my history.
- As a high-scoring player, I want a restrained extra flag movement at 90 or above without an interrupting modal, sound, or confetti.
- As a reduced-motion user, I want the final score and Grade immediately so the experience remains complete without movement.
- As a screen-reader user, I want one final score/Grade announcement rather than dozens of count-animation updates.

### Acceptance Criteria

- Grade calculation is server-owned. `grade-table-v1` maps 98–100 to S+, 95–97 to S, 90–94 to A+, 85–89 to A, 70–84 to B, 55–69 to C, 40–54 to D, and 0–39 to F.
- New result writes include the current Grade label/version explicitly. A database insert trigger supplies the same v1 snapshot to compatible older RPC writers, and the migration backfills all existing result rows before enforcing non-null/valid-value constraints.
- The Grade snapshot is immutable after insert. Ordinary result reads validate and return the saved label/version instead of calling the current Grade calculator.
- A successful, non-deduplicated Reveal in Daily, Practice, Pack, Archive, or Bounty marks the result presentation as fresh. The score counts to the server value and the Grade flag raises once after the comparison becomes visible.
- A completed puzzle loaded on page open, Practice timeline review, Daily restore, Archive restore, Pack restore, Bounty restore, browser refresh, or other saved-result handoff is marked restored and renders the final flag position immediately.
- Scores of 90 or above receive a slightly stronger flag settle. There is no confetti, sound, vibration, modal, toast, countdown, or navigation lock.
- The flag contains a visible daisyUI Badge for `Grade {label}` and a daisyUI Status indicator labels either `Grade revealed` or `Saved grade`. The version identifier is visible as supporting provenance text.
- The score count is decorative to accessibility APIs; one static screen-reader sentence exposes the final `Visual match {score} percent, Grade {label}` result.
- `prefers-reduced-motion: reduce` disables the count and flag keyframes and renders the final state. The experience remains legible with CSS disabled or animation unsupported.
- Share cards, Stats, Pack Sticker/Trophy facts, Challenges, Bounties, Party facts, Gallery, Practice timeline, and public result surfaces consume the result's saved Grade snapshot; none derives a replacement Grade in the browser.
- This result presentation creates no result, reward, claim, grant, probability roll, public post, analytics identity, or external request.

### Non-Goals

- No CMS editor in this increment. The versioned server registry and immutable snapshots are the compatibility layer a later operator-facing editor must use.
- No change to Sticker, Trophy, S Tier, Growth, Bounty, Challenge, Party, Share, Stats, ranking, or access-entitlement eligibility rules.
- No separate animation inside Challenge or Party round shells; their saved result data still uses the same immutable Grade version.
- No confetti, sound, haptics, commercial upgrade, payment, ad, scarcity, guarantee, or random reward promise.
- No animation replay control. Starting and submitting a genuinely new puzzle is the only way to produce a new fresh result presentation.

## 3. AI System Requirements

Not applicable. Grade calculation, persistence, result restoration, score counting, and flag presentation are deterministic and use no model inference.

## 4. Technical Specifications

### Architecture Overview

1. `grades.ts` exposes a versioned Grade registry and strict snapshot validation; `gradeForScore` resolves only against an explicitly selected supported version.
2. The result service computes the current Grade once after server scoring and inserts `grade_label` plus `grade_config_version` with the result.
3. A Supabase migration backfills v1 snapshots, validates labels/version format, installs a compatibility `BEFORE INSERT` trigger, and prevents later Grade snapshot mutation.
4. Memory and Supabase database adapters normalize the two new required fields identically. `toStoredResult` validates and returns them unchanged.
5. `FlagGame` tracks `gradeConfigVersion` and whether the visible result came from a fresh accepted Reveal or a restored puzzle response.
6. `ResultPanel` renders `GradeFlagpole`, whose requestAnimationFrame score count and CSS flag keyframes run only for a fresh result and stop immediately under reduced-motion preference.

### Integration Points

- `results.grade_label` and `results.grade_config_version` become the authoritative historical Grade source for Daily, Practice, Pack, Archive, Bounty, Challenge, Gallery, Stats, Profile, and Share projections.
- Existing Challenge and Bounty SQL RPCs remain deployment-order compatible because the insert trigger fills a snapshot when their explicit column list omits the new fields.
- `StoredResult.grade` and `StoredResult.gradeConfigVersion` keep their existing API names; no new public route or client-side Grade table is introduced.
- Existing Pack Sticker checks continue to use their server rule, while result display consumes the saved Grade independently.
- Existing result layout, comparison canvases, score breakdown, Replay, Share, timeline, and actions remain structurally unchanged around the new presentation component.

### Security & Privacy

- Grade label/version contain no owner identifier and add no new cookie, token, localStorage entry, analytics event, or public endpoint.
- Server reads reject invalid stored Grade snapshots with the existing invalid-provenance class of internal error instead of silently inventing a value.
- The database trigger accepts only the fixed v1 backfill calculation for missing legacy fields; application writers must provide a supported snapshot for future versions.
- Grade snapshot updates fail closed so an unrelated result edit cannot rewrite historical achievement.
- Result API cache, cookie, referrer, authorization, export, deletion, and publication behavior remain unchanged.

## 5. Risks & Roadmap

### Phased Rollout

- **MVP / Increment 53**: versioned Grade registry, immutable result snapshot migration/backfill, compatible write/read paths, fresh-only score/flag animation, static restore, reduced-motion/accessibility behavior, responsive/SEO regression coverage.
- **v1.1**: staging migration evidence across legacy Challenge/Bounty RPC writes, production performance telemetry, and visual tuning from real device recordings.
- **v2.0**: authenticated operator CMS for drafting, validating, scheduling, activating, and rolling back a new Grade-table version without mutating historical snapshots.

### Technical Risks

- Old SQL RPCs omit the new result columns; the compatibility trigger must be installed in the same migration and tested against explicit-column inserts.
- Recomputing Grade during serialization would defeat historical persistence; tests must prove a stored label is returned even when it differs from the current score table.
- React rerenders could restart an entrance class; fresh/restored state must stay stable for the lifetime of one result and reset before the next puzzle.
- Rapid route transitions could leave an animation frame active; the score hook must cancel its frame on cleanup and set the final value for reduced motion.
- Motion or the Grade label could overflow narrow screens; mobile browser QA must measure both document and component scroll widths and verify the result actions remain usable.
