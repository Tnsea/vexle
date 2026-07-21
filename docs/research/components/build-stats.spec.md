# Classic Build Stats Component Specification

## Purpose and scope

Increment 29 adds a third, explicitly discriminated Stats family at
`/stats/?mode=build&buildMode=all|daily|practice|packs|archive`. It gives the current canonical
anonymous owner a private record of completed Daily, Practice, Pack, and Historical Archive Classic Build runs without
mixing six-attempt outcomes into Draw percentages or Recall points.

Increment 30 hardens the Supabase source read without changing that product contract. A versioned,
service-role-only RPC returns completed runs and their attempts from one stable PostgreSQL statement
snapshot; the adapter rejects schema/snapshot mismatches and attempts outside the returned run set.

Increment 31 adds an optional private 1–7 day weekly active-day goal for each Build scope. The
target is stored, while progress is derived from the same strictly eligible current-week runs; it
does not store a counter, create a Build Streak or change entitlement rules.

The feature covers aggregate solve/attempt performance, four UTC windows, a continuous 30-day
series, the current UTC week, a seven-bucket attempt distribution, signed snapshot history and a
local aggregate share card. It does not create a public Build profile, ranking or result link.

## Authoritative source and strict eligibility

- `build_runs` supplies owner, puzzle/mode metadata, saved flag/Pack provenance, rules version,
  completion state, attempt count and server timestamps. `build_attempts` supplies the submitted
  template, complete palette map, stored score, shape result, feedback and submission timestamp.
- Only the current canonical owner is read. The client never submits an owner, run ID, score,
  status, completion time or aggregate.
- A candidate must be `won` or `failed`, use `classic-build-v1`, have a valid completion timeline
  and have mode metadata that agrees with its saved puzzle:
  - Daily: legal `dateKey`, `daily:{dateKey}:{flagCode}`, no Pack fields.
  - Practice: `practice:{flagCode}`, no Daily or Pack fields.
  - Pack: `pack:{packKey}:{position}:{flagCode}`, saved `packKey` and saved content version.
  - Archive: legal historical `dateKey`, `archive:{dateKey}:{flagCode}`, no Pack fields.
- Attempts must be contiguous from 1, equal `attemptsUsed`, remain within the run timestamps and
  use a valid `flag-template-set-v1` template with every numbered region assigned one of the eight
  palette colours.
- The server resolves the exact saved `(flagModelVersion, canonicalAssetHash)` against frozen
  `flag-model-v1`, `flag-model-v2` or `flag-model-v3`, then recomputes every score, shape result and
  ordered `correct | misplaced | absent` feedback entry. It also recomputes best/final score and
  verifies the terminal state: a win ends on the first 100; a failure has six attempts and no 100.
- Missing provenance is counted separately as `legacyRuns`; malformed, unknown, mismatched or
  internally inconsistent records count as `excludedRuns`. Neither category enters KPIs, trends,
  distributions or history. Current content is never substituted and described as an exact
  historical revision.
- Private Stats eligibility is independent of Growth eligibility. An internally consistent run
  under 750ms or over 30 minutes remains in Stats even though it did not earn a Growth step.
- Pack runs do not re-check current access, but their saved `packKey + contentVersion + position +
  flagCode` must resolve against a registered frozen Pack manifest. Unknown versions, removed Packs
  without a retained manifest and mismatched positions fail closed as damaged rows. A Pack version
  must therefore be copied into the immutable registry before its live definition is replaced or
  removed; current content is never substituted for an unknown historical revision.
- Reads are pure derivations. They never call completion repair, Growth, Pack score recording,
  Archive, Collection, Sticker or Trophy writes.

## Aggregate API and scale contract

`GET /api/v1/stats/me?mode=build&buildMode=all|daily|practice|packs|archive` returns a
`BuildStatsResponse` whose dashboard has `kind="build"` and `activeMode="build"`.

- `buildMode` defaults to `all`. An unsupported scope returns `400 INVALID_BUILD_STATS_MODE`.
  Supplying `buildMode` for another family returns `400 BUILD_STATS_MODE_NOT_APPLICABLE`; Recall
  and Build subfilters cannot be combined.
- `scoreScale` declares attempts `1..6`, scores `0..100` and
  `rulesVersion="classic-build-v1"`. The UI must not infer the domain from observed values.
- Overview has six visible measures: Completed runs, Solved, Solve rate, Average tries, Average
  best score and First-try solves. `excludedRuns` and `legacyRuns` provide integrity context.
- Periods are Today, 7 Days, 30 Days and All Time. Each includes completed runs, wins, solve rate,
  average attempts and average best score. Finite windows compare solve-rate percentage points to
  the immediately preceding equal-length window; missing comparison data returns `null`.
- Daily runs are bucketed by authoritative `dateKey`; Practice, Pack, and Archive use the UTC date of
  `completedAt`.
