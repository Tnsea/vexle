# Weekly Training Goals Component Specification

## Purpose and scope

Increment 31 adds private, configurable weekly activity goals to the existing Draw, Recall and
Classic Build Stats families. A goal answers one narrow question: on how many distinct UTC days
this week does the current canonical owner want to complete at least one eligible result in the
current family and scope?

The goal is an intention setting aid, not a Streak, score target, purchase condition or reward
source. It never requires consecutive days and never changes Growth steps, probability, guarantee,
Archive Keys, Pack access, Stickers or Trophies.

## Frozen rules

- Rule version is `weekly-active-days-v1`.
- A week runs Monday 00:00:00 through the following Monday 00:00:00 UTC.
- `targetActiveDays` is an integer from 1 through 7.
- A qualifying day counts once even when the owner completes multiple eligible plays that day.
- Configuration persists across weeks. Weekly progress is always derived from canonical Stats
  facts; no weekly counter, reset job or client-submitted progress is stored.
- Draw family scopes are `all | daily | practice | packs | archive`.
- Recall and Build family scopes are `all | daily | practice | packs`.
- Draw uses the existing Draw Stats eligibility and UTC bucketing. Recall uses the existing
  completed-run eligibility and Daily `dateKey` / non-Daily completion-day rules. Build uses only
  strictly verified completed runs; legacy and damaged rows never advance a goal.
- `all` de-duplicates all eligible modes on the same UTC day.
- `achieved` is true only when a goal is configured and `completedActiveDays >= targetActiveDays`.
  Surplus activity may be displayed, but it does not roll into another week.

## Ownership and persistence

The database stores one configuration per canonical owner, family and scope:

```text
stats_training_goals
- session_id uuid
- family draw | recall | build
- scope all | daily | practice | packs | archive
- target_active_days 1..7
- rules_version weekly-active-days-v1
- created_at bigint
- updated_at bigint
PRIMARY KEY (session_id, family, scope)
```

- The family/scope pair is constrained in the database; Recall/Build cannot store `archive`.
- The table has RLS enabled, no browser policy, and no `anon` or `authenticated` privileges.
- Server writes resolve the raw browser to the canonical owner before reading or changing a goal.
- Re-saving the same target is idempotent and preserves `created_at` while updating `updated_at`.
- Anonymous data deletion and recovery-profile deletion remove goal rows through the owner foreign
  key. Revoking a linked device does not delete the canonical goal.

## Account merge, summary and export

- A recovery merge treats `(family, scope)` as the conflict key.
- If both owners have the same key, the destination setting wins even when the source was updated
  later. Non-conflicting source goals move to the destination in the same merge transaction.
- Merge preview reports source, destination and union goal counts plus the number of conflicting
  goal keys. The merge rule text states the destination-wins policy.
- Account summaries include `trainingGoals`; conflict summaries include `trainingGoals` and their
  total includes those collisions.
- Account export version `account-export-v2` contains `trainingGoals` with family, scope, target,
  rule version and timestamps, but never a session ID.
- A merge token retry returns the same merged goal result with `deduplicated=true` and does not
  repeat or reverse the move.
- The database permits at most one unconsumed merge token per source session. V2 lifecycle RPCs
  acquire account, token and session locks in that order so preview/confirm cannot deadlock with
  recovery-code rotation or account deletion.

## Private API

`GET /api/v1/stats/goals?family=...&scope=...` returns the current canonical owner's configuration
or `goal: null`. `PUT /api/v1/stats/goals` strictly accepts:

```json
{
  "family": "draw",
  "scope": "all",
  "targetActiveDays": 4
}
```

`DELETE /api/v1/stats/goals?family=...&scope=...` removes that configuration and is idempotent.

- Unknown keys, unsupported family/scope pairs, fractional targets and values outside 1..7 return
  `400 INVALID_TRAINING_GOAL` without changing the saved goal.
- PUT and DELETE reject cross-origin mutations. No client owner, progress, achieved flag, week
  boundary, rule version or entitlement field is accepted.
- Successful and error responses use `Cache-Control: private, no-store` and `Vary: Cookie`.
- The Stats aggregate response includes a `weeklyGoal` projection for its active family/scope:
  family, scope, nullable target, completed days, achieved state, Monday/Sunday date keys and rule
  version. The completed count must equal the dashboard's canonical `currentWeek.completedDays`.

