# Draw Challenge Chain History & Explicit Cancellation

## Executive Summary

Increment 37 extends the private Draw Challenge flow with two participant-only capabilities:

1. a private history of every source challenge and rematch attempt in the same challenge chain;
2. an explicit way for an original participant to end an unfinished challenge.

This is the v1.1 step defined by the authoritative Rematch specification. It does not introduce a public profile, friend graph, notifications, leagues, parties, monetization, or public match pages. The existing challenge capability URL remains the entry point, and the public/SEO page remains unchanged.

The increment is accepted locally first. Real Supabase staging lifecycle and capacity validation remains a release gate and is not bypassed by this document.

## Problem Statement

The current flow lets two people complete a source challenge and start a rematch, but it treats each capability URL as an isolated page. Participants cannot understand the sequence of rounds they have played together, revisit a prior comparison, or deliberately end an unfinished invite. Their only passive escape is expiry.

This causes three product problems:

- continuity is hidden even though the data model already records parent/child relationships;
- unfinished challenges have no explicit participant-controlled terminal state;
- a cancelled or expired rematch attempt is difficult to distinguish from the completed rounds that remain valid.

## Goals and Success Measures

### Goals

- Let either canonical participant privately inspect the complete logical challenge chain from any valid token in that chain.
- Let an eligible canonical participant explicitly cancel an unfinished source challenge or rematch.
- Keep completed rounds immutable and preserve all already-saved personal results and Growth events.
- Keep challenge history and cancellation invisible to outsiders, crawlers, analytics, account export tokens, and the public homepage.
- Preserve the existing anti-spoiler rules before both participants complete a round.

### Local acceptance measures

- A participant can open history from every participant-visible challenge state.
- A completed round can be reopened from history without copying or reconstructing a token client-side.
- A valid cancellation is immediately reflected in the current challenge and its history.
- A repeated cancellation request is idempotent.
- An outsider, a missing session, or a non-participant receives the same not-found response and no new session cookie.
- No unfinished history item exposes the other participant's drawing, score, grade, Growth, exact submission time, or hidden country/reference data.
- The history storage path reads and serializes only an explicit metadata/entry/score whitelist; it never loads drawing PNGs, timelines, references, score breakdowns, grades, or full result rows.
- The chain can contain at most 64 stored attempts. A new Rematch that would create attempt 65 is rejected atomically, while a retry of an already-created request remains idempotent.
- Desktop and mobile layouts have no horizontal overflow and all action targets are at least 44 by 44 CSS pixels.
- Existing challenge, account lifecycle, SEO, typecheck, build, and regression suites remain green.

## Personas

### Challenge creator

Created the original challenge from a saved Daily result. They want to know what happened across subsequent rematches and may need to end an invite that will not be completed.

### Accepted opponent

Joined the original challenge and may later create or receive a rematch. They need the same private history and cancellation rights as the creator after they become a canonical participant.

### Intended rematch opponent

The fixed opponent copied from a completed parent round. Before accepting the new rematch, they can view the invitation and decline it by ending that unfinished rematch.

### Outsider

Has a guessed, stale, or forwarded token but is not one of the canonical participants. They must not learn whether a chain exists, who played it, or whether a challenge was cancelled.

## User Experience

### Entry point

A participant-visible challenge page includes a `Match history` section below the primary challenge experience. It is not rendered in server HTML and does not alter homepage headings, metadata, structured data, or indexable copy.

The section loads from a participant-only JSON endpoint after the existing challenge view has established the viewer role. Loading history is read-only and must not create a session.

### History timeline

The history is displayed as a compact vertical timeline. Each item is a card containing:

- `Round N`;
- `Attempt N` only when a round has more than one attempt or the item is not attempt one;
- `Original challenge` or `Rematch`;
- a semantic status badge: `Waiting`, `In progress`, `Completed`, `Expired`, or `Ended`;
- a `Current` badge for the token currently open;
- a coarse, role-safe progress sentence;
- creation date and terminal date where applicable;
- completed scores and `Win`, `Loss`, or `Tie` only after both players have completed;
- an `Open round` button for participant-authorized records other than the current record.

The timeline never exposes internal row IDs, session IDs, request IDs, token hashes, raw capability tokens, drawings, reference art, hidden country data, grades, Growth amounts, exact submission times, or an opponent's unfinished score.