- `recent30Days` always contains 30 ordered UTC dates. Quiet days remain present with zero counts
  and nullable rates/averages. The visual chart uses solve rate from 0–100%; its accessible text
  also reports wins, completed runs, average attempts and average best score.
- `currentWeek` is Monday through Sunday UTC and reports completed active days among elapsed days.
  It is not a new Build Streak.
- `weeklyGoal` reports the current Build scope's nullable target, derived completed active days,
  UTC week boundaries and achieved state under `weekly-active-days-v1`. Legacy/damaged runs never
  advance it, and multiple valid runs on one UTC day still count once.
- `attemptDistribution` is exactly seven entries: solved in attempts 1 through 6, then not solved
  after all six. Non-empty percentages use deterministic remainder allocation and total 100.0%.
- `buildModes` contains All Build, Daily Build, Practice Build, Pack Build, and Archive Build. The global Build
  count contains only strictly valid completed runs and does not change `All Draw` or Pack Draw.
- Empty views use `null`/`—` for rates and averages; they never fabricate 0% performance.

All successful and error responses use `Cache-Control: private, no-store` and `Vary: Cookie`.

## Signed private history

`GET /api/v1/stats/build/history?mode=all|daily|practice|packs|archive&limit=1..24&cursor=…`
returns reverse-chronological verified history for the same scope.

- The default page is eight runs and the maximum is 24.
- Ordering is `(completed_at DESC, id DESC)`. The HMAC cursor contains a version, immutable
  `snapshotAt`, offset, query hash and source hash; its signature also binds the canonical owner.
  A changed owner, scope, page size, source record, payload or signature returns
  `400 INVALID_BUILD_STATS_CURSOR` instead of duplicating or skipping history.
- History returns country/flag, mode, saved Pack title/content version, outcome, attempts used,
  best/final score, UTC completion time and an expandable list of attempt score, shape result and
  counts of correct/misplaced/absent feedback.
- It does not return internal run/session/account/attempt IDs, raw template IDs, submitted region
  colours, canonical hashes, exact per-attempt timestamps, Growth state, probability, guarantee,
  Archive Keys, Pack grants or collection ledgers.
- `excludedRuns` and `legacyRuns` explain why the verified history total can be lower than the raw
  stored run count.

The Supabase reader fetches the owner snapshot and attempts in bounded batches rather than issuing
one query per run. Memory and Supabase implementations must keep the same owner, snapshot, sort and
deep-copy semantics.

## UI contract

- Level one is the family tablist: Draw, Recall and Build. Level two appears inside Build and
  contains All, Daily, Practice, Packs, and Archive. Both use roving keyboard focus with Left/Right,
  Home/End, Enter and Space and point to the active Build tabpanel.
- The Build hero uses solve/attempt language, never Draw Grade, Daily Draw Streak, Recall Rank,
  `/450` or an 85-point reference line.
- The main page renders the six overview measures, four period cards, 30-day solve-rate chart,
  current-week completion, seven attempt buckets, seven recent active days and private history.
- The shared `TrainingGoalPanel` provides an exact 1–7 day select plus save, edit and remove actions.
  Its state is keyed to the active Build scope so a stale request cannot overwrite a later scope.
- A completed Daily, Practice, Pack, or Archive Build result provides `View Build stats` and opens the
  matching `buildMode` scope.
- History uses a desktop table and a mobile list; each run uses native `details/summary` for its
  attempts. Loading, empty, stale-data error, retry and Load more states remain keyboard reachable.
- The integrity notice says damaged rows were excluded and legacy rows lack an exact saved revision.
- The private history heading visibly states `Private · no rewards`.

## Local aggregate sharing

- Build has its own Share Center. It offers Web Share when available, Copy summary, Download
  1080×1350 PNG and a selected read-only text fallback when Clipboard or system sharing fails.
- The card and text contain only the selected scope, completed runs, wins/solve rate, average
  attempts, average best score, first-try solves and aggregate 30-day attempt trend.
- They exclude countries, flags, structures, colours, feedback, exact timestamps, internal IDs,
  model data, account details, weekly goals, Growth and rights. No history item becomes a share target.
- PNG generation happens in the browser and is not uploaded. Preview Blob URLs are revoked on
  replacement/unmount, and opening the modal resets its internal scroll position.
- Build Stats sharing does not create a signed/public Stats URL or a server-hosted image.

## Privacy, account, deletion and zero-entitlement boundary

- Stats works for an anonymous browser without a login. A connected recovery profile reads the
  merged canonical owner and recomputes from deduplicated runs/attempts; it never adds client
  summaries or reruns saved random outcomes.
- Account export may contain the underlying Build records. Stats and share projections omit
  session/account secrets and internal database IDs.
- Account merge keeps the destination `(build, scope)` goal on conflicts and otherwise inherits the
  source setting; progress is recomputed from the canonical timeline. Export uses explicit goal
  fields and deletion cascades the setting.
