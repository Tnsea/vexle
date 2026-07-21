# Server-authoritative Live Event Pack Specification

- Version: `live-event-v1`
- Increment: 38
- Status: local validation complete; not deployed
- Scope: public Event discovery, server-time lifecycle, temporary Pack access, in-flight Pack runs, history pages, SEO, responsive behavior and zero-commercialization boundaries
- Existing source of truth reused: `packCatalog`, frozen Pack content versions, Pack Draw/Recall/Build, Sticker/Trophy progress, `growth-v2`, canonical anonymous/account ownership

## 1. Executive Summary

### Problem Statement

Vexle already has Open and play-unlocked Growth Packs, but the documented Phase 3 Event loop is absent. Players cannot discover a time-limited collection, see an upcoming schedule, receive temporary all-player access, or understand what happens after an Event ends.

### Proposed Solution

Increment 38 adds a versioned public Event manifest that temporarily opens an existing non-starter Growth Pack to every player according to server UTC time. The same immutable Event remains available as an indexable history page after it ends, while the referenced Pack returns to its ordinary Growth Collection rules without writing or revoking any personal Event grant.

### Success Criteria

- Event phase is deterministic at `startsAt - 1ms`, `startsAt`, `endsAt - 1ms`, and `endsAt`; the live interval is exactly `[startsAt, endsAt)`.
- An anonymous player without a permanent grant is denied before start, can create Pack Draw/Recall/Build play while live, and is denied new play at or after `endsAt`.
- Browsing, opening, closing, counting down, starting, ending, or sharing an Event changes zero Growth steps, probabilities, guarantee distance, Archive Keys, claims, access grants, Stickers, Trophies, ranking consent, or Challenge state.
- A genuine completed Event Pack play follows the existing Pack rule only: at most one capped Practice-family Growth step and one existing unlock roll. There is no Event bonus, multiplier, invitation credit, or commercial path.
- At 1280px and 390×844, the home spotlight, Packs sections, Event index/detail, countdown and active Pack actions have no document-level horizontal overflow; primary controls are at least 44px.

## 2. User Experience & Functionality

### User Personas

| Persona | Need | Product response |
|---|---|---|
| Returning player | Know what limited collection is playable now | Home and Packs show one server-authoritative Live Event with a countdown |
| Curious visitor | Preview future content without creating an entitlement | Coming Soon cards show dates, Pack contents and a read-only Event page |
| Event participant | Keep progress earned during the public window | Event play writes ordinary Pack progress, Stickers and Trophies to the canonical owner |
| Growth Pack owner | Keep permanent access before, during and after an Event | Permanent grants are never replaced, shortened or revoked by the Event overlay |
| History reader | Understand a finished Event | The same canonical Event URL becomes a read-only historical record and links to the Growth Collection |

### User Stories

- As a visitor, I want to see the current Event and remaining time so that I know what is temporarily open.
- As a returning player, I want upcoming Events to show exact UTC start times so that device clock changes cannot open content early.
- As an Event player, I want Draw, Recall and Build to reuse the same Pack progress so that my Stickers and Trophy remain after the Event.
- As a Growth Pack owner, I want my permanent grant to win over Event lifecycle changes so that an Event ending cannot remove access I earned through play.
- As a privacy-conscious player, I want Event discovery to be public and cookie-invariant so that a banner or countdown does not expose or create personal state.

### Acceptance Criteria

#### Versioned content and lifecycle

- `live-event-v1` is a versioned TypeScript manifest. Each Event has a stable key and slug, title, teaser, description, referenced Pack key, frozen Pack content version, `startsAt`, `endsAt`, and `postEventAccess="growth"`.
- The referenced Pack must exist, have `accessType="growth"`, not be the starter milestone Pack, and match the Event's frozen content version. Unknown Pack, changed content version, invalid timestamp, `startsAt >= endsAt`, duplicate key/slug, or overlapping live windows fail closed at service projection time.
- Phase is derived only from injected server time: `upcoming` before `startsAt`, `live` from `startsAt` inclusive to `endsAt` exclusive, and `ended` at or after `endsAt`.
- The checked-in first calendar uses Vexle-owned Event names and publication-eligible flag models. The competitor's World Cup name, artwork and 48-flag count are not copied.
- Historical definitions are immutable. Removing or rewriting an Event whose URL or Pack results may exist is a release-blocking content migration, not a normal edit.

#### Discovery and navigation

