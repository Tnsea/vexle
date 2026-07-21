# Party Flag Pools — Increment 46 Authoritative Specification

Status: local implementation, automated validation, typecheck, production build and desktop Host browser check complete. Participant/mobile browser acceptance, real PostgreSQL/Supabase compilation, staging concurrency and deployment remain open. Discovery uses the already-approved full-parity roadmap and the user-confirmed product constraints: complete competitor parity, sharing retained, all commercial logic removed, and additional access earned through valid play. Increment 46 uses one selected pool per room and validates only the Host's access; every invited participant can play the frozen selection.

## 1. Executive Summary

### Problem Statement

Party currently hard-codes `party-classics-v1`, so a Host cannot choose Whole World, a play-unlocked Growth Pack, or the current Live Event even though those content systems already exist. Reusing the ordinary Pack client gate would either make every participant unlock the same content or allow client-provided Pack data to decide a server-authoritative match.

### Proposed Solution

Add `party-pool-v1`, a Host-selected, server-resolved content snapshot shared by Draw, Recall and Spy. The server validates Host eligibility once in the lobby, freezes the exact ordered flag codes and content provenance, resets Ready on a semantic change, and selects every later round only from that stored snapshot.

### Success Criteria

- A Host can select exactly one of Classics, Whole World, any permanently play-unlocked Growth Pack, or a currently live Event; an ineligible or stale selection returns a stable conflict without changing the room.
- Every participant can play the selected snapshot without individual Pack access, while Party use never creates a permanent Pack grant, Sticker, Trophy, Archive Key or extra Growth probability.
- All rounds belong to the frozen pool, avoid repeats until the pool is exhausted, and remain deterministic across refresh, reconnect, Memory DB and Supabase.
- Existing Draw/Recall/Spy rooms and `party-classics-v1` request retries remain compatible after the migration.
- Focused tests, the full repository suite, typecheck, production build, scoped diff, and real 1280×900/390×844 Host-select→Ready reset→participant view→round checks pass with no root overflow, undersized primary controls or console errors.

## 2. User Experience & Functionality

### User Personas

- **New Host**: wants a dependable default without understanding Packs or Events.
- **Returning Host**: wants the Pack access earned through valid play to expand a private Party session.
- **Event Host**: wants to use the currently live Event theme while its server window is open.
- **Invited participant**: wants to join the Host's selected game without separately grinding or registering.
- **Reconnecting participant**: wants the same content rules after refresh, even if the Event window or catalog changed meanwhile.

### User Stories

#### Story 1: See eligible Party pools

As a Host, I want the lobby to show the Party pools I can currently use so that I can choose a theme without exposing internal entitlement data.

Acceptance criteria:

- Every room starts with `Classics` selected. Classics is the existing frozen `party-classics-v1` ordered set.
- `Whole World` is always selectable and freezes every currently published, Party-eligible `flag-model-v3` flag. It is a Party-only content scope and does not grant ordinary Pack ownership.
- A Growth Pack is selectable only when the canonical Host owner has a current permanent access grant for the Pack's exact content version. `source_type="bounty"` and any grant with `ends_at` are temporary and do not qualify as a Growth Pack pool.
- A Live Event is selectable only during its server interval `[startsAt, endsAt)` and only when its manifest still points to the current Pack content version. Permanent ownership is not required for the Event option.
- If a permanently owned Pack also backs the current Event, both options may be returned because they have different provenance labels; their flag contents may match.
- Locked Growth Packs are not disabled purchase cards. The UI shows one neutral note: `Keep playing to unlock more Growth Pack pools.` with a link to the existing private Growth page.
- A non-Host sees only the selected pool summary, never the Host's available/locked Pack list, grant source, probability, guarantee progress, claim or entitlement identifiers.

#### Story 2: Configure one frozen pool

As a Host, I want to choose one pool before the match so that every player receives the same clear content scope.

Acceptance criteria:

- Increment 46 supports exactly one selected pool; mixed multi-pool composition is a non-goal.
- The Host may change the pool only while `lobby.status="lobby"`. The same configure mutation continues to carry the current mode and Recall difficulty so mode/pool changes remain one atomic semantic configuration.
- A semantic pool change stores a new snapshot, increments sequence, emits one safe configuration event, and clears every Ready acknowledgement in the same transaction. Repeating the same request ID returns its original result; selecting the already-active snapshot with a new request ID is a no-op and does not clear Ready.
- The server resolves the client `poolId`; the browser cannot submit flag codes, content versions, Event dates, digests or grant facts.
- Selection freezes `type`, Pack/Event key where applicable, content version, human label, ordered flag codes and SHA-256 digest. Later catalog, manifest, access or Event phase changes do not rewrite an existing room.
- Create may accept an optional eligible `poolId`, but the public create UI uses Classics because entitlement options are loaded only inside the private Host lobby.
- If eligibility disappears between the read and configure transaction, configuration fails atomically. Once a valid snapshot is stored, start/advance does not recheck the Host grant or Event clock.

#### Story 3: Play every Party mode from the snapshot

As a participant, I want Draw, Recall and Spy to use the selected theme consistently so that the lobby promise matches every round.

Acceptance criteria:

- Draw, Recall and Spy use the same stored pool snapshot and existing mode-specific timing, privacy, scoring and completion rules.
- Round selection is a deterministic HMAC/SHA-256 shuffle derived from the lobby seed, pool digest and cycle index. No flag repeats until every flag in the snapshot has appeared once.
- If `maxRounds` exceeds pool size, a new deterministic cycle begins. The first flag of a new cycle cannot equal the previous cycle's last flag when the pool contains more than one flag.
- Every created round stores the existing exact flag/model/hash provenance and the database verifies that `flag_code` belongs to the lobby snapshot.
- Spy continues to hide the selected flag from its Spy viewer; selecting a named Pack or Event may narrow the social-deduction set by product design, but it does not expose the exact answer.
- Invite preview and participant lobby may show pool label and flag count. They do not return the ordered flag-code snapshot or future round sequence.
- Existing in-progress rooms created before Increment 46 continue as Classics without recomputing a different sequence.

#### Story 4: Preserve play-earned access without commercialization

As a returning player, I want earned content to improve private Party variety without converting Party into a shop or referral loop.

Acceptance criteria:

- Pool list/read/configure/start/advance/join/copy/share produces no Growth step, chance, guarantee progress, candidate, grant, Key, Sticker, Trophy, currency, referral credit or ad event.
- Playing a Growth/Event/Whole World pool does not grant the underlying Pack to any participant.
- A completed participant with meaningful validated play may still receive the one existing idempotent `sourceType="party"` Growth request; selected pool, Host ownership, Pack rarity, Event, role, score, vote or victory never changes its steps or odds.
- There is no price, subscription, checkout, paywall, paid pool, boost, multiplier or sharing requirement.
- Account merge may change which pools are offered on the next Host read, but it never rewrites a frozen room snapshot. Export includes only the viewer's sanitized completed-match pool type/label/version; it omits ordered codes, grant IDs and internal Pack/Event keys. Deletion follows existing Party anonymization/retention and does not alter other participants' frozen match history.

### Non-Goals

- Selecting multiple pools, excluding individual flags, custom uploads, weighted frequency, user-authored sets or per-round voting.
- Requiring every participant to own the selected Pack.
- Treating temporary Bounty access as a Host Growth Pack pool; Live Event access is the only temporary Party-pool source in Increment 46.
- Changing Draw/Recall/Spy capacity, timers, scoring, roles, ballots, reconnect or Growth rules.
- Public recap, artwork sharing, spectators, matchmaking, chat, notifications or friend-to-room shortcuts.
- A CMS editor for Party pools or historical Pack-version resolver beyond the exact snapshot stored in the room.
- Production deployment.

## 3. AI System Requirements

Party Flag Pools uses no AI model, generative API, embedding, classifier or probabilistic content service. Eligibility comes from canonical access grants and the immutable Event manifest; pool resolution, digesting and round selection are deterministic server functions.

Evaluation strategy:

- Exhaustively validate every resolved pool against the current publication gate and exact flag-model provenance.
- Generate at least 1,000 seeded sequences per pool size and assert membership, deterministic replay, no duplicates before exhaustion and no avoidable cycle-boundary duplicate.
- Compare Memory and Supabase-normalized snapshots byte-for-byte for all four pool types.

