# Recall Deep Analysis Component Specification

## Purpose and placement

`RecallDeepAnalysisPanel` is the private second layer of `/stats/?mode=recall`. It helps the current
canonical browser or linked recovery profile review completed Recall performance by round, flag,
saved Pack version, and historical run. It stays inside the existing Stats page: there is no public
Profile, no run-detail pathname, and no separate shareable analysis URL.

The feature does not change the existing run-level Recall Stats count. Basic Stats intentionally use
minimal completed-run fields; deep analysis separately applies strict run-and-round verification and
can therefore report fewer analyzed runs plus an explicit `excludedRuns` count.

## Information architecture

The panel follows the active All Recall, Daily Recall, Practice Recall, or Pack Recall scope.

1. Header: `Private deep analysis`, privacy explanation, and `Private · no rewards` badge.
2. Overview Stats: analyzed runs/rounds, average Accuracy, average Memory, average response time,
   and Shape-correct percentage.
3. Dimension tabs:
   - `By round`: rounds 1–3 with difficulty, attempts, average points, Accuracy, Memory, response,
     and Shape correctness.
   - `By flag`: country, attempts, average/best Accuracy, Memory, response, Shape correctness, and
     most recent appearance.
   - `By Pack`: saved `packKey + contentVersion` buckets with runs, average/best `/450`, Accuracy,
     and last completion. A missing catalog entry safely displays `Archived Pack`.
   - `Run history`: reverse-chronological pages of eight runs. A native `details` element styled with
     daisyUI Collapse reveals the three rounds without changing the URL.
4. History summary: mode/Pack, UTC completion time, optional Daily date, total `/450`, Recall Rank,
   and Daily Streak. Expanded rows show country, difficulty, points, Accuracy, Memory, exact response,
   and Shape result.

Desktop uses daisyUI Table inside an overflow-safe wrapper. At 540px and below the Table is replaced
by a daisyUI List; each metric remains textual, so colour or position is never the only signal.

## API contract

`GET /api/v1/stats/recall/analysis?mode=all|daily|practice|packs&limit=1..24&cursor=…`

- Default mode is `all`; default page size is 8 and maximum is 24.
- Response is `privacy: "private"`, has an explicit `0..450 points / recall-v1` scale, the full
  scope aggregates, the current history page, and pagination metadata.
- `Cache-Control` is `private, no-store`; `Vary: Cookie` prevents shared-cache mixing.
- Invalid query values return `400 INVALID_RECALL_ANALYSIS_FILTERS`.
- Malformed, tampered, cross-owner, filter-mismatched, or stale-source cursors return
  `400 INVALID_RECALL_ANALYSIS_CURSOR` with a reload instruction.

The signed cursor contains version, fixed snapshot time, offset, filter hash, and opaque source hash.
HMAC uses a server secret and binds the canonical owner; base64url is transport encoding, not
encryption. The cursor never contains a raw run, session, or account ID. New runs after `snapshotAt`
do not enter later pages. A merge/delete or analysis-affecting source change invalidates the source
hash so the user refreshes instead of receiving duplicated or skipped history.

## Strict private eligibility

A run is analyzable only when all of these remain true:

- current canonical owner, `status=completed`, `current_round=3`, `rules_version=recall-v1`, valid
  created/updated/completed ordering, integer total 0–450, non-negative Streak, and valid mode metadata;
- exactly three rounds indexed 1/2/3, with the frozen difficulty, flash duration and multiplier;
- six valid distinct template candidates, a selected candidate, every selected-template region filled
  once from the palette, complete server timestamps, and complete scored fields;
- model version/hash resolve as an exact known pair; the server recomputes Accuracy, Memory, base
  points, final points and Shape from the stored answer, then confirms total and Recall Rank;
- round windows are ordered and every submit belongs to the run completion window.

An internally consistent response below 750ms or above five minutes remains in private history. These
limits affect public-ranking and Growth eligibility, not whether the saved personal record exists.
Legacy null provenance, unknown versions, missing/extra rounds, invalid timing, incomplete answers,
or mismatched calculations fail closed and increment `excludedRuns`; current content is never silently
substituted. Historical Pack runs do not require current access or the current Pack content version.

