# Growth Hub Specification

## Status

- Increment: 40.
- Rules version: `growth-hub-v1`, reading the existing `growth-v2` ledger.
- Scope: a private, standalone `/growth/` view over existing valid-play progress, pending claims, Archive Keys and active Pack access.
- Release status: local UI/API implementation, automated tests, production build, HTTP/SEO checks, and the post-fix 1280×900 / 390×844 real-browser pass are complete. Real Supabase staging and production deployment remain pending.

## Product intent

The Growth Hub gives a player one stable place to understand how free play expands Vexle. It must answer, without requiring a fresh result screen:

1. How many verified plays and Growth steps have been saved?
2. What is the next permanent Pack chance and how far away is the 12-step guarantee?
3. How much of today's shared Practice-family cap has been used?
4. How many Archive Keys and pending Pack choices exist?
5. Which Packs are currently usable, and is that access permanent or a Daily Bounty grant with an exact expiry?

The page is explanatory and private. It is not a shop, subscription page, referral program, paid currency wallet or probability booster.

## Route and discovery

- Add `/growth/` with a static, cookie-invariant server shell and a hydrated private client panel.
- Add `Growth` to the primary navigation and footer. Existing result-level `GrowthRewardPanel` instances link to the standalone overview.
- The page has one visible `h1`, a unique title and description, canonical `/growth/`, and `noindex, nofollow`.
- `/growth/` does not enter `sitemap.xml`; no personalized values appear in metadata, JSON-LD, SSR/RSC payloads, analytics parameters or outbound links.

## Authoritative data

- `GET /api/v1/growth` remains the sole page loader and returns only the current canonical owner's `GrowthStateResponse`.
- The client never calculates or submits probability, guarantee state, candidate order, ownership, expiry or Archive balance.
- Display fields come directly from `progress`: `eligiblePlayCount`, `totalGrowthSteps`, `growthStepsSinceUnlock`, `practiceStepsToday`, `practiceDailyCap`, `nextAccessChancePercent`, `stepsToGuarantee`, `archivePlayRemainder`, `archiveKeys`, `pendingClaimCount` and `ruleVersion`.
- The page explains why plays may not count using the frozen server reason set: missing interaction, too fast, timed out, shared Practice cap reached or risk rejected. It does not invent a last-play reason when no result award is available.

## UI states

- The static shell introduces valid play, the shared Practice-family cap, the 12-step guarantee and the five-play Archive Key cadence.
- While the private request is pending, render a named loading state inside the Growth card; do not leave an empty page.
- On load failure, keep the shell and show a visible error plus an explicit `Try again` button.
- The loaded overview uses daisyUI Stats for verified plays, total Growth steps, next Pack chance and Practice usage; daisyUI Progress shows `growthStepsSinceUnlock / 12`.
- Archive Key balance and pending choices use visible Badges/text. Empty pending/access states are explicit and do not imply a failure.
- Pending claims preserve the existing up-to-three candidate Cards and one default Button per candidate.
- Active access distinguishes:
  - `progress_milestone`: permanent starter milestone;
  - `play_unlock`: permanent valid-play unlock;
  - `bounty`: temporary Daily Bounty access with the server-provided `endsAt` rendered as an exact UTC expiry.
- Expired temporary grants are excluded by the service and must not be rendered from stale client assumptions.

## Mutations and safety

- Loading, reloading, navigating, expanding access, opening a Pack, or reading rules creates no Growth step, roll, claim, Archive Key, Bounty fact, Sticker or Trophy.
- The only Growth Hub mutation is a user's explicit selection of one already-saved pending claim candidate.
- `POST /api/v1/growth/claims/:claimId` requires a same-origin request, a bounded strict JSON body containing only `packKey`, a UUID claim ID and the canonical owner session.
- All success and error responses for both Growth endpoints use `Cache-Control: private, no-store`, `Vary: Cookie` and `Referrer-Policy: no-referrer`.
- Claim retries are idempotent and return the original grant. A conflict remains visible and does not remove unrelated pending claims.
- The page never exposes raw roll values, database source keys, session/account IDs, internal result IDs or Bounty claim IDs.

## Accessibility and responsive behavior

- Loading and mutation status is announced; errors use `role="alert"`.
- Every claim and retry control is a semantic button with a minimum 44px touch target.
- Progress has adjacent textual values so color or bar length is never the only signal.
- At 720px candidate Cards stack; at 540px headings, Stats and owned rows stack.
- At 390×844 the document has no root horizontal overflow and all primary controls remain visible without horizontal scrolling inside the main content.

## Verification gates

- Component tests cover loading, error/retry, empty and populated projections, all three access sources, UTC expiry copy, candidate claim and zero-commercialization wording.
- Route tests cover private headers on success and representative errors, missing/cross-origin writes, byte bounds, strict JSON and invalid claim IDs.
- Production build HTML with and without arbitrary Cookie is byte-identical, contains one generic `h1`, has `noindex, nofollow`, and contains no progress, claim, grant, result or owner data.
- `/growth/` is absent from sitemap; the existing home SEO baseline is unchanged.
- Real browser QA covers desktop and 390×844 loading/loaded/error-safe layouts, keyboard focus, ≥44px actions, zero root overflow and zero console warning/error.
- Full tests, typecheck, production build and `git diff --check` must pass before the increment can be described as locally complete.

## Current local evidence

- The production build was exercised at 1280×900 and 390×844 after changing the daisyUI Stats flow to an explicit row layout.
- Both viewports retained the intended four-column desktop / single-row mobile projection without document, main, or Stats horizontal overflow; primary controls measured at least 44px and browser console/page errors were zero.
- The document returned HTTP 200 with one generic H1, the expected `noindex, nofollow`/canonical contract, and no analytics requests. This completes the local browser gate without implying Supabase staging or deployment.
- The final integrated repository regression passes 491/491 tests together with TypeScript, production build, and diff checks.

## Out of scope

- Purchasing, subscriptions, ads, virtual currency, referral bonuses, sharing rewards, odds boosts or paid skips.
- New probability rules, a new ledger, a second claim source, reward rerolls or client-side candidate generation.
- Party Growth, admin correction UI, Event Encore, cosmetics, public Profile, OAuth, notifications, CMS or production deployment.
