# Account Center component specification

> **Current product override — 2026-07-21:** the player Account uses one first-party “username or email” identifier, password and password confirmation. The identifier is not verified and no mail, code, magic-link, or email-reset flow exists. Anonymous players retain Guest Play. Connected accounts expose credentials, Daily Draw ranking consent/name, linked browsers, export, sign-out, deletion, My Vexle and the implemented social sections. Google, Apple and recovery-code controls are not rendered. Advanced product surfaces are enabled by default; the advanced-surface flag is an explicit emergency rollback only. The older recovery/OAuth sections below are retained as historical compatibility contracts, not current UI requirements.

## Purpose

`/account/` is an optional first-party password identity and data-control surface. It must never gate
Daily Draw or Practice. It introduces no price, payment, subscription, purchase, email-delivery, or
verification state.

The password-account migration and current Account UI override the player-facing portions of Increment 56.
OAuth/provider and recovery-code records remain server compatibility only; they cannot reintroduce controls
without a new explicit product decision.

## States

### Loading

- Keep the page H1 and recovery explanation visible.
- Mark the section `aria-busy=true` and show one rectangular skeleton for private data.
- API responses are `private, no-store`; no account payload is server-rendered into indexed HTML.

### Anonymous browser

- Show a five-value private summary: Draw results, Stickers, growth steps, Archive Keys and weekly
  training goals. Recall and Build counts remain available to merge/export, but no combined record
  count becomes a combined score; every Stats family keeps its own scale.
- `Create recovery profile` is explicitly optional and preserves current browser data in place.
- `Connect with a recovery code` accepts six groups of four characters with separators ignored.
- Warn that the code is a bearer secret; never label it a Google/Apple login.
- A valid code must open a non-destructive preview before confirmation.

### Recovery code shown once

- Render the full code in a Warning Alert and make it selectable.
- Offer `Copy code`; copying is a convenience and must not send analytics containing the code.
- Require `I saved it somewhere private` before dismissing the only full-code view.
- Later connected views show only the final four-character hint.

### Merge preview

- Use an overflow-safe Table with rows for saved Draw results, Recall/Build runs, weekly training
  goals, Stickers, Pack flags, Archive days, growth steps, and play-earned access.
- Columns are `This browser`, `Recovery profile`, and `After merge`.
- Say `No changes yet`, show the token expiry time, overlap count, and all server rules.
- Destination Daily/Archive records remain authoritative. Collection progress is unioned; saved
  reward rolls do not run again; Stats/Streak are recalculated from the canonical timeline.
- Destination Daily Recall remains authoritative on same-date conflicts. Draw and Recall Stats/Streak
  are recalculated independently; no 0–450 Recall value is folded into a Draw percentage.
- `account-merge-v2` keeps the recovery profile's target for a conflicting `(family, scope)` weekly
  goal and inherits non-conflicting browser goals. It merges configuration, never progress counters;
  all goal progress is recalculated from the canonical timeline.
- The preview discloses nickname conflicts and the final Draw/Recall public visibility choices before
  confirmation. Previewing a merge does not publish either ranking.
- `Cancel` discards the client preview only. `Confirm and connect` submits the opaque one-time token.

### Connected profile

- Identify the method as a recovery profile, show linked-browser count and recovery hint.
- Show only explicitly configured Google/Apple methods and only their provider labels/connected state;
  never import or expose provider email, name, avatar or token. State that the public Vexle Ranking name
  remains separate from recovery/provider identity. The same public name may appear on both boards, but `Show my Draw ranking`
  and `Show my Recall ranking` are independent choices.
- List linked browsers without device fingerprints, user-agent labels, raw session IDs, or location.
  The response exposes only a random revocation ID, linked time, last-active time, current state,
  and primary state.
- `Rotate recovery code` opens a Modal and requires exact `ROTATE`. The replacement code follows
  the same one-time display contract; the old code and every pending merge preview become invalid.
- A non-primary linked browser can be disconnected individually after a confirmation Modal. If it
  is the current browser, clear its session cookie and return it to a fresh anonymous profile.
- The primary browser owns the canonical data key and cannot be disconnected individually in this
  schema; full profile deletion remains the explicit way to remove that canonical copy.
- `Export my data` downloads JSON locally using Blob/object URL and then revokes the URL.
- `account-export-v2` includes only explicit user-facing goal fields (`family`, `scope`, target,
  rules version and timestamps), never the owner session ID.
- `Delete profile` opens a Modal, describes all-device scope, and requires exact `DELETE` input.

## Ranking consent and canonical profile contract

- The canonical profile stores one optional NFKC-normalized public display name plus two independent
  booleans: Draw `rankingVisible` and Recall `recallRankingVisible`.
