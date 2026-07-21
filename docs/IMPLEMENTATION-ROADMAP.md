# Vexle Implementation and Release Roadmap

- Status: current release-gate roadmap
- Last verified: 2026-07-21
- Local implementation baseline: deployed Increment 67 + advanced-product launch, plus seventy additional reviewed country guides pending integration
- Product baseline: `docs/PRD.md`
- Backend/release contract: `docs/BACKEND.md`

This file tracks the gap between the deployed application, the current local worktree and a fully validated production release. Historical week-based feature phases were removed because the corresponding local features now exist and the old list falsely presented completed work as future work.

## State model

| State | Meaning |
|---|---|
| Locally implemented | Code exists in the current worktree and the relevant local gates pass |
| Integrated | The intended files are committed on top of current `origin/main`, with required CI evidence |
| Deployed | A deployment marker points to the integrated revision and the service is active |
| Live verified | Canonical user URLs/APIs, cache, data path, and rollback boundary were checked after deployment |

Never infer a later state from an earlier one.

## Current facts

- Production deployment `4f1c13c` completed successfully on 2026-07-21 after PR #7. The canonical homepage, Account, Archive, Bounties, Events, Gallery, Growth, Map, Packs, Stats and Recall Ranking routes return 200; the homepage Draw Ranking API returns the Today public board with private no-store headers. The retired `/rankings/daily/` document correctly remains a private no-store 404.
- Production currently exposes twenty reviewed country guides. The current worktree adds seventy independently reviewed long-form guides, bringing the local total to ninety; those additional guides are not integrated, deployed or live-verified yet. Production `/flags/spain` is now indexable and the live sitemap contains twenty country-guide URLs.
- The current branch HEAD is tree-equivalent to refreshed `origin/main`, but its country-page and documentation work is uncommitted. The separate local `main` branch remains behind and must not be used as evidence for the active worktree. Reconciliation must preserve the user-owned untracked backlink outputs and scripts.
- Advanced product application routes are deployed and enabled by default. This does not prove that every real Supabase migration, permission, concurrency, capacity, secret, provider/cache, staging or rollback gate has been completed; those infrastructure and live-data-path gates remain open until evidence is recorded.
- Gate results must be recorded from the current working tree after each change; older test counts, historical “not deployed” increment notes or screenshots are not current release evidence.
- The canonical model catalogue contains 90 entries under `flag-model-v4`; Mexico remains independently fail-closed for playable/public publication until the documented SEGOB authorization is satisfied.

## Eight production gates

1. **Repository integration and CI** — review and commit the seventy new guide modules, their hub/metadata/tests and synchronized documentation on top of current production; preserve the user-owned backlink outputs/scripts, then open a PR and run required CI.
2. **Real Supabase migration lifecycle** — compile, apply, smoke, and rollback the migrations in order against an isolated staging project; Memory adapters and static SQL tests are not substitutes.
3. **Permissions, concurrency, and capacity** — verify RLS/RPC/Storage ACLs with separate connections, idempotency and stale-write races, multi-worker claims, indexes/query plans, retention, object lifecycle, abuse limits, and representative P95 capacity.
4. **Secrets and identity** — establish least-privilege Supabase credentials, independent production account/content secrets, KMS/HSM custody and rotation, operator provisioning/revocation, password-account rate-limit migration, trusted proxy/IP-header behavior, and recovery-code operational policy. Player Google/Apple and mail-provider configuration are not advanced-product release gates.
5. **Vercel, aliases, and cache** — retain the verified production project/repository binding while completing the least-privilege token, staging alias, seven cache tags, invalidation evidence, quotas and rate-limit handling required by the content-deployment workflow.
6. **Staging canary** — deploy the exact signed Git revision, run database/API/browser/mobile/SEO/privacy smoke, verify cache behavior and logs, and retain evidence for the same build promoted to Production.
7. **Production observability and smoke** — verify canonical pages and APIs, redirects, sitemap/robots, analytics exclusions, private headers, provider/cache evidence, log redaction, error monitoring, and real user-facing behavior after cutover.
8. **Rollback, incident, and approval** — rehearse the immutable rollback plan, active-pointer recovery, secret/provider failure handling, incident ownership, and explicit human deployment approval before cleanup.

## Independent authorization gate

9. **Mexico publication** — obtain and review the SEGOB authorization, authoritative local asset, licence record, structured geometry registration, manifest/version evidence, golden regression, and publication-gate approval. Until then `mx` remains visible only where the product explicitly communicates an unavailable entity and is excluded from playable catalogues, Packs, models, and public result sharing.

## Recommended sequence

1. Preserve and review the current dirty worktree; keep the seventy new guides separate from user-owned backlink artifacts.
2. Create a reviewable integration commit/PR for the guide and knowledge-sync patch, then rerun the complete CI gate set.
3. Execute the still-open database, permissions, capacity, secrets and provider/cache gates in isolated staging infrastructure.
4. Complete the signed Staging canary for the exact integrated revision and retain the evidence.
5. Use the existing explicit production approval, deploy the validated revision, verify all ninety guide URLs plus canonical sitemap/cache behavior, and rehearse rollback.
6. Report the complete result while evidence is preserved; clean branches, artifacts or temporary data only after the user confirms cleanup from that report.

Mexico authorization may proceed independently and must not delay non-Mexico infrastructure verification, but no implementation shortcut may bypass its publication gate.
