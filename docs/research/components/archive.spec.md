# Archive component contract

## Product rule

- Every five server-validated plays grants one non-expiring, non-transferable Archive Key.
- One Key permanently unlocks one completed UTC Daily for the current anonymous browser session.
- Archive results enter Stats, replay, PNG and signed sharing with an explicit Archive label.
- Archive results never enter the original Daily ranking, Daily percentile, Daily streak, or the play-reward ledger.

## Routes and states

- `/archive/` is personalized and `noindex, nofollow`.
- Increment 58 supersedes the original fixed recent-list projection with
  `docs/research/components/archive-discovery.spec.md`: the first response remains bounded to 30 rows, while
  month/status/search filters, three versioned featured dates, signed stable cursors, automatic continuation,
  and a visible `Load older dates` fallback cover the full supported history.
- Locked rows hide the country and show the one-Key cost.
- Unlocked rows reveal the country and link to Play; completed rows link to Review.
- Zero-Key state explains `n / 5` valid-play progress and links back to play. Valid play is the only route to another Key.
- `/archive/:dateKey/` loads only a server-authorized historical puzzle and reuses the Draw canvas, palette, eraser, scoring, compare, replay, and share surfaces.

## Unlock dialog

- Native `dialog` with daisyUI Modal, Card, Alert and Button primitives.
- Opening a locked date creates one client UUID. Retry keeps that UUID until success or the user chooses another date.
- Confirmation says the access is permanent for this browser and that ranking/streak do not change.
- Backdrop and Cancel close only while no request is in flight.

## Server authority and idempotency

- `POST /api/v1/archive/unlocks` accepts only `{ dateKey, requestId }`; country and flag are derived by the server.
- The database locks `play_progress`, checks `(session_id, request_id)` and `(session_id, date_key)`, then inserts the unlock and decrements one Key in the same transaction.
- Same request/same date and a new request for an already unlocked date return the saved unlock without another decrement.
- Reusing one request ID for another date returns `ARCHIVE_REQUEST_CONFLICT`; an empty balance returns `ARCHIVE_KEYS_EMPTY`.
- Current/future dates, malformed dates, and dates before the supported archive epoch are rejected.
- Result storage uses `mode=archive` plus a partial unique index on `(session_id, date_key)`.
- Completion binding verifies result owner, mode, and date. Puzzle recovery repairs a saved result whose binding was interrupted after the result commit.

## Privacy, SEO and deletion

- Locked API list records do not expose country or flag code.
- Archive pages and signed share pages are not indexable; no Archive URL is added to the sitemap.
- Signed Archive shares may reveal historical country, drawing, score, grade, and date because the original Daily has already ended.
- Deleting anonymous session data removes Archive results, unlock rows, Key balance, drawings, and replay timelines.

## Responsive contract

- Desktop: two-column hero, split Key balance, four-column date rows.
- Mobile: one-column hero and balance; date metadata/badge stack while Play/Unlock stays a full-height right action.
- Header navigation remains horizontally scrollable below 540px.
- No horizontal page overflow at 375px.

## Verification

- Service tests: earn, spend, duplicate request, duplicate date, request conflict, insufficient balance, date validation, result restore, Stats isolation, share, deletion.
- HTTP test: CSRF rejection, first unlock 201, duplicate 200, result submit/deduplicate, Archive Stats, public signed share, deletion cascade.
- Browser QA: desktop list/dialog/unlocked play/result and 375px list/play/result, console errors, horizontal overflow and focus behavior.