- Draw visibility never implies Recall visibility and Recall visibility never implies Draw visibility.
  Neither may be inferred from an OAuth name, recovery code, equipped Sticker, completed run or merge.
- The Account page may summarize both choices and link to their boards, but joining a board happens
  through that board after its own completion gate. Leaving either board is always available and does
  not require completing today’s game.
- Changing a shared public name while either board is visible must explain that the visible boards use
  the new name. Unchecking one board leaves the other flag unchanged.
- Merge uses the destination nickname and visibility choices as authoritative. The legacy versioned rule
  may inherit a source nickname/Draw choice only when the target has no public profile; source Recall
  consent is reset and must be explicitly enabled again after merge. It must never derive Recall consent
  from Draw consent or broaden visibility through a boolean union.
- Merge confirmation is atomic: Recall runs and visibility move to the canonical owner together, and
  public lists cannot expose an intermediate source/target duplicate.
- Account export includes the user-facing public name and both visibility choices, but excludes
  case-folded uniqueness keys, internal session/ranking tie-break keys and recovery/merge secrets.
- Weekly goals are private canonical-owner settings. They are absent from public rankings and share
  assets, do not affect either visibility choice, and follow destination-wins/source-inherits merge
  semantics independently for every `(family, scope)`.
- Private Recall deep analysis adds no stored profile object: connected browsers derive it from the
  canonical Recall runs/rounds, export already contains those source records, and a confirmed merge
  recomputes the timeline instead of merging client summaries or cursors.
- Full profile deletion clears the public name, both visibility flags, Draw results, Recall/Build data,
  weekly goals and cached public rows, so private analysis becomes empty. Anonymous deletion has the
  same scope for that unconnected browser session.

## Responsive and accessibility contract

- All controls have a minimum 44px target.
- At or below 900px, the hero and two action cards stack.
- At or below 720px, the Stats module becomes two columns, cards use compact padding, actions
  become full-width, and the merge Table scrolls inside its own wrapper without widening the page.
- At or below 390px, Stats and code actions become one column.
- The page has one H1; cards and Modal use H2. Notices use `status` or `alert` based on urgency.
- Native Dialog keeps Escape/backdrop dismissal. Destructive confirmation is never enabled until
  the required text matches exactly.

## API and security contract

- `GET /api/v1/account/me`
- `POST /api/v1/account/recovery`
- `POST /api/v1/account/recovery/rotate`
- `DELETE /api/v1/account/devices/:deviceId`
- `POST /api/v1/account/merge-preview`
- `POST /api/v1/account/merge-anonymous`
- `POST /api/v1/account/export`
- `DELETE /api/v1/account`
- `GET|PUT|DELETE /api/v1/stats/goals`
- Every mutation compares the complete normalized origin. Recovery and merge secrets are HMACed server-side.
- Device IDs are random revocation identifiers, not session IDs. Revocation rechecks account
  ownership server-side and rejects the primary data browser.
- Rotation atomically replaces the HMAC/hint and deletes all pending merge tokens for the account.
- Merge preview is non-destructive; token lifetime is ten minutes; commit is atomic and idempotent.
- Account export excludes session IDs, recovery hashes, and merge tokens.
- `account-export-v2` contains a whitelist projection of weekly goals; full profile/anonymous deletion
  cascades all goal rows. Neither operation creates or advances goal progress.
- Account export preserves Draw and Recall visibility as distinct user choices; it does not export
  internal uniqueness or ranking-order keys.
- Private Recall analysis reads are `private, no-store`, contain no internal owner/run IDs, and are
  recalculated from the canonical source after merge, export, or deletion lifecycle changes.
- Account deletion covers the canonical copy and every linked browser, including Recall/Build data,
  weekly goals and both public-ranking choices.
- Account, Stats and ranking reads are `private, no-store`. Joining/leaving a board, merging, exporting
  or deleting never changes Growth steps, probability, guarantee distance, Archive Keys, access grants,
  Stickers or Trophies.
- Stats goal reads and mutations affect only the current canonical owner's selected family/scope target;
  every success/error is `private, no-store`, and mutations never alter entitlements.

## SEO contract

- `/account/` is `noindex, nofollow` and is absent from `sitemap.ts`.
- Adding the navigation link must not change homepage title, description, canonical, H1, JSON-LD,
  or body copy.

## Explicit non-goals

- Provider profile import, public Profile URL, real-name publication and social follower/friend graphs.
- League, Challenge, Party membership, comments, reports, moderation and appeals.
- Combining Draw 0–100 and Recall 0–450 into one account score.
- Using ranking visibility, recovery, export or sharing as a Growth or access-right input.
