# Increment 55 — Content Release Registry

## 1. Executive Summary

**Problem Statement:** Vexle currently publishes Daily rotation, Events, Packs, Bounties, Flag models, and Grade rules from separate static registries. Each registry has local validation, but there is no single release identity, cross-domain digest, approval history, or rollback reference proving which exact combination was reviewed together.

**Proposed Solution:** Add a Git-backed `content-release-v1` registry that builds one canonical snapshot across all six domains, locks it with SHA-256, enforces Draft → Review → Approved → Published transitions with two-person approval, and exposes a noindex read-only operator review page plus a CI validation command. Until administrator OAuth exists, editing and state mutation remain repository-reviewed operations; no public write API or production admin session is created. Increment 61 implements the v1.1 repository workflow in the separate authoritative contract `content-release-provenance.spec.md`.

**Success Criteria:**

- One deterministic snapshot covers 100% of current Daily, Event, Pack, Bounty, Flag, and Grade publication inputs.
- Any one-byte content drift makes `npm run content:validate` and the focused test fail closed until a new reviewed release lock is committed.
- Invalid transitions, same-person approval, timestamp reversal, digest mismatch, duplicate release IDs, and mutation of a published lock are rejected by automated tests.
- The operator review page reports the current release, six domain summaries, digest, approval trail, and validation result without exposing draft secrets or adding an indexable URL.
- Content review, validation, diffing, approval metadata, and rollback planning perform zero player, result, Growth, entitlement, ranking, account, or public-content mutation at runtime.

## 2. User Experience & Functionality

**User Personas:**

- Content editor: prepares coordinated Daily, Event, Pack, Bounty, Flag, or Grade changes in the repository.
- Content reviewer: independently verifies cross-domain references, publication gates, dates, version changes, and visible copy.
- Release operator: confirms the approved digest is the one being built and records publication or rollback as a new immutable release.
- Developer: needs a deterministic failure before a partial or cross-version content deployment reaches production.

**User Stories:**

- As a content editor, I want one release summary across all six domains so that I know which related registries must move together.
- As a reviewer, I want a canonical diff and digest so that approval applies to exact bytes rather than a verbal description.
- As a release operator, I want a linear audit trail and explicit rollback reference so that a bad release is corrected without rewriting history.
- As a developer, I want CI to reject unreviewed drift so that static registries cannot bypass the publication process.

**Acceptance Criteria:**

- The canonical snapshot includes stable domain version, item count, public identity, referenced content/model versions, publication windows, rules, thresholds, and visible copy needed to detect meaningful changes.
- Snapshot ordering and JSON serialization are deterministic across runs and independent of object insertion order.
- The current published release stores a unique release ID, schema version, digest, prepared/approved/published actors and canonical timestamps, optional rollback predecessor, and an append-only audit trail.
- Actors use bounded non-secret identifiers. The preparer cannot approve their own release. Every audit entry has a sequential integer, exact action, actor, timestamp, from/to state, and matching release digest.
- A release can move only Draft → Review → Approved → Published. Published and rejected releases are immutable. Rollback creates a new Draft referencing an earlier published release; it never edits or reactivates an old row.
- Validation invokes the existing domain validators and public flag authorization gates before computing a release digest.
- `npm run content:validate` exits non-zero on any domain validation, lock validation, or digest mismatch and prints only content-safe release information.
- `/ops/content/` is read-only, `noindex, nofollow, nocache`, absent from sitemap and analytics, and contains no mutation form, bearer token, draft payload, private identifier, or player data.
- The review page presents six domain cards, current release state, shortened visual digest plus a selectable full digest, approval separation, immutable audit timeline, and the exact CLI gate.
- Viewing the page or running validation never writes the database, localStorage, cookies, analytics, results, Growth, access grants, rewards, collections, rankings, profiles, or accounts.

**Non-Goals:**