## 4. Technical Specifications

### Architecture Overview

The private Party client requests one viewer-filtered `PartyLobbyStateResponse`. During the lobby the Host additionally receives eligible `poolOptions`; all viewers receive the selected `lobby.pool` summary. A configure request sends only a bounded `poolId`. The service resolves canonical owner access and Event time, builds a frozen snapshot, and passes it to one database mutation that verifies Host/lobby state, idempotency and snapshot integrity before resetting Ready.

Round creation reads only the stored snapshot. It never calls Pack access or Event phase again, so reconnect, expiry and rolling deployments cannot silently change an existing match.

### Versioned Pool Contract

- Rules version: `party-pool-v1`.
- Pool types: `classics | world | growth-pack | live-event`.
- Stable client IDs: `classics`, `world`, `pack:<packKey>`, `event:<eventKey>`.
- Classics content version: `party-classics-v1`.
- Whole World content version: `party-world-v1`, backed by the exact stored approved code snapshot.
- Growth/Event content version: the selected Pack's exact `PackContentVersion`.
- Stored digest: lowercase SHA-256 over a domain separator plus pool type, keys, version and ordered normalized flag codes.
- Bounds: 1–89 unique two-letter codes; every code must resolve to current stored model provenance when configured. Historical room reads use the stored round provenance and snapshot rather than rebuilding an old catalog.

### API and Viewer Projection

Create body extends with optional `poolId`; omission means `classics`. Configure extends to strict:

```json
{
  "action": "configure",
  "requestId": "uuid",
  "mode": "draw | recall | spy",
  "recallDifficulty": "easy | medium | hard | omitted",
  "poolId": "classics | world | pack:<key> | event:<key>"
}
```

- Existing byte, content-type, same-origin, UUID and unexpected-key rejection remains in force.
- `lobby.pool` returns `{rulesVersion, id, type, title, flagCount, contentVersion}` to every participant.
- `viewer.poolOptions` returns the same public summaries only to the Host while the lobby is configurable; other viewers receive `[]`.
- Public invite preview adds only selected `poolTitle` and `poolFlagCount`.
- No response exposes ordered flag codes, pool digest, Host grant row/source, Event access decision internals or future round order.
- Safe SSE event `lobby.configure` may include mode, difficulty and selected public pool ID/title; it cannot include the snapshot, digest or access facts.

### Data Model and Migration

Create `202607190004_party_flag_pools.sql` after Spy:

- Add `pool_rules_version`, `pool_type`, nullable `pool_key`, nullable `pool_event_key`, `pool_title`, `pool_flag_codes`, and `pool_digest` to `party_lobbies`; retain `pool_version` as the selected content version.
- Backfill every existing lobby as an exact Classics snapshot without changing existing mode/rules/request digest or round rows.
- Constrain the four type-specific key/version combinations, canonical title bounds, 1–89 unique two-letter codes and a 64-character lowercase digest.
- Replace create/mutate/state/invite/export RPC projections atomically. The configure receipt digest includes the resolved pool snapshot; old create/configure retry digests remain reconstructable for pre-migration Classics rows.
- Validate every inserted round flag is a member of `pool_flag_codes`. Existing rounds remain valid after backfill.
- No new browser-readable table is introduced. Lobby RLS and service-role-only RPC grants remain unchanged.
- Memory DB stores the same fields and clones arrays at every boundary so a caller cannot mutate the frozen snapshot.

### Integration Points

- `src/lib/party-pools.ts`: pure ID parsing, snapshot validation/digest, Classics/World construction and deterministic no-repeat sequence.
- `src/server/party-service.ts`: canonical Host resolution, `listAccessGrants`, Event phase validation, viewer projection and round creation.
- `src/lib/packs.ts` / `src/lib/events.ts`: current immutable Pack/Event definitions only; the Party service does not duplicate access policy.
- `src/server/db.ts` and migration RPCs: atomic snapshot persistence, Ready reset, request idempotency, round membership and account lifecycle.
- `PartyLobby.tsx`: daisyUI Card/Radio/Alert presentation inside the existing Host settings; no new public route.