- Deleting anonymous data or a recovery profile cascades the underlying Build records and goals,
  making aggregate/history views empty.
- Opening Stats, changing either tab level, loading history, expanding attempts, retrying,
  paginating, previewing, copying, downloading or system sharing does not increase Growth steps,
  probability, the 12-step guarantee, Archive Keys, Pack access, Stickers or Trophies.
- The feature adds no purchase, subscription, advertising, paid redemption, tradable right or
  share-to-unlock path. Rights continue to come only from valid play and the existing server rules.

## Responsive, accessibility and SEO acceptance

- Required viewports are 1280×720 desktop and 390×844 mobile. The document root must have no
  horizontal overflow; wide charts and tables may scroll only inside their wrappers.
- At narrow widths the two tablists remain distinguishable, overview/period cards reflow, desktop
  history/recent tables switch to lists, and primary controls stay at least 44px high.
- The goal form becomes a single column at 390px; status/error updates use live regions, controls
  have accessible names and focus returns to the initiating action after save/remove/cancel.
- Charts have textual equivalents and labels include units; solve state is never expressed by
  colour alone. Empty, loading, error, retry, history expansion and share fallback work with
  keyboard and screen readers. Console warning/error count is zero in required states.
- The feature stays on the existing personalized `/stats/` page, which remains
  `noindex, nofollow` and absent from sitemap. It adds no canonical detail URL or JSON-LD.
- Homepage title, description, canonical, `index, follow`, unique H1, JSON-LD and favicon remain
  unchanged.

## Verification evidence

The focused command

```text
node --import tsx --test tests/build-stats-analysis.test.ts tests/build-stats-dashboard.test.ts tests/build-stats-db.test.ts tests/build-stats-service.test.ts tests/build-stats-panel.test.ts tests/build-stats-share-card.test.ts tests/build-stats-share-center.test.ts
```

passes 28/28. It covers strict win/failure recomputation, Growth-window independence, v1/v2/v3
provenance, registered Pack manifests, legacy/damaged exclusion, four scopes, UTC periods, seven exact
distribution buckets, owner/snapshot database semantics, one versioned snapshot RPC, service-role-only
SQL, malformed/unscoped payload rejection, read-only service behavior, signed cursor tampering/source
invalidation and non-scoped-change stability, field minimization, component structure, aggregate-only
text/PNG and Share Center fallback/cleanup.

Final local evidence also includes full tests 280/280, typecheck, production build and
`git diff --check`; the full suite's HTTP integration 2/2 covers filter combinations, private
headers, account boundaries and zero-entitlement side effects. Runtime HTML preserves the homepage
SEO/favicon baseline and keeps `/stats` noindex/out of sitemap. Responsive source contracts pass,
but the environment security policy blocked live-browser access to the local URL; it was not
bypassed, so real-browser 1280×720 and 390×844 pixels, root overflow and console states remain a
release gate.

## Database and deployment gate

`202607180004_build_stats.sql` adds only the partial index
`(session_id, completed_at DESC, id DESC)` for completed `won | failed` Build runs. It creates no
new business table or browser-visible RLS exception. `202607180005_build_stats_snapshot_rpc.sql`
adds `get_build_stats_snapshot_v1`, a `STABLE`, fixed-search-path, explicit-field RPC executable only
by `service_role`. It reads the owner-scoped run CTE and joined attempts in one statement snapshot;
aggregates and strict eligibility remain derived in Node from canonical run/attempt facts.

`202607180006_stats_training_goals.sql` adds the private goal configuration and versioned account
merge/export compatibility layer. It does not change Build run or attempt eligibility, and a goal
read/write never calls a Build, Growth, Pack or entitlement mutation.

Before deployment, real Supabase staging must verify all three pending migrations and rollback, ordinary
transaction `CREATE INDEX` lock duration, index size, `EXPLAIN` plans, RPC permissions,
same-millisecond ordering, goal owner/RLS isolation, merge destination-wins behavior, and that
concurrent completion/merge/delete exposes only a complete before-state or after-state. The Build
snapshot RPC still builds and transfers the full source JSONB for every page
so strict `sourceHash`, exact total and integrity counters remain O(total). Response size, database
and Node memory, `statement_timeout`, multi-page cursor behavior and end-to-end P95 need capacity
gates. Local mocks and MemoryDB evidence are not a substitute for these checks.

## Explicit non-goals

- Build ranking, percentile, public Profile, public Stats URL, server-hosted image or share analytics.
- A new Build Streak, individual public Build result sharing, or a
  normalized cross-Draw/Recall/Build score.
- Production materialized aggregates/cache/data warehouse, automated abuse decisions or an
  operations correction UI.
- Changes to `classic-build-v1`, `flag-template-set-v1`, the eight-colour palette, Pack access,
  Growth probability/guarantee or existing Sticker/Trophy rules.
- Mexico publication before its authorization and asset gates, OAuth, Challenge, Party, Event or CMS.
