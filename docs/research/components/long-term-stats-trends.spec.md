# Increment 57 — Long-Term Stats Trends

## 1. Executive Summary

**Problem Statement:** Vexle currently explains today, seven days, thirty days, and all time, but it cannot show whether a player is improving across calendar months or against the same point last year. The existing short windows also do not define a stable projection that can later be rebuilt into production aggregates.

**Proposed Solution:** Add a versioned, private `long-term-trends-v1` projection to every Draw, Recall, and Build Stats scope. It derives twelve UTC calendar months, rolling ninety-day comparison, and fair month-to-date year-over-year comparison from the same verified source facts already used by each family, then renders one shared responsive panel without creating a reward, public profile, or second statistics ledger.

**Success Criteria:**

- Every supported family/scope returns exactly twelve chronological UTC month buckets ending in the current month.
- Rolling ninety-day and year-over-year comparisons use non-overlapping, explicitly bounded UTC windows and return `null` rather than inventing a comparison when either side has no valid activity.
- Draw remains 0–100 average score, Recall remains 0–450 average points, and Build remains 0–100 solve rate with average attempts as secondary context; no family values are combined.
- The projection is deterministic from a frozen source snapshot, contains no session/result/run identifiers, adds no mutation, and its serialized `longTerm` object remains under 8KB.
- At 390 CSS pixels the document has no horizontal overflow, the twelve-month Table scrolls only inside its wrapper, and every existing actionable control remains at least 44px high.

## 2. User Experience & Functionality

**User Personas:**

- Returning learner with several months of Draw, Recall, or Build history.
- New player who needs an honest empty state instead of a fabricated improvement claim.
- Privacy-conscious recovery-profile user whose canonical history may span browsers.

**User Stories:**

- As a returning learner, I want to compare the last ninety days with the previous ninety days so that I can see a durable direction beyond a good week.
- As a long-term player, I want a fair current-month versus same-month-last-year comparison so that partial months are not compared with full months.
- As a player switching between Draw, Recall, Build, and their scopes, I want the long view to keep the correct scale and source rules so that different games are never collapsed into one score.
- As a new player, I want missing history labelled clearly so that the product never implies progress it cannot prove.

**Acceptance Criteria:**

- The panel appears after the existing performance windows and before the thirty-day chart in all three families.
- Header copy names the active family/scope, UTC basis, twelve-month range, and `long-term-trends-v1` rules version.
- Three Stats show current ninety-day primary value, change versus the prior ninety days, and active months out of twelve.
- A twelve-column visual chart uses the family primary metric and includes a complete screen-reader list/table equivalent.
- The Table lists month, completed plays/runs, active days, primary metric, and family-specific secondary metric.
- Year-over-year compares current month day 1 through today with the same month/day range one year earlier. If either period has no valid entries, it says that a fair comparison is not available.
- Empty views preserve all twelve zero-activity month rows but show em dashes for metrics and an informational Alert.
- Changing family or scope reuses the existing Stats request and atomically replaces the whole projection; stale requests cannot overwrite the current view.

**Non-Goals:**

- Forecasting, AI coaching, causal claims, percentile prediction, streak repair, or recommended play targets.
- Public sharing, ranking publication, profile fields, notifications, email, push, badges, rewards, commercial offers, or entitlement changes.
- A persistent aggregate table, background worker, cache invalidation system, or production warehouse in this increment.
- Combining Draw, Recall, and Build values into a universal score.

## 3. AI System Requirements (Not Applicable)

This feature uses deterministic arithmetic only. It does not call a model, generate advice, classify users, or infer missing history. Evaluation is exact fixture comparison across UTC/month/leap-year boundaries.

## 4. Technical Specifications

**Architecture Overview:**

1. Existing Stats services load the canonical owner source rows from the active database adapter.
2. Existing family validators and scope filters determine eligible Draw results, Recall runs, and Build runs.
3. A pure `long-term-stats-trends.ts` projector receives normalized `{ dateKey, primary, secondary }` facts plus family/scope metadata and server `now`.
4. It emits `long-term-trends-v1`: coverage, twelve month buckets, rolling ninety-day comparison, and fair month-to-date year-over-year comparison.
5. The existing private `/api/v1/stats/me` response includes the projection; `LongTermStatsTrends` renders it without a second fetch.

**Integration Points:**

- Draw: `buildStatsDashboard()` after existing mode filtering; primary is average server score, secondary is best server score.
- Recall: `buildRecallStatsDashboard()` after `recall-v1` integrity filtering; primary is average points, secondary is best points.
- Build: `buildBuildStatsDashboard()` after strict completed-run validation; primary is solve rate, secondary is average attempts.
- Account merge/delete remain inherited from the source facts. No summary row requires separate merge, export, or deletion logic.
- A future production aggregate may implement the exact same versioned response, but it must prove byte-for-byte parity against this source projector before replacing it.

**Security & Privacy:**

- Projection input is canonical-owner private data; output contains only UTC period keys and aggregates of the active scope.
- No owner/session/account/result/run/device/provider/capability identifier, country history, drawing, exact completion time, or OAuth data is returned.
- `/stats/` stays `noindex, nofollow` and absent from sitemap; the API remains `private, no-store`, Cookie-varying and `no-referrer`, and the feature adds no Analytics event.
- Future dates, malformed dates, out-of-range family metrics, incomplete runs, legacy/unverifiable runs, and wrong-scope facts fail closed under their family rules.
- Reading or rendering trends cannot call Growth, reward rolls, guarantee, Archive, Pack grant, Sticker, Trophy, ranking, sharing, or profile mutations.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP: pure projection, all three families/scopes, shared panel, tests, desktop/390px browser verification.
- v1.1: real Supabase source parity, query plans, long-history P95/RSS, payload budget, and two-account merge/delete concurrency verification.
- v2.0: optional rebuildable monthly aggregate/cache with explicit revision, invalidation, backfill, drift audit, and source-parity gate.

**Technical Risks:**

- Calendar bugs around leap years and partial-month year-over-year windows; mitigate with exact UTC boundary fixtures.
- Sparse history can make percentage changes misleading; show absolute point changes only when both sides contain valid activity.
- Build solve rate can swing on one run; always show completed count and average attempts beside the rate.
- Loading all historical facts may become expensive; keep this pure projector as the correctness oracle, then require any future aggregate to match it before rollout.
