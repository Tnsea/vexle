# Vexle Implementation and Release Roadmap

- Status: current release-gate roadmap
- Last verified locally: 2026-07-24
- Local baseline: Increment 67 + advanced-product launch + 120 reviewed country guides; production remains the separately verified 100-guide baseline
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

- Production commit `8302d4f` completed successfully on 2026-07-22 after PR #13. The existing advanced application baseline remains available, while `/flags` now exposes all 100 independently reviewed direct slug links and the live sitemap contains exactly 100 country-guide URLs.
- All ten newest routes return indexable 200 responses with one H1, no `noindex`, and exact self-canonicals: Vietnam, Somalia, Cuba, Togo, Maldives, Honduras, Suriname, Democratic Republic of the Congo, Timor-Leste and Seychelles.
- PR #13 passed verify, advanced-integration, ci-required and Vercel checks. Production deployment `dpl_uJEJq4u3Qdf1jD1Y4PMZZPdxD6RF` reached Ready and the new static pages returned Vercel cache hits before the live smoke completed. User-owned untracked backlink outputs and scripts remained outside the release commits.
- Advanced product application routes are deployed and enabled by default. This does not prove that every real Supabase migration, permission, concurrency, capacity, secret, provider/cache, staging or rollback gate has been completed; those infrastructure and live-data-path gates remain open until evidence is recorded.
- Gate results must be recorded from the current working tree after each change; older test counts, historical “not deployed” increment notes or screenshots are not current release evidence.
- The local canonical model catalogue contains 120 entries under `flag-model-v7`; historical `flag-model-v6` remains frozen at 110 entries, while production and historical `flag-model-v5` remain frozen at 100 entries. `flag-model-v4` remains frozen at 90 entries, and Mexico remains independently fail-closed until the documented SEGOB authorization is satisfied.

## Eight production gates

1. **Repository integration and CI** — completed for the 100-guide catalogue in PR #13; future changes must preserve the same review, SEO, CI and user-owned-artifact boundaries.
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

1. Preserve the live 100-guide catalogue and keep user-owned backlink artifacts outside release commits.
2. Execute the still-open database, permissions, capacity, secrets and provider/cache gates in isolated staging infrastructure.
3. Complete the signed Staging canary for the exact integrated revision and retain the evidence.
4. Rehearse rollback and record production observability evidence for the remaining infrastructure gates.
5. Report the complete result while evidence is preserved; clean branches, artifacts or temporary data only after the user confirms cleanup from that report.

Mexico authorization may proceed independently and must not delay non-Mexico infrastructure verification, but no implementation shortcut may bypass its publication gate.