- The homepage renders a client-loaded Event spotlight below the existing top introduction. It uses an `h2`, never adds a second page-level `h1`, and does not change title, description, canonical, robots, favicon or the existing JSON-LD graph.
- If one Event is live, the spotlight shows Event name, referenced Pack, flag count, UTC end time, server-anchored countdown and `Open live Event`.
- If no Event is live and a future Event exists, the spotlight shows the nearest Coming Soon Event, UTC start time and `Preview Event`.
- `/events/` lists Live, Coming Soon and Past Events with one page `h1`. `/events/[slug]/` is the stable canonical Event detail/history URL.
- Packs section order is `Live Events`, `Open Packs`, `Coming Soon`, `Growth Collection`. A referenced Pack appears in only one section at a time: Live while live, Coming Soon while upcoming, and Growth Collection after its Event ends. Open Packs are never Event targets.
- Search matches Event title/teaser as well as the existing Pack and country copy. Filtering does not alter canonical URLs.

#### Access and play

- `requirePackAccess` remains the single server authority for all new Pack Draw, Recall and Build creation. The client never grants access from a badge, URL, countdown or local time.
- Access precedence is: Open Pack; current permanent grant; live Event overlay; locked. A Coming Soon or ended Event never grants temporary access.
- The live Event overlay is global and derived; it creates no `access_grants`, claim, session-owned Event row or entitlement audit record.
- Temporary Event opening does not remove the referenced Pack from the existing Growth reward candidate pool. A player may still permanently unlock it through an ordinary saved claim while it is live; that permanent grant survives the Event end.
- A permanent grant may let its owner play an upcoming or ended Event's referenced Growth Pack through the ordinary Pack page. The Event page itself remains preview-only before start and history-only after end.
- Event Pack results retain ordinary `mode="pack"`, Pack key, position, frozen content version, flag model provenance and existing Gallery/Stats/Share behavior. No separate Event result mode or duplicate progress ledger is created.
- Event play uses the existing Pack Sticker/Trophy and Growth rules. The Event label is contextual copy, not an extra reward source.

#### End-boundary and in-flight runs

- Stateless Draw must be submitted while the Event is live or while the owner has an ordinary permanent grant. A canvas opened during the Event but submitted at/after `endsAt` receives stable `403 EVENT_ENDED` before result, Growth or Pack progress is written.
- Recall and Build persist a server-created run. A run created while its Event was live may finish until `endsAt + 30 minutes`; the trusted run `created_at`, Pack key and frozen content version are the proof. Client wall clock, localStorage and drawing timeline are never accepted as start proof.
- Every Recall/Build mutation checks current permanent access or the trusted Event-run grace before writing. After grace, an unfinished run returns `409 EVENT_RUN_EXPIRED` and preserves already saved private attempts/rounds without awarding Growth or Pack progress.
- If the player later earns a permanent grant, the same frozen unfinished run may resume under ordinary Pack access.
- Completion preflight happens before Growth processing. Pack progress and Growth must not diverge merely because the Event boundary passed between the final answer and completion processing.

#### Countdown and state refresh

- Public Event APIs return `serverNow`. The client anchors `Date.parse(serverNow)` to `performance.now()` and advances from that monotonic baseline; `Date.now()` and the device timezone do not decide phase or access.
- Countdown values are non-negative and expose one readable `aria-live="polite"` label. Decorative day/hour/minute/second values use daisyUI `countdown` semantics.
- When a displayed start/end boundary reaches zero, the client re-fetches public Event state and Pack state. The server response remains authoritative if the tab was suspended or a network response arrives late.
- Loading, no-live-event, network failure and stale-boundary states keep the rest of the homepage/Packs usable and never show a false playable action.

#### Zero-commercialization and account lifecycle

- No purchase, subscription, advertisement, paywall, virtual currency, referral reward, invite count, share requirement, multiplier or boost is introduced.
- Event discovery, countdown, history, Pack preview and temporary opening never change `growth-v2` probability, 12-step guarantee, starter milestone, Archive Key progress or pending reward candidates.
- Ordinary valid Pack completions remain the only Event-adjacent action that can request the existing capped +1 step. Replays, shares, Event-page visits and failed/expired runs request zero.
- Event definitions are public content and do not enter account export. Existing Pack results, progress, Stickers, Trophies and permanent grants continue through canonical merge/export/delete rules without Event-specific branches.
- Deleting an account/session deletes its ordinary Pack data as before; the public Event history remains because it contains no participant data.

#### Accessibility and responsive behavior

- UI uses daisyUI Card for grouped Event content, Alert for fairness or lifecycle explanations, Countdown for server-anchored time and default Button/Badge variants for actions/status.
- Every Event card has a visible heading, dates, phase text and a text link; color and countdown alone never communicate state.
- All actions are keyboard reachable, focus-visible and at least 44px high. Busy refresh uses `aria-busy`; failures use `role="alert"`; ordinary phase/countdown updates use `role="status"` or polite live text.
- At 390×844, Event cards, countdown units and actions stack or wrap without clipping; long names and UTC timestamps wrap; `scrollWidth === clientWidth`.
- Reduced-motion users receive the same numeric countdown without relying on transition animation.

### Non-Goals