The API may return a participant-authorized relative URL for an `Open round` action. The token is reconstructed server-side, appears only in a private no-store JSON response, is never written to logs by application code, and is excluded from analytics and account export.

### Logical rounds and attempts

The source challenge is `Round 1, Attempt 1`.

A rematch created from a completed attempt starts the next round. If an unfinished rematch expires or is cancelled and a participant creates another rematch from the same completed parent, the replacement remains in the same round and increments the attempt number.

Examples:

- source completed → rematch completed → rematch open = rounds 1, 2, and 3;
- source completed → rematch cancelled → replacement rematch open = round 1 attempt 1, round 2 attempt 1, round 2 attempt 2;
- source cancelled = round 1 attempt 1 only.

Items are ordered by round number, then attempt creation time, then stable record order. A malformed cycle, participant mismatch, impossible parent, multiple completed children, multiple active children, or more than 64 records fails closed.

### Progress copy

The client derives display copy from the role-safe history projection:

| Progress | Copy |
| --- | --- |
| `waiting_for_friend` | Waiting for your friend to join. |
| `ready_to_draw` | Ready for your drawing. |
| `waiting_for_result` | Your drawing is saved. Waiting for your friend. |
| `completed` | Both drawings are complete. |
| `expired` | This attempt expired before completion. |
| `ended` | This attempt was ended before completion. |

No copy states whether an opponent has submitted unless the existing current challenge view already safely reveals that same fact.

### Cancellation entry points

Cancellation is offered only when the current stored challenge is unfinished and has not expired:

- source challenge before acceptance: creator only;
- source challenge after acceptance: creator or accepted opponent;
- rematch before acceptance: rematch creator or the fixed intended opponent;
- rematch after acceptance: either canonical participant.

The action label is `Cancel challenge` for the source challenge, `Decline rematch` for an unaccepted intended opponent, and `End this rematch` for other rematch states.

Completed, expired, system-cancelled, participant-cancelled, self-merged, and owner-deleted challenges cannot be cancelled through this action.

### Confirmation dialog

The action opens a native modal dialog.

- Heading: `End this unfinished match?`
- Body: `This stops this invite. Saved drawings and completed rounds will not be deleted, and this cannot be undone.`
- Secondary action: `Keep match`
- Destructive action: `End match`

Opening, closing, pressing Escape, or clicking the backdrop performs no mutation. Focus returns to the trigger after close. During submission, both actions are disabled, the destructive action shows a busy state, and errors appear in an alert without closing the dialog.

After success, the dialog closes, the current view becomes `Ended`, history refreshes, and no page reload is required.

### Cancelled state

A participant-cancelled challenge displays `This match was ended by a participant.` System cancellation reasons remain generic. Cancellation never deletes the source result, challenge entries, completed comparisons, Growth events, or prior rematch records.

From a completed parent round, participants may create a new rematch after a child attempt is cancelled or expires. The replacement receives a fresh capability URL and becomes the next attempt of the same logical round.

## User Stories and Acceptance Criteria

### US-1: Inspect private chain history

As an original participant, I want to see all attempts in this challenge chain so that I understand our sequence of matches.

Acceptance criteria:

- Given any valid token in the chain and a canonical participant session, history starts at the source challenge and includes every valid attempt connected to that root.
- The currently open attempt is marked.
- Completed comparisons show only the participant-safe scores and outcome.
- Unfinished attempts show only coarse safe progress.
- A participant can open another attempt through a relative capability URL supplied by the server.
- The history response is private, `no-store`, cookie-varying, and no-referrer.

### US-2: Reject outsider history access

As a participant, I want the chain to remain private even if someone guesses an API route.

Acceptance criteria:

- Missing session, invalid token, outsider session, malformed chain, and deleted-owner chain all return the same not-found envelope.
- A failed history read creates no session cookie and performs zero database mutation.
- The response does not distinguish token failure from participant failure.

### US-3: End an unfinished challenge

As an eligible participant, I want to end an unfinished invite so that neither participant expects it to continue.

Acceptance criteria:

- Confirmation requires a strict JSON body with one UUID `requestId` property.
- The mutation requires an existing participant session and same-origin request.
- The database transition is atomic and row-locked.
- Success sets stored status `cancelled`, cancellation reason `participant_cancelled`, cancellation time, and cancellation request ID.
- It does not modify entries, results, Growth, completed parent records, or account totals.
- The current challenge response immediately projects `cancelled` with a participant-safe reason.

### US-4: Retry safely

As a participant on an unreliable connection, I want retrying the same cancellation not to create inconsistent state.

Acceptance criteria:

- Reusing the same cancellation request ID for the same challenge returns the stable cancelled projection with `deduplicated: true`.
- A different request after the challenge is already cancelled returns the same terminal projection and does not overwrite the original request ID or time.
- Reusing one cancellation request ID for a different challenge is rejected without mutation.

### US-5: Preserve completed work

As a participant, I want ending an unfinished challenge to leave completed rounds and my saved activity intact.

Acceptance criteria:

- Completed challenges are immutable and cannot be cancelled.
- Any already-submitted entry remains stored and private.
- Growth ledgers are not inserted, updated, reversed, or deleted by cancellation.
- Account export reflects the terminal challenge state but includes no capability token or cancellation request ID.
- Account merge and delete continue to preserve their existing challenge lifecycle rules.

## Functional Specification

### API: history

`GET /api/v1/challenges/{token}/history`

Success:

```json
{
  "history": {
    "currentRound": 2,
    "currentAttempt": 2,
    "roundCount": 2,
    "attemptCount": 3,
    "canCancel": true,
    "items": [
      {
        "round": 1,
        "attempt": 1,
        "kind": "source",
        "state": "completed",
        "current": false,
        "progress": "completed",
        "viewerRole": "creator",
        "outcome": "win",
        "ownScore": 86,
        "friendScore": 79,
        "createdAt": "2026-07-18T08:00:00.000Z",
        "endedAt": "2026-07-18T08:10:00.000Z",
        "url": "/challenge/example-token"
      },
      {
        "round": 2,
        "attempt": 1,
        "kind": "rematch",
        "state": "cancelled",
        "current": false,
        "progress": "ended",
        "viewerRole": "opponent",
        "outcome": null,
        "ownScore": null,
        "friendScore": null,
        "createdAt": "2026-07-18T08:12:00.000Z",
        "endedAt": "2026-07-18T08:14:00.000Z",
        "url": "/challenge/example-token-2"
      }
    ]
  }
}
```

The real response includes all items. Example tokens are illustrative only.

### API: cancel

`POST /api/v1/challenges/{token}/cancel`

Request:

```json
{
  "requestId": "00000000-0000-4000-8000-000000000000"
}
```

Success:

```json
{
  "challenge": {
    "state": "cancelled"
  },
  "deduplicated": false
}
```

The `challenge` property uses the existing participant-safe challenge view union. Cancelled projections add only a safe optional reason category, never the raw database reason.

### Error behavior

| Condition | Status | Public code |
| --- | ---: | --- |
| invalid token, no session, outsider, malformed/deleted chain | 404 | `CHALLENGE_NOT_FOUND` |
| malformed body or request ID | 400 | `INVALID_REQUEST` |
| completed, expired, or otherwise ineligible state | 409 | `CHALLENGE_NOT_CANCELLABLE` |
| creating a Rematch that would exceed 64 chain records | 409 | `CHALLENGE_CHAIN_LIMIT` |
| cancellation request ID already belongs to another challenge | 409 | `REQUEST_ID_CONFLICT` |
| same-origin failure | existing same-origin status | existing public code |
| unexpected storage failure | 500 | existing generic server code |

All responses, including errors, use the existing private challenge response headers.

## Data Model and Persistence

### Challenge row changes

Migration `010` adds:

- `cancel_request_id uuid null`;
- `participant_cancelled` to the allowed cancellation reasons;
- a partial unique index on non-null `cancel_request_id`;
- consistency checks tying participant cancellation metadata to terminal status and cancellation time.

The migration must be idempotent under the repository's established migration conventions and include an RPC or equivalent bounded query for participant-authorized chain traversal.

### Minimal history storage projection

The history query must not reuse the full challenge-record helper because full result rows contain potentially large PNG and drawing-timeline payloads. Memory and Supabase return the same dedicated history record shape containing only:

- the challenge metadata required to validate lineage, frozen provenance, lifecycle, participants, token reconstruction, and ordering;
- creator/opponent entry identity, role, session, and result linkage;
- completed result identity, session, and integer score.