## Response field boundary

Allowed private product fields:

- scope, scale, aggregate counts and percentages;
- country and flag code;
- saved Pack key/title/content version;
- UTC dates/times, total points, Recall Rank, Daily Streak;
- round number/difficulty/max, points, Accuracy, Memory, exact response milliseconds, Shape result.

Forbidden response fields:

- raw run/session/account IDs or recovery/merge secrets;
- template candidates, selected template, submitted region colours or correct colours;
- flag-model version or canonical asset hash;
- `growth_*`, probability, roll, guarantee, claim, grant, Archive Key, Sticker/Trophy internals;
- database source keys, owner tie-breakers or public-ranking consent.

Country and exact response time are private review fields only. They never enter the aggregate Stats
share card, public Recall share, ranking row, pathname, query analytics, metadata, or JSON-LD.

## Read-only and account lifecycle

- The loader reads `recall_runs / recall_rounds` directly through `getRecallAnalysisRows`; it never
  calls `getRecallRun()` because that completion reader may repair Growth/Pack state.
- Viewing, switching tabs, expanding a run, retrying, or loading more performs no Growth, Pack,
  Archive, Collection, Sticker or Trophy write.
- Analysis is derived, not stored. A confirmed recovery-profile merge recomputes from the canonical
  merged timeline; both linked browsers can read it through canonical owner resolution.
- Account export already contains the underlying Recall run/round records and needs no new analysis
  object. Anonymous/profile deletion removes the sources, after which analysis is empty.
- Concurrent merge/delete or other source revision invalidates an existing cursor and requires reload.

## Loading, empty and error states

- Initial loading uses `aria-busy=true` and a polite status message.
- An empty scope explains that a complete three-round run will create analysis; Pack empty state points
  to Pack Recall without implying paid access.
- A first-load failure is an Alert with `Try again`.
- A later-page or stale-cursor failure keeps the last loaded detail visible and provides
  `Refresh analysis`, which starts a new snapshot instead of retrying the stale cursor forever.
- `Load more runs` states progress as `loaded of total` and disables while requesting.

## Accessibility and responsive acceptance

- The four buttons use `tablist`, `tab`, `aria-selected`, `aria-controls`, and a focusable `tabpanel`.
- History uses keyboard-native `details/summary`; Enter and Space work without custom key handlers.
- Tables have real headings; mobile Lists preserve country, unit, denominator, and metric names.
- Status and failure messages use `status` or `alert` based on urgency.
- All tabs, retry and pagination actions are at least 44px; focus remains predictable after filtering,
  refreshing, expanding, and loading more.
- At 1280×720 and 390×844, the document has no horizontal overflow. Only desktop table wrappers may
  scroll horizontally; the 390px layout is single-column.
- Console warning/error count is zero in empty, populated, expanded-history, pagination, and error states.

## SEO, privacy and analytics

- `/stats/` remains `noindex, nofollow`, has no private canonical detail URL, and is absent from sitemap.
- Private data is loaded client-side and is not emitted into static metadata, Open Graph, Twitter cards,
  JSON-LD, or server-rendered indexable HTML.
- No analysis event contains cursor, run reference, country, points, colours, response time, or private
  owner data. The feature adds no pathname containing an internal ID.
- Homepage title, description, canonical, robots, unique H1, JSON-LD, favicon, and indexability remain
  the established baseline.

## Verification and deferred work

Required tests cover pure validation/aggregation, owner isolation, field whitelist, mode buckets, fast
and slow records, historical model/Pack versions, corrupt and out-of-range timestamp exclusion,
same-millisecond ordering, signed cursor tampering, immutable snapshot, source invalidation, zero
entitlement writes, initial component markup, success/error API cache headers, roving-tab and loading
focus behavior, 1280/390 browser layout, and homepage SEO regression.

Deferred: configurable goals, long-term comparisons, Archive Recall play, database-side
preaggregation/materialized cache, large-history performance tuning, and real Supabase staging migration,
rollback, ordinary `CREATE INDEX` write-lock measurement, RLS/permission, query-plan, high-cardinality,
concurrent merge/delete and retention validation.