- Daily Bounties, Bounty Growth steps, temporary player-selected Pack grants or Event Encore access.
- CMS/admin scheduling, database-backed Event authoring, draft preview, approval workflow, notifications or email.
- A 48-flag World Cup clone, third-party event branding, Mexico publication before its authorization gate, or unreviewed assets.
- Friend graph, League, Party Event pools, realtime presence, public Profile, comments, reactions or public participant recap.
- A new Event score scale, leaderboard, result mode, Gallery type, share reward or Event-only entitlement ledger.
- Production deployment. Existing migrations `004` through `010` and all release gates remain in force.

### State Machine

```mermaid
stateDiagram-v2
  [*] --> Upcoming
  Upcoming --> Live: serverNow >= startsAt
  Live --> Ended: serverNow >= endsAt
  Upcoming --> PermanentPlay: existing permanent grant
  Live --> EventPlay: global Event overlay
  Live --> PermanentPlay: existing permanent grant
  EventPlay --> InFlightRun: Recall/Build run created
  EventPlay --> Completed: Draw submitted before end
  InFlightRun --> Completed: finish before end + 30m
  InFlightRun --> ExpiredRun: grace elapsed
  ExpiredRun --> InFlightRun: later permanent grant
  Ended --> GrowthLocked: no permanent grant
  Ended --> PermanentPlay: existing permanent grant
```

## 3. AI System Requirements

### Applicability

No AI or probabilistic content system is used. Event selection, phase, access and countdown are deterministic manifest and server-time rules. Existing Growth randomness is unchanged and is only invoked by a genuine valid Pack completion.

### Evaluation Strategy

- Deterministic boundary tests run the same manifest at fixed UTC instants.
- Event content validation asserts that every referenced Pack, position, flag model and frozen content version is available.
- Growth regression compares state before/after public Event reads and temporary access decisions.

## 4. Technical Specifications

### Architecture Overview

```mermaid
flowchart LR
  Manifest["Versioned Event manifest"] --> EventService["Public Event service"]
  EventService --> PublicAPI["GET /api/v1/events + /active"]
  PublicAPI --> Home["Home Event spotlight"]
  PublicAPI --> EventPages["Event index/detail history"]
  Manifest --> PackAccess["Pack access resolver"]
  Grants["Permanent access grants"] --> PackAccess
  ServerClock["Injected server UTC time"] --> EventService
  ServerClock --> PackAccess
  PackAccess --> Draw["Pack Draw"]
  PackAccess --> Recall["Pack Recall"]
  PackAccess --> Build["Pack Build"]
  Draw --> ExistingProgress["Existing Pack progress / Sticker / Trophy / Growth"]
  Recall --> ExistingProgress
  Build --> ExistingProgress
```

### Integration Points

- `src/lib/events.ts`: immutable Event definitions, interval validation, deterministic phase and Event-by-Pack lookup.
- `src/server/event-service.ts`: public allowlisted projection with referenced Pack summary and server time.
- `GET /api/v1/events`: all public Live/Upcoming/Past projections.
- `GET /api/v1/events/active`: current Event plus nearest upcoming Event for the homepage. Neither route reads or creates a session.
- Existing Pack list/detail APIs add allowlisted Event context and server-derived access status; they remain private progress responses.
- Existing `requirePackAccess` is extended with the live Event overlay. Recall/Build completion uses a separate trusted-run completion check with the 30-minute grace.
- `/events/` and `/events/[slug]/` use static manifest content for canonical pages and hydrate phase/countdown from the public API.
- `sitemap.ts` includes the Event index and every immutable Event slug. Event query/filter URLs are not added.

### Public API Projection

Each Event may expose only:

- key, slug, rules version;
- title, teaser, description;
- phase, startsAt, endsAt, postEventAccess;
- referenced Pack key, slug, title, short description, accent, flag count and country names;
- frozen Pack content version.

It must not expose session/account IDs, grants, progress, claims, Growth state, result IDs, drawings, timelines, scores, Stickers, Trophies, internal asset hashes or unpublished flag data.

### Security & Privacy

- Public Event APIs use `Cache-Control: no-store` in v1 so lifecycle boundaries cannot be served from a stale shared cache. They do not emit `Set-Cookie` or `Vary: Cookie`, and arbitrary visitor cookies do not change the projection.
- Pack play remains protected by the existing HttpOnly canonical session, same-origin mutation rules, rate limits, model/content provenance validation and server scoring.
- Event phase and access never accept client-provided timestamps. Service functions accept injected `Date` only from server code/tests.
- Manifest validation fails closed before returning an Event or granting Pack access. A malformed Event cannot silently disappear while still opening its Pack.
- Error responses do not disclose grants or unpublished Event content. `EVENT_NOT_STARTED`, `EVENT_ENDED` and `EVENT_RUN_EXPIRED` contain safe public lifecycle wording only.

