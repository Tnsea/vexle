# Vexle Implementation and Release Roadmap

- Status: current release-gate roadmap
- Last verified locally and in production: 2026-07-26
- Current baseline: Increment 67 + advanced-product launch + 120 reviewed country guides in application release `5723c3d`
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

- Application release `5723c3d` completed successfully on 2026-07-26 after PR #20. `/flags` exposes all 120 independently reviewed direct slug links, every guide uses its page-specific how-to-draw metadata contract, and the live sitemap contains exactly 120 unique country-guide URLs.
- All ten newest routes return HTTP 200 with self-canonicals: Bahrain, North Macedonia, Rwanda, Namibia, Malawi, Burundi, Djibouti, Guinea-Bissau, Central African Republic, and São Tomé and Príncipe. Germany returns the expected how-to Title, Description, single H1, and canonical; Mexico remains HTTP 404 and absent from the sitemap.
- PR #20 passed verify, advanced-integration, ci-required and Vercel checks. GitHub Production deployment `5606671915` for `5723c3d` reached success before canonical live smoke completed. User-owned privacy/analytics changes, backlink outputs and scripts, generated outputs, and screenshots remained outside the release commits.
- Advanced product application routes are deployed and enabled by default. This does not prove that every real Supabase migration, permission, concurrency, capacity, secret, provider/cache, staging or rollback gate has been completed; those infrastructure and live-data-path gates remain open until evidence is recorded.
- Gate results must be recorded from the current working tree after each change; older test counts, historical “not deployed” increment notes or screenshots are not current release evidence.
- The local and production canonical model catalogue contains 120 entries under `flag-model-v7`. Historical `flag-model-v6`, `flag-model-v5`, and `flag-model-v4` remain frozen at 110, 100, and 90 entries respectively, and Mexico remains independently fail-closed until the documented SEGOB authorization is satisfied.

## Eight production gates

1. **Repository integration and CI** — completed for the 120-guide catalogue and how-to metadata contract in PR #20; future changes must preserve the same review, SEO, CI and user-owned-artifact boundaries.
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

1. Preserve the live 120-guide catalogue and keep user-owned backlink artifacts outside release commits.
2. Execute the still-open database, permissions, capacity, secrets and provider/cache gates in isolated staging infrastructure.
3. Complete the signed Staging canary for the exact integrated revision and retain the evidence.
4. Rehearse rollback and record production observability evidence for the remaining infrastructure gates.
5. Report the complete result while evidence is preserved; clean branches, artifacts or temporary data only after the user confirms cleanup from that report.

Mexico authorization may proceed independently and must not delay non-Mexico infrastructure verification, but no implementation shortcut may bypass its publication gate.