## UI contract

The existing Current UTC week card owns the goal controls. Scope tabs remain the only way to
select which configuration is being viewed.

- With no target, the card shows the current active-day count and a compact “Set a weekly goal”
  form.
- The form uses a labelled native select for exact choices 1–7, Save and Cancel actions, and a
  sentence explaining that the setting applies only to the current family/scope.
- With a target, the card shows `completed / target active days`, a textual remaining/achieved
  message, Edit and Remove actions, and the existing seven-day detail grid.
- Progress uses `max=targetActiveDays`, clamps the visual value at the target, and has an accessible
  text equivalent that preserves the true completed count.
- Saving, removing and errors use `aria-live`; controls remain disabled only during their own
  request. A failed mutation keeps the last confirmed setting and offers a retryable action.
- Scope changes load the independently saved goal for the new scope. Stale responses must not
  overwrite a newer scope or user action.
- Goal controls are private and never enter Draw, Recall or Build share text/PNG, public rankings,
  public result links, analytics payloads or SEO content.

The implementation uses daisyUI Card, Fieldset/Select, Progress, Button and Alert primitives. The
Select is preferred to a Range because 1–7 is a small exact domain and must remain clear with
keyboard and screen-reader input.

## Responsive, accessibility and SEO acceptance

- At 1280×720 and 390×844, the document root has no horizontal overflow. Controls wrap inside the
  Current week card, remain at least 44px high on touch screens and never force the seven-day grid
  wider than its existing scroll/layout boundary.
- Labels name the active family and scope. Completion is never communicated by colour alone.
- Empty, editing, saving, saved, removal, achieved and request-error states are keyboard reachable
  and have meaningful status text. Focus stays on the initiating control or moves to the first
  field when editing begins.
- `/stats/` remains `noindex, nofollow` and absent from sitemap. The homepage title, description,
  canonical, H1, JSON-LD and favicon are unchanged.

## Verification matrix

- Pure rules: UTC Monday/Sunday boundaries, cross-week reset, leap day, future days, same-day
  de-duplication, all/sub-scope isolation and target 1/7 achieved states.
- Eligibility: Draw, Recall and strict Build facts advance only their own goal; Build legacy and
  damaged rows do not count.
- Persistence: anonymous create/read/update/delete, strict validation, canonical cross-device read,
  idempotent same-value save and private headers.
- Lifecycle: destination-wins and source-inherits merge cases, preview counts/conflicts, token retry,
  export v2, anonymous deletion, account deletion and device revocation.
- Zero-entitlement: setting, editing, removing, viewing and achieving a goal leave every Growth and
  rights field unchanged.
- UI: no-target, edit, saving, saved, achieved, remove and error/retry source contracts; desktop and
  mobile layout contracts; Stats share output remains goal-free.

## Local verification evidence

- Increment 31 focused tests pass 44/44 across goal rules, Memory persistence, merge/export/delete,
  Draw/Recall/Build dashboards, goal-free shares, Account Center, HTTP origin checks and component
  source/SSR contracts.
- The full local suite passes 280/280; `npm run typecheck`, the optimized production build and
  `git diff --check` pass. The production build generates 30 static pages and the private dynamic
  `/api/v1/stats/goals` route.
- Built HTTP integration passes 2/2, including strict PUT validation, private headers, idempotent
  DELETE, all three dashboard projections, canonical account merge/export/delete and homepage/
  private-page SEO boundaries.
- Browser policy blocked the local URL, so real 1280×720 and 390×844 save/edit/remove pixels,
  focus/live-region behavior, root overflow and console state remain a release gate rather than a
  claimed local result.
- Real Supabase staging must apply and roll back `202607180006_stats_training_goals.sql`, inspect
  function/table privileges, validate v1/v2 rolling RPC compatibility, exercise concurrent goal and
  merge writes, and prove cascade deletion before deployment.

## Explicit non-goals

- Consecutive-day Streaks, score/points/win-rate targets, reminders or push notifications.
- Rewarding a goal, share-to-unlock, purchases, subscriptions, ads or tradable benefits.
- Public goals, public profiles, Challenge/Party synchronization or leaderboard goal badges.
- Historical weekly goal snapshots, rollover credit, calendar editing or production aggregate
  caches. These require separate contracts and evidence.
