# Daily Ranking Component Spec

## Purpose

The homepage `/#daily-ranking` sidebar provides privacy-first competition for server-scored Daily results beside the drawing desk. A visitor can always keep their result private; completing the current UTC Daily unlocks the board, and appearing under a public name requires a separate explicit opt-in. The legacy `/rankings/daily/` path permanently redirects to the homepage anchor and is not a standalone presentation surface.

## Source files

- `src/app/page.tsx`: homepage game/ranking two-column composition.
- `src/app/rankings/daily/page.tsx`: compatibility redirect to `/#daily-ranking`.
- `src/components/DailyRankingBoard.tsx`: locked/unlocked states, UTC refresh, board and public-name controls.
- `src/lib/daily-ranking.ts`: validation, UTC windows, eligibility, sorting and response projection.
- `src/server/ranking-service.ts`: database orchestration and profile mutation rules.
- `src/app/api/v1/rankings/daily/route.ts`: Today-only read API.
- `src/app/api/v1/rankings/daily/profile/route.ts`: protected public-profile mutation.
- `supabase/migrations/202607170003_daily_ranking_profiles.sql`: visitor profile fields and ranking indexes.

## Spoiler and privacy contract

- Before the viewer completes today’s Daily, the API may return `participantCount` but must return `puzzle: null`, `entries: []`, no score/Grade, and no private position.
- After completion, the country and ranking become visible for the current UTC date.
- Anonymous session IDs, result IDs, drawings, exact completion times, email and OAuth names are never part of the response.
- A visitor not opted into the public board still receives `privatePosition`; only that visitor’s HttpOnly session can request it.
- Public names are optional, 3–20 characters, NFKC-normalized and case-insensitively unique. URLs, unsupported characters, reserved roles, product impersonation and a baseline blocked-word set are rejected.
- Unchecking visibility removes the row from the public board. Deleting browser game data deletes the session profile and results together.

## Ranking rules

Only Daily rows using the active scoring algorithm, the deterministic flag for the current UTC `dateKey`, an accepted model provenance pair, and a flag allowed on the Daily publication surface are eligible. The saved completion time must fall inside that date's half-open UTC interval. Practice, Archive, legacy scoring versions, stale models, blocked flags and out-of-window timestamps are excluded.

Today sorting:

1. score descending;
2. valid completion time ascending;
3. internal stable session key, never exposed.

The public response is capped to the first 100 rows. `participantCount` covers the full valid cohort and `publicEntryCount` reports every opt-in entry even when more than 100 exist. A viewer outside the public Top 100 still receives their all-player `privatePosition`. Streak is computed from provenance-valid Daily date continuity and Practice never contributes.

`GET /api/v1/rankings/daily` and `?period=today` return the same Today projection. `period=7-days` and every other period fail with `400 INVALID_RANKING_PERIOD`; Recall and Private League retain their independent seven-day contracts.

## Component structure

```text
DailyRankingBoard (sticky desktop sidebar beside the drawing desk)
├── compact editorial heading + server-scored status Card
├── Today UTC status + manual refresh Button
├── locked Card OR unlocked content
│   ├── spoiler-unlocked Alert
│   ├── summary Stats
│   ├── public ranking Table (desktop)
│   ├── public ranking List (mobile)
│   └── public-name Card
│       ├── Input
│       ├── opt-in Checkbox
│       ├── save Button
│       └── status Alert
└── privacy footnote
```

## Responsive behavior

- At desktop widths above 1180px the board is a sticky 300–320px sidebar to the right of the drawing desk and uses a daisyUI List; the list can expose all returned Top 100 rows inside the sidebar scroll surface.
- At 1180px and below the board stacks after the drawing desk, stops being sticky and expands to the available homepage width. Rank and score remain at the edges, while Grade and Streak wrap beneath the name.
- Summary Stats stack vertically, profile controls become one column and actions become full width.
- At 390×844 the document width must remain below the 390px viewport; no page-level horizontal scrolling is allowed.

## Verified states

- Empty/unfinished visitor with zero public information.
- Unfinished visitor while another public result exists: count is visible, name/country/score remain absent.
- Two completed visitors with equal scores: earlier valid completion ranks first.
- Current visitor private placement, join, reserved-name rejection, leave and rejoin.
- Public Top 100 cap with full public/participant counts and an out-of-board private viewer placement.
- Initial load, manual refresh, same-page Daily-save event, focus/visibility revalidation and automatic refresh at the server-provided `nextDailyAt` boundary.
- Desktop right-side List and stacked 390px List, with no application console errors or horizontal overflow.

## Deferred behavior

- Multilingual moderation, reports, freezes, appeals and name-change rate limits.
- Production anti-automation/device-risk review state.
- Materialized ranking aggregates and cache invalidation at scale.