### Security & Privacy

- Only the Host can receive eligible options or configure a pool; authorization is rechecked in the database transaction.
- The server derives the snapshot. Client-provided keys never bypass permanent-grant/Event checks, publication gates or exact Pack versions.
- Ordered codes and future sequence remain server-private, limiting answer precomputation and preserving Spy uncertainty.
- Capability pages retain `noindex, nofollow, nocache`, no canonical, no analytics and no sitemap entry. Party JSON remains `private, no-store`, Cookie-varying and no-referrer.
- Pool labels are bounded public catalog copy; access grant IDs, probability state, owner IDs and digests never enter logs, SSE or analytics properties.
- A malformed stored snapshot fails closed as `PARTY_REVISION_UNAVAILABLE`; it is never silently replaced with Classics.

### Accessibility, Responsive and SEO

- Host settings add one `fieldset` named `Flag pool` with 44px radio-card controls, category labels and flag counts. Selection alone does not write; one explicit configuration action or existing atomic auto-configure action must expose busy/success/error status.
- Non-Host settings use one read-only Card with selected title, type and count. Long Pack/Event titles wrap without widening the page.
- Ready-reset copy names both mode and pool as shared settings. Colour is never the only selected-state indicator.
- At 390px options stack to one column; at desktop they use a bounded two-column grid. Root/main and dialogs do not horizontally overflow.
- `/party` may add accurate visible copy for four pool sources while retaining one H1, its existing canonical, indexability and sitemap entry. Private token metadata remains unchanged. The homepage SEO metadata, H1, JSON-LD and content order are out of scope and must remain unchanged.

### Validation Gates

- Unit: ID parser, snapshot digest/bounds, eligible source rules, World publication filter, deterministic no-repeat cycles and legacy Classics compatibility.
- Service/Memory: default/create, Host-only options/configure, permanent Growth vs Bounty, live/upcoming/ended Event boundaries, stale content version, Ready atomic reset/no-op/idempotency, participant projection, round membership across all modes, reconnect, export/merge/delete and zero-entitlement reads/writes.
- Migration: exact backfill, type/key/version/code/digest constraints, request receipts, round membership, no new browser grants, RLS and rolling Draw/Recall/Spy compatibility.
- API: strict `poolId`, body limits, same-origin/content type, unexpected keys, preview whitelist, cache/no-referrer headers and generic conflicts.
- UI: Host option categories, read-only participant view, selected state, Ready reset, locked-note copy, Growth link, focus/live status and mobile stacking.
- Local release: focused tests, full tests, typecheck, production build, scoped diff, and real 1280×900/390×844 Classics→World→owned Growth→live Event configuration with a second participant, Ready reset and at least one Draw/Recall/Spy round membership check.
- Separate production gates: real Supabase `202607190001`→`202607190004` compile/rollback; two-connection configure/start race; canonical merge during configure; Event exact-end multi-instance clock; 1,000-room load; production secret; HTTP/SEO smoke; explicit deploy approval.

## 5. Risks & Roadmap

### Phased Rollout

- **Increment 46 local**: four source types, Host eligibility, frozen snapshots, deterministic selection, lobby UI, migration and local verification.
- **Staging**: real SQL compile/rollback, grant/configure races, Event boundary, rolling compatibility, cross-instance ordering and load.
- **Later**: Party Recap consent/assets, public policy review, optional CMS-managed Party collections and friend/League shortcuts.

### Technical Risks

- **Whole World bypasses ordinary Pack ownership**: label it as Party-only variety and never create a Pack grant, progress, Sticker or Trophy from selection alone.
- **Event expires mid-room**: validate only when freezing the lobby snapshot; keeping the stored set avoids an unfair mid-match rules change.
- **Catalog deployment changes content**: store exact ordered codes, version and digest; each round also retains exact model/hash provenance.
- **Small Pack repeats in a ten-round match**: deterministic cycles avoid repeats until exhaustion and prevent an avoidable boundary duplicate.
- **Entitlement leak to participants**: project only the selected public summary; Host options omit grant source and locked inventory.
- **Rolling migration breaks old request retries**: backfill exact Classics snapshots and retain a legacy digest reconstruction path in RPC tests.