### SEO Contract

- `/events/` and each `/events/[slug]/` have unique title, description, canonical, Open Graph URL, one `h1`, visible dates/content and breadcrumb JSON-LD.
- Past Event pages remain indexable because their public copy and Pack list remain useful historical content. Upcoming and Live pages use the same stable canonical URL.
- The homepage Event spotlight is intentionally new visible content, but must not alter the existing homepage metadata, canonical, robots, sole `h1`, FAQ/Organization/Website/VideoGame JSON-LD nodes or favicon.
- Event URLs enter the sitemap; private Pack progress APIs, countdown parameters and filters do not.

### Testing Matrix

- Manifest: unique key/slug, valid UTC interval, non-overlap, existing non-starter Growth Pack, exact frozen content version, publication-eligible flags.
- Phase: start minus 1ms, exact start, end minus 1ms, exact end.
- Access: two anonymous sessions, upcoming/live/ended, permanent grant precedence, open Pack unaffected, unknown Event fail closed.
- Three modes: Pack Draw/Recall/Build creation denied before/after and allowed live; real completion retains existing score/Sticker/Trophy semantics.
- Boundary: Draw after end writes nothing; Recall/Build live-created runs complete inside grace, fail before mutation after grace, and resume after permanent unlock.
- Zero side effects: public API, spotlight/detail reads and Event access decision preserve Growth/guarantee/Archive/claim/grant/collection counts.
- HTTP: no session cookie, no private fields, no Cookie vary, no-store; 404 for unknown public Event detail if an API is added later.
- SEO: unique metadata/H1/canonical, sitemap membership, no private URLs, homepage metadata and JSON-LD regression.
- UI: 1280px and 390×844, loading/live/upcoming/ended/network failure, countdown rollover, keyboard, ≥44px targets, no root overflow, no console warning/error.
- Full regression: all tests, `npm run typecheck`, production build and `git diff --check`. The repository has no lint script, so lint is not claimed.

## 5. Risks & Roadmap

### Phased Rollout

1. **Increment 38 local:** the manifest, server phase/access, home/Packs discovery, index/detail history, existing Growth Pack overlay, public APIs, SEO/sitemap integration and trusted-run grace are implemented and locally validated. Event-only tests pass 12/12, the Event + Build + Recall + Pack focus passes 32/32, Event UI tests pass 6/6 and the full suite passes 384/384. Typecheck, production build and diff checks pass; the build generates 34 static pages. Production Chromium at 1280×900 and 390×844 has zero root overflow, primary Event controls are at least 44px, and console warning/error output is empty.
2. **Staging gate:** replay existing migrations `004`–`010`; validate real Postgres Pack/account paths and production HTTP/SEO behavior. Increment 38 adds no migration.
3. **Later Event operations:** database/CMS authoring, approval, preview, audit and boundary-aware shared caching under a separate contract.
4. **Increment 39:** Daily Bounties use a separate canonical board. Each objective must be advanced by its own independent, server-validated valid play; one completion cannot fill multiple objectives. Claim and grant are saved atomically and idempotently outside the Event overlay, and cannot be created by Event reads, refreshes, Replay, sharing, invitations or purchases.

### Technical Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Device clock opens content early | unfair access | server phase only; monotonic client countdown is display-only |
| Event ends during Recall/Build | partial result or Growth/progress divergence | trusted run start, 30-minute grace and preflight before every mutation/completion |
| Event opening writes a grant | incorrect entitlement/export/merge state | global derived overlay; zero Event rows in personal data |
| Permanent access is lost at end | earned right revoked | permanent grant precedence and exact end-boundary tests |
| Event Pack content changes | historical run or page becomes misleading | frozen content version and immutable manifest validation |
| Public API leaks progress | privacy breach | public allowlist, no session read/create and forbidden-field tests |
| Homepage banner harms SEO | duplicate H1 or schema drift | `h2`, unchanged metadata/graph, explicit runtime SEO regression |
| Pack list query load grows | slower private catalogue | no duplicate Pack; Event overlays existing Pack and adds no per-Pack database query |

### Release Gates and Open Decisions

- Local validation is complete and does not authorize deployment. Public Event HTTP is no-store, cookie-invariant and emits neither Set-Cookie nor Cookie Vary; homepage SEO metadata, canonical, robots, sole H1, JSON-LD and favicon remain at the pre-increment baseline. The repository defines no lint script, so lint is not claimed.
- Real Supabase/PostgreSQL is still required for the ordered replay and rollback of migrations `004` through `010`, account merge/export/delete, Pack progress concurrency and permissions.
- Production must verify Event boundary behavior on at least two app instances sharing one UTC clock source.
- CMS provider, content approval roles, Event notification channels and future Event-specific Pack authoring remain TBD.