The projection is an explicit allowlist. It must never select, construct, normalize, or serialize drawing PNG/base64 data, drawing timelines, reference media, score breakdowns, grades, Growth data, or any other full-result field. The SQL helper is revoked from `public`, `anon`, and `authenticated`; only the participant-authorized outer RPC is executable by the server role.

### Atomic cancellation

The storage operation:

1. hashes and resolves the token;
2. locks the matching challenge row;
3. canonicalizes the viewer session through account aliases;
4. verifies eligibility and canonical participant membership;
5. verifies request-ID ownership;
6. sets status, reason, request ID, and timestamp once;
7. returns the stable record.

No application-level read-then-write sequence may substitute for the database transition in Supabase.

### Chain traversal invariants

Traversal first follows parent links to the source root, then collects every child attempt reachable from that root, bounded to 64 records.

Rematch creation follows the same root inside the row-locked creation transaction and rejects a new record when the root subtree already contains 64 records. Request-ID idempotency is resolved before this ceiling, so retrying an already-created request returns its original record even when the chain is full. A supporting partial parent/order index keeps bounded traversal deterministic.

The service validates:

- one source root with no parent;
- every rematch has a present completed parent;
- every record has the same canonical participant pair after acceptance rules are applied;
- no cycles;
- no more than one completed child per parent;
- no more than one non-cancelled child per parent;
- deterministic attempt ordering;
- current record membership in the result.

Any violation returns not found and logs only an internal diagnostic without capability tokens.

## Type Contracts

The shared API types add:

- `DrawChallengeHistoryProgress`;
- `DrawChallengeHistoryItem`;
- `DrawChallengeHistory`;
- `DrawChallengeHistoryResponse`;
- `DrawChallengeCancelRequest`;
- `DrawChallengeCancelResponse`;
- participant-safe cancelled reason category `participant` where needed by the current view.

The database contract adds participant cancellation input/output, a dedicated minimal `DrawChallengeHistoryRecord`, bounded chain retrieval, and an atomic 64-record creation ceiling. Memory and Supabase implementations must conform to the same behavior.

## Security and Privacy

- History and cancellation require an existing raw session cookie; neither endpoint creates a session.
- Authorization uses canonical session identities after account merge resolution.
- Token comparison continues through token hashes; database rows never store raw tokens.
- Other-round tokens are reconstructed only after full chain and participant validation.
- Capability URLs never appear in logs, telemetry, analytics, structured data, account export, or server-rendered HTML.
- Route responses are `Cache-Control: private, no-store`, `Vary: Cookie`, and `Referrer-Policy: no-referrer` through the established helper.
- The challenge route remains excluded from analytics.
- History omits drawings and reference media entirely; opening a completed round uses the existing role-safe comparison projection.
- The database history projection also omits and never reads full artwork or result payloads, preventing a 64-item chain from becoming a memory or latency amplification path.
- Cancellation is same-origin, UUID-idempotent, row-locked, and has no Growth side effects.
- Outsider failures are deliberately indistinguishable from missing resources.

## Accessibility and Responsive Requirements

- Use a semantic heading for `Match history` without changing the page's single primary heading.
- Use daisyUI timeline, card, badge, alert, button, and native modal patterns with semantic theme colors.
- Status is conveyed by text as well as color.
- The active timeline item exposes `aria-current="step"`.
- Dialog heading and description are programmatically associated with the dialog.
- Escape closes the dialog before submission; focus is trapped by the native dialog and returned to the trigger.
- Loading and success changes use a polite status region; errors use an alert.
- Touch targets are at least 44 by 44 CSS pixels.
- Timeline cards and score rows wrap at 320 CSS pixels without document-level horizontal scrolling.
- Reduced-motion preferences are respected by existing transitions.

## Non-Goals

- Public match history or public profiles.
- Searching for, following, or friending another user.
- Notifications, inboxes, or unread badges.
- League tables, seasons, parties, rooms, or spectators.
- Chat, comments, reactions, or moderation tooling.
- Sharing an entire chain; existing single-result sharing remains unchanged.
- Deleting individual challenge history records.
- Reversing Growth or saved results after cancellation.
- Monetization, payment, entitlement purchase, advertising, or referral rewards.
- Changing homepage SEO copy, metadata, headings, structured data, sitemap, robots rules, or canonical URLs.

