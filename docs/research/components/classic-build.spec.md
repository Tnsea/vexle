# Classic Build Specification

## Overview

- Target files: `src/components/BuildMode.tsx`, `src/server/build-service.ts`, `src/lib/build-mode.ts`.
- Rules version: `classic-build-v1`.
- Scope: Daily, Practice, Pack, and unlocked Historical Archive Build using the 19-template `flag-template-set-v1` and current
  89-flag `flag-model-v3` complete gameplay catalog; frozen 86-flag v2 and 78-flag v1 manifests
  remain available for exact historical verification.

## Flow

1. Create or restore a server run for the current Draw `mode` and `puzzleId`. Historical Archive
   first performs a pure date-state read and creates its unique run only after explicit Start.
2. Show country, attempt progress, all 19 structures from frozen `flag-template-set-v1` with family Tabs, and no answer.
3. After structure selection, require every numbered region to use one of the 8 shared palette colours.
4. Atomically submit a client attempt UUID, template, and complete region map.
5. For attempts 1–5, show only `correct`, `misplaced`, and `absent`; allow revision or structure change.
6. End immediately at 100 points, otherwise reveal the target only after attempt 6.
7. Completed valid Daily/Practice/Pack runs enter shared growth for +2/+1; Pack runs also update best score, Sticker and Trophy. Archive writes only `archive_no_growth` and changes all reward/entitlement state by zero.
8. A completed run offers `View Build stats` for its Daily, Practice, Packs, or Archive scope. Stats/history
   reads are separate from completion and never replay Growth or collection writes.

## Server Invariants

- Daily and Archive are unique by session/date. Practice and Pack creation accept a client run UUID so Strict Mode and network retries are idempotent; Pack creation also revalidates server access. Archive additionally revalidates its saved permanent date unlock on create, restore, and mutation.
- The target flag is resolved from the saved run; client country, score, feedback, status, and answer are ignored because they are never accepted.
- `commit_build_attempt` locks the run, checks the next index, inserts the attempt, and updates count/status/completion atomically.
- Attempt IDs and `(run_id, attempt_index)` are unique. A duplicate ID returns the current run; a conflicting next attempt cannot overwrite state.
- `answer` is `null` while status is active, including refresh responses.
- Runs under 750ms or over 30 minutes save normally but do not add growth.
- Pack score sources are idempotent; 85% earns the flag Sticker and completing the Pack earns one Trophy.
- `czechia` remains a compatible stored alias for `triangle-bands-2`; old active runs and attempts restore without changing their saved score.
- Template region geometry is shared by Build evaluation, Recall choices, SVG previews, canonical Draw rendering and server scoring.
- Fixed symbols are non-editable answer layers. Build visibly tells the player to paint only numbered regions; the symbol is present in the work preview without revealing the correct template, exact band weights or mirrored target geometry before submission.
- Private Build Stats revalidates completed run/attempt facts against the exact saved flag revision.
  Missing-provenance legacy and damaged rows stay outside KPIs/history and are counted separately;
  fast/slow but internally consistent runs remain private history even when Growth did not count.
- Pack Stats uses the run's saved `packKey + packContentVersion + position + flagCode`, does not
  require current access, and accepts it only when that exact revision is present in the frozen Pack
  manifest registry. Unknown or mismatched revisions fail closed instead of borrowing current content.

## Stats handoff

- The complete contract is `docs/research/components/build-stats.spec.md`.
- Build uses an independent `kind="build"` response, All/Daily/Practice/Packs/Archive scopes, attempts
  `1..6`, score `0..100`, solve rate, four periods, 30 UTC days, current week, seven outcome buckets,
  signed private history and a local aggregate share card.
- Viewing, filtering, expanding, paginating or sharing Stats is pure read-only behavior and cannot
  change Growth, probability, guarantee, Archive Keys, Pack access, Sticker or Trophy state.

## Responsive and Accessibility

- Attempt status uses Badge and native Progress.
- Templates, regions, colours, feedback, and actions have readable labels and keyboard buttons.
- The template Tabs use an explicit tablist, selected state and horizontal overflow instead of increasing document width.
- At 720px comparison and actions stack; at 540px run metadata and growth content stack.
- Browser acceptance covers 375px root width with no horizontal scroll and 346px result actions.
