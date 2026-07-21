# Vexle Implementation and Release Roadmap

- Status: current release-gate roadmap
- Last verified: 2026-07-21
- Local implementation baseline: Increment 67 + advanced-product launch remediation
- Product baseline: `docs/PRD.md`
- Backend/release contract: `docs/BACKEND.md`

This file tracks what remains between the locally verified product and a production release. Historical week-based feature phases were removed because the corresponding local features now exist and the old list falsely presented completed work as future work.

## State model

| State | Meaning |
|---|---|
| Locally implemented | Code exists in the current worktree and the relevant local gates pass |
| Integrated | The intended files are committed on top of current `origin/main`, with required CI evidence |
| Deployed | A deployment marker points to the integrated revision and the service is active |
| Live verified | Canonical user URLs/APIs, cache, data path, and rollback boundary were checked after deployment |

Never infer a later state from an earlier one.

## Current facts

- Increment 67 is locally implemented: Draw Daily Ranking is UTC Today-only with a public Top 100, full private-pool counts/rank, strict result eligibility, authoritative midnight rollover, and private API headers. Its only presentation surface is the homepage sidebar; the retired `/rankings/daily/` path returns 404.
- Advanced-product launch remediation keeps ten discoverable reviewed guides, 90 direct country slugs, noindex for the 80 non-guide slugs, password accounts using one unverified username-or-email identifier with digest-only distributed abuse limits, and enables the implemented Recall, Build, Packs, Events, Bounties, Growth, Archive, Map, Gallery, Stats, Party, Challenge and social surfaces by default. Only explicit emergency rollback returns those routes to private 404 responses. Gate results must be recorded from the current working tree after each change; older test counts or screenshots are not current evidence.
- The local worktree contains broad uncommitted product work and is based on a local `main` behind `origin/main`. It must be reconciled without reset, clean, checkout-overwrite, or pull/rebase over user changes.
- Production is not equivalent to the local baseline. On 2026-07-21 the canonical homepage returned 200 and still contained Build, while `/account`, `/archive`, `/bounties`, `/events`, `/gallery`, `/growth`, `/map`, `/packs`, `/stats`, `/rankings/recall` and `/rankings/daily` returned 404. This advanced-product change has not yet been deployed.
- The current local sitemap and build contain substantially more public and private routes; their presence locally is not deployment evidence.
- The canonical model catalogue contains 90 entries under `flag-model-v4`; Mexico remains independently fail-closed for playable/public publication until the documented SEGOB authorization is satisfied.

## Eight production gates

1. **Repository integration and CI** — reconcile the dirty worktree with current `origin/main`, preserve the live IndexNow verification file and remote SEO fixes, review the full patch, commit intentionally, and run required CI.
2. **Real Supabase migration lifecycle** — compile, apply, smoke, and rollback the migrations in order against an isolated staging project; Memory adapters and static SQL tests are not substitutes.
3. **Permissions, concurrency, and capacity** — verify RLS/RPC/Storage ACLs with separate connections, idempotency and stale-write races, multi-worker claims, indexes/query plans, retention, object lifecycle, abuse limits, and representative P95 capacity.
4. **Secrets and identity** — establish least-privilege Supabase credentials, independent production account/content secrets, KMS/HSM custody and rotation, operator provisioning/revocation, password-account rate-limit migration, trusted proxy/IP-header behavior, and recovery-code operational policy. Player Google/Apple and mail-provider configuration are not advanced-product release gates.
5. **Vercel, aliases, and cache** — configure the exact project/repository/team, least-privilege token, staging alias, seven cache tags, invalidation evidence, quotas, and rate-limit handling.
6. **Staging canary** — deploy the exact signed Git revision, run database/API/browser/mobile/SEO/privacy smoke, verify cache behavior and logs, and retain evidence for the same build promoted to Production.
7. **Production observability and smoke** — verify canonical pages and APIs, redirects, sitemap/robots, analytics exclusions, private headers, provider/cache evidence, log redaction, error monitoring, and real user-facing behavior after cutover.
8. **Rollback, incident, and approval** — rehearse the immutable rollback plan, active-pointer recovery, secret/provider failure handling, incident ownership, and explicit human deployment approval before cleanup.

## Independent authorization gate

9. **Mexico publication** — obtain and review the SEGOB authorization, authoritative local asset, licence record, structured geometry registration, manifest/version evidence, golden regression, and publication-gate approval. Until then `mx` remains visible only where the product explicitly communicates an unavailable entity and is excluded from playable catalogues, Packs, models, and public result sharing.

## Recommended sequence

1. Preserve and review the current dirty worktree; reconcile the four remote commits without losing either side.
2. Create a reviewable integration commit/PR and rerun the complete local gate set.
3. Execute Gates 2–5 in isolated staging infrastructure.
4. Complete the signed Staging canary and retain exact-build evidence.
5. Obtain explicit production approval, deploy the same build, run live smoke, and rehearse rollback.
6. Report the complete result while evidence is preserved; clean branches, artifacts, or temporary data only after the user confirms cleanup from that report.

Mexico authorization may proceed independently and must not delay non-Mexico infrastructure verification, but no implementation shortcut may bypass its publication gate.