## AI Requirements

Not applicable. This increment introduces no model inference, generative output, prompt, embedding, moderation model, or AI-specific data retention.

## Testing Strategy

### Service and API

- participant history from source, completed rematch, cancelled attempt, and replacement attempt;
- round and attempt numbering;
- current item selection;
- participant-authorized round URLs;
- creator/opponent score orientation and outcome;
- no unfinished opponent score/drawing/grade/Growth leakage;
- outsider, missing-session, invalid-token, deleted-owner, self-merge, and malformed-chain failure equivalence;
- zero session creation and zero writes for history failures;
- source creator cancel before acceptance;
- both participants cancel after acceptance;
- intended opponent declines an unaccepted rematch;
- completed/expired/system-cancelled rejection;
- same-request retry, different-request terminal retry, and cross-challenge request conflict;
- submitted-entry preservation and zero Growth mutation;
- same-origin and strict-body behavior;
- private response headers on success and every error class.

### Database and migration

- migration columns, check constraints, indexes, grants, and RPC security;
- row-lock cancellation race;
- one winner under simultaneous different request IDs;
- chain traversal bound and cycle/fork rejection;
- dedicated history-record field whitelist, forbidden-payload static checks, and no dependency on the full challenge-record SQL helper;
- 64th-record success, 65th-record rejection, concurrent boundary behavior, and already-created request retry at the ceiling;
- Memory/Supabase contract parity;
- account merge, export, and delete lifecycle regression.

### UI

- timeline loading, empty/error, all states, attempt labels, current marker, and open-round navigation;
- confirmation open/close/Escape/backdrop with zero network calls;
- busy, error, success, focus return, and duplicate-click protection;
- participant-only action labels and eligibility;
- desktop and mobile screenshots, keyboard traversal, touch target size, and overflow checks.

### Regression gates

- focused Increment 37 tests;
- full test suite;
- typecheck;
- production build;
- generated-client/server boundary diff if present;
- SEO snapshot/diff proving no homepage or metadata change;
- browser verification at desktop and mobile widths.

## Risks and Mitigations

### Capability amplification

Returning sibling or ancestor URLs gives a participant more chain capabilities than the current URL alone. Mitigation: authorize the complete canonical participant pair before reconstructing any URL, return only relative URLs in private no-store JSON, and fail the complete request on any chain inconsistency.

### Historical branching

Cancelled or expired replacements create multiple children under one completed parent. Mitigation: model them as attempts of the same logical round, enforce at most one completed and one active child, and use deterministic ordering.

### History payload amplification

A full challenge record can contain large PNG and drawing-timeline payloads, so reading 64 of them would create an avoidable memory and latency denial-of-service path. Mitigation: use a dedicated allowlisted history record in both database implementations, prohibit the full challenge-record helper in the history RPC, cap traversal and creation at 64 records, and cover the forbidden fields with contract tests.

### Cancellation races with acceptance or submission

An accept or submit request can arrive at the same time as cancellation. Mitigation: perform all transitions under database row locks. Exactly one valid state transition wins; the loser receives the stable terminal or conflict response without partial side effects.

### Accidental SEO or analytics exposure

History UI could inadvertently become indexable or tracked. Mitigation: client-render it only on the existing private challenge route, preserve route metadata and robots behavior, keep capability URLs out of server HTML, and run the SEO/telemetry regression gate.

## Rollout Plan

1. Freeze this specification and shared contracts.
2. Implement Memory DB behavior and service/API tests.
3. Add migration `010` and Supabase parity tests.
4. Implement the participant-only timeline and cancellation dialog.
5. Run account lifecycle, full regression, typecheck, build, SEO, desktop, and mobile gates.
6. Record local acceptance results in the roadmap and Rematch documents.
7. Apply migrations `004` through `010` to real Supabase staging in order and run lifecycle/capacity validation before any production deployment.

## Open Release Dependencies

- Real Supabase staging access for migrations `004` through `010`.
- Staging validation of transactional row locks, RPC grants, account merge/delete behavior, and concurrent cancellation.
- Explicit deployment authorization after staging evidence is complete.

These dependencies do not block local implementation and verification.
