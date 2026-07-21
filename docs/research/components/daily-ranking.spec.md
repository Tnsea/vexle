# Daily Ranking Component Spec

## Purpose

The homepage `/#daily-ranking` sidebar provides server-scored Daily competition beside the drawing desk. Eligible Draw results are public by default before or after the current visitor completes the UTC Daily. A visitor can explicitly leave the public board. Custom public names are optional; unnamed entries use a bounded rank-local `Player NNN` label and never expose login identifiers. The retired `/rankings/daily/` document is permanently unavailable with a private no-store 404; it is neither an inner page nor a redirect.

## Source files

- `src/app/page.tsx`: homepage game/ranking two-column composition.
- `src/lib/release-scope.ts` and `src/proxy.ts`: permanent private no-store 404 for the retired `/rankings/daily/` document.
- `src/components/DailyRankingBoard.tsx`: UTC refresh, public board and private viewer summary.
- `src/lib/daily-ranking.ts`: validation, UTC windows, eligibility, sorting and response projection.
- `src/server/ranking-service.ts`: database orchestration and profile mutation rules.
- `src/app/api/v1/rankings/daily/route.ts`: Today-only read API.
- `src/app/api/v1/rankings/daily/profile/route.ts`: protected public-profile mutation.
- `supabase/migrations/202607170003_daily_ranking_profiles.sql`: visitor profile fields and ranking indexes.
- `supabase/migrations/202607210003_daily_ranking_default_public.sql`: Draw default-public backfill/default and Recall-only nickname trigger guard.

## Public board and privacy contract

- Default-public rows expose bounded rank, optional custom Display Name or rank-local anonymous label, score, Grade, Streak, optional Sticker and optional public Profile link to every visitor, including visitors who have not completed today’s Daily.
- Before the viewer completes today’s Daily, the API must return `puzzle: null`, no viewer score/Grade, and no private position. The public rows remain visible.
- After completion, the country and the viewer's private result summary become visible for the current UTC date.
- Anonymous session IDs, result IDs, drawings, exact completion times, email and OAuth names are never part of the response.
- A visitor not opted into the public board still receives `privatePosition`; only that visitor’s HttpOnly session can request it.
- Custom public names are optional, 3–20 characters, NFKC-normalized and case-insensitively unique. URLs, unsupported characters, reserved roles, product impersonation and a baseline blocked-word set are rejected. Login usernames, email-shaped identifiers and account credentials are never used as fallback labels.
- Unchecking visibility removes the row from the public board. New sessions default to visible; the default-public migration publishes only existing unnamed default-state sessions and preserves named explicit opt-outs. Deleting browser game data deletes the session profile and results together.

## Ranking rules

Only Daily rows using the active scoring algorithm, the deterministic flag for the current UTC `dateKey`, an accepted model provenance pair, and a flag allowed on the Daily publication surface are eligible. The saved completion time must fall inside that date's half-open UTC interval. Practice, Archive, legacy scoring versions, stale models, blocked flags and out-of-window timestamps are excluded.

Today sorting:

1. score descending;
2. valid completion time ascending;
3. internal stable session key, never exposed.

The public response is capped to the first 100 rows. `participantCount` covers the full valid cohort and `publicEntryCount` reports every default-public or explicitly public entry even when more than 100 exist. A completed viewer outside the public Top 100 still receives their all-player `privatePosition`. Streak is computed from provenance-valid Daily date continuity and Practice never contributes.

`GET /api/v1/rankings/daily` and `?period=today` return the same Today projection. `period=7-days` and every other period fail with `400 INVALID_RANKING_PERIOD`; Recall and Private League retain their independent seven-day contracts.

## Component structure

```text
DailyRankingBoard (sticky desktop sidebar beside the drawing desk)
├── compact editorial heading + server-scored status Card
├── Today UTC status + manual refresh Button
└── public ranking List
    ├── public rank, Display Name and optional Sticker/Profile
    ├── Grade and Streak
    ├── score
    └── current viewer's private summary when completed
```

## Responsive behavior

- At desktop widths above 1180px the board is a sticky 300–320px sidebar to the right of the drawing desk and uses a daisyUI List; the list can expose all returned Top 100 rows inside the sidebar scroll surface.
- At 1180px and below the board stacks after the drawing desk, stops being sticky and expands to the available homepage width. Rank and score remain at the edges, while Grade and Streak wrap beneath the name.
- Summary Stats stack vertically, profile controls become one column and actions become full width.
- At 390×844 the document width must remain below the 390px viewport; no page-level horizontal scrolling is allowed.

## Verified states

- Empty/unfinished visitor with zero public entries.
- Unfinished visitor while another public result exists: public name and score are visible, while country and the viewer's private result remain absent.
- Two completed visitors with equal scores: earlier valid completion ranks first.
- Current visitor private placement, join, reserved-name rejection, leave and rejoin.
- Public Top 100 cap with full public/participant counts and an out-of-board private viewer placement.
- Initial load, manual refresh, same-page Daily-save event, focus/visibility revalidation and automatic refresh at the server-provided `nextDailyAt` boundary.
- Desktop right-side List and stacked 390px List, with no application console errors or horizontal overflow.

## Deferred behavior

- Multilingual moderation, reports, freezes, appeals and name-change rate limits.
- Production anti-automation/device-risk review state.
- Materialized ranking aggregates and cache invalidation at scale.
