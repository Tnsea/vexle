# Daily Draw → Daily Recall Handoff Specification

## Scope

- Increment 33 closes the missing state-aware handoff from a completed Daily Draw result to the existing Daily Recall experience.
- The handoff is available only on the private, completed Daily Draw result. Practice, Pack, Archive, public result shares, Gallery, Stats and Ranking do not render it.
- This increment reuses the existing Daily Recall run, scoring, recovery, Growth, sharing, Stats and Ranking contracts. It does not create a second Recall flow or a new persistence domain.

## Authoritative state

- The server date is the UTC `dateKey` returned by the current Daily response. The client clock never selects the day.
- A pure-read handoff projection is derived from the canonical owner’s current Daily Draw and Daily Recall run:
  - `locked`: today’s Daily Draw is incomplete;
  - `available`: today’s Daily Draw is complete and no Daily Recall run exists;
  - `active`: today’s Daily Recall run exists and is active;
  - `completed`: today’s Daily Recall run is complete.
- Reading this projection must not repair a run, invoke Growth processing, change a run, create a claim or write any entitlement state.
- Yesterday’s run never changes today’s projection. A canonical-owner merge, deletion or new UTC day is reflected by the next server read.

## Result action

- A completed Daily Draw result renders `Continue to Daily Recall` for `available` and `Resume Daily Recall` for `active`.
- The action is absent for `locked`, `completed`, Practice, Pack and Archive.
- Activating the action switches the existing page to the Recall surface and moves keyboard focus to that surface.
- The handoff never creates or starts a Recall run. An `available` user must still explicitly press `Start Daily Recall` in the Recall intro. An `active` run is restored by the existing server-owned recovery flow.
- Returning to Draw preserves the saved Draw result. When Recall reports a current server state, the handoff projection is updated so a completed run cannot leave a stale Resume action.

## Privacy, account and reward boundaries

- The handoff status is private account state. It is not included in public Draw/Recall shares, replay assets, Gallery ZIP, Stats cards, Ranking rows, analytics payloads, URL parameters or page metadata.
- Private handoff and Recall responses use `Cache-Control: private, no-store` and `Vary: Cookie` on successful and error responses.
- The server resolves the canonical owner; localStorage may suggest a run to restore but cannot authorize it. A stale or foreign run ID is discarded and falls back to the current owner’s Daily state.
- Loading the Daily result, reading the handoff, clicking Continue/Resume, switching tabs and returning to Draw do not change Growth steps, probability, guarantee distance, Archive Keys, claims, Pack access, Stickers, Trophies, ranking consent or shares.
- Only an actually completed, valid Daily Recall run uses the existing `growth-v2` rules. No reward is added by this handoff.
- No account schema, merge rule, export field or deletion rule is added. Existing Daily Draw and Recall records remain the only facts.

## Accessibility and responsive behavior

- The action uses the existing daisyUI Button system and remains at least 44 px high.
- Focus lands on a programmatically focusable Recall surface without automatically activating `Start Daily Recall`.
- Screen-reader labels distinguish Daily, Practice, Pack and Archive result contexts.
- At 390 px the result actions may wrap vertically but must not create horizontal page overflow.

## Verification

- Fresh Daily completion → Continue; active run → Resume; completed run → no handoff.
- Restored Daily result and newly submitted Daily result return the same state for the same owner/day.
- Practice, Pack, Archive and public share surfaces never render the handoff.
- UTC rollover ignores the previous day’s run.
- A foreign localStorage run cannot change the canonical owner projection.
- Handoff reads and clicks leave Growth, claims, grants and collection state unchanged.
- Private cache headers cover success and representative 400/403/404/409/500 responses in the touched Recall routes.
- Typecheck, full tests, production build, diff check, mobile static contract and SEO baseline all pass before release language is used.

### Local verification evidence · 2026-07-18

- Handoff-specific tests pass 5/5 and the full local suite passes 303/303; typecheck, production build and diff check pass, with 30 static pages in the production build.
- Private Daily/Recall success and representative error responses return `Cache-Control: private, no-store` and `Vary: Cookie` in HTTP integration coverage.
- Real Chromium at 1280×720 and 390×844 covers fresh Continue, active Resume, completed hidden, focus transfer without auto-start, returning to Draw, and canonical server recovery. Both viewports have zero root horizontal overflow and no console warning/error.
- The narrow CTA is 44 px high after the final responsive fix. The Recall surface remains visible after smooth-focus settling.
- The final production preview matches the prior local SEO baseline for title, description, canonical, robots, the single H1, one JSON-LD block and favicon references.
- These are local implementation and browser results only. Real Supabase staging and production deployment remain outstanding.

## Non-goals

- Auto-starting a Daily Recall run, pre-opening its first timed flash or adding a one-click timed action.
- Recall/Build Challenges, Party, Events, Bounties, OAuth, public profiles or notifications.
- Changing Daily Draw, Daily Recall, Growth, Stats, Ranking, Gallery, sharing or SEO scoring semantics.