- Public or production content editing, WYSIWYG forms, database-backed drafts, asset upload, image transformation, scheduling workers, or a write API.
- Administrator OAuth, role provisioning, password authentication, magic links, or putting a secret in a URL.
- Replacing existing runtime domain registries in this increment; the release lock gates them as a coordinated build artifact.
- Publishing Mexico before authorization, creating the 500-image scoring set, changing Grade bands, changing Daily answers, or introducing commercialization.
- Silently correcting a published release in place; every correction and rollback is a new reviewed release.

## 3. AI System Requirements (If Applicable)

No AI system participates in content selection, approval, validation, or publication. The registry uses deterministic TypeScript validators, canonical JSON, SHA-256, and human review. Future AI-assisted copy or flag checks must remain advisory, cite sources, and cannot approve or publish a release.

## 4. Technical Specifications

**Architecture Overview:**

- `content-release.ts` imports the six authoritative registries, invokes their existing validators, constructs one normalized projection, serializes it with canonical JSON, and calculates `sha256:<64 lowercase hex>`.
- `content-release-lock.ts` stores the immutable reviewed release manifest separately from computed runtime content. Validation compares its locked digest to the computed snapshot and fails closed on mismatch.
- Pure lifecycle functions create a Draft, submit it for Review, approve with a different actor, publish, reject, and create a rollback Draft. Each action returns a deep-frozen replacement and appends one audit entry.
- `scripts/validate-content-release.ts` validates domain registries, release history, current lock, and digest for CI/local use.
- `/ops/content/` reads only the validated projection and lock on the server and renders a generic read-only report.

**Integration Points:**

- Daily: `DAILY_FLAG_CODES_V1`, epoch, and current flag/model provenance.
- Events: complete `liveEventManifest`, Pack references, UTC windows, and rules version.
- Packs: complete `packCatalog`, content versions, access types, copy, and ordered flag codes.
- Bounties: rules version, catalog version, scoring/Grade versions, threshold, target count, and explicit eligible pool.
- Flags: authorized public `flagCatalog` identities with model version, asset hash, template/compiler versions, and model detail.
- Grade: every registered version and ordered F–S+ bands.

**Security & Privacy:**

- The release registry contains public or operational content metadata only. It never imports player storage or accepts HTTP input.
- Release actor names are bounded operational labels, not emails, account IDs, credentials, recovery codes, or OAuth subjects.
- The operator page has no canonical, no sitemap, no analytics, `noindex`, and no mutation controls. It does not create a session or read cookies.
- Canonical snapshots and audit logs exclude environment variables, secrets, filesystem paths, database IDs, capabilities, player data, results, drawings, and entitlement state.
- SHA-256 is an integrity identifier, not a signature. Increment 61 adds a separate Ed25519 build/deployment provenance envelope; administrator identity and production key custody remain separate controls.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP / Increment 55: six-domain deterministic snapshot, immutable published lock, lifecycle/rollback pure functions, CI validator, focused tests, and noindex read-only review page.
- v1.1 / Increment 61: completed locally under `content-release-provenance.spec.md` — repository Draft scaffolding from intentional drift, signed build provenance, reviewed source/license references per local Flag path asset, and exact deployment-environment verification.
- v2.0: authenticated operator UI, database-backed draft/approval records, scheduled activation, feature flags, asset pipeline, multi-instance cache invalidation, and production rollback orchestration.

**Technical Risks:**

- Import cycles: the registry must remain a build/ops consumer of domain registries; runtime domain modules must not import it back.
- Large snapshots: the full snapshot is kept server/build-only and the UI receives summaries, not heavy vector paths or source assets.
- False confidence: a matching digest proves reviewed repository content, not that Supabase migrations, CDN caches, or every production instance deployed it; staging and production smoke remain explicit gates.
- Review identity: repository actor labels demonstrate lifecycle rules locally but are not strong production authentication. Public writes remain disabled until real administrator identity is available.
- Rollback compatibility: old content may be unsafe after model or schema removal. Rollback planning must rerun all current validators and cannot bypass current authorization/publication gates.
