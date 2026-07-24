# Vexle

Vexle is a browser-based flag memory game: draw a country flag without seeing it, reveal the reviewed reference, compare the result, and continue through free Daily and Practice play.

## Local development

```sh
npm ci
VEXLE_USE_MEMORY_DB=1 npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Memory DB mode is for local development and tests only; production uses the Supabase adapter and must never enable `VEXLE_USE_MEMORY_DB`.

To validate a local change:

```sh
npm run verify
```

CI also runs `npm run security:audit` against production dependencies.

## Current status

- The current worktree includes 120 reviewed guide entrances and 120 direct `/flags/{country-slug}` pages alongside Daily Draw, Practice, Recall, Build, Packs, Events, Bounties, Growth, Archive, Map, Gallery, Stats, Party, Challenges, password accounts and the homepage Daily Top 100. Production commit `8302d4f` remains the separately verified 100-guide baseline from 2026-07-22; the twenty guides added on 2026-07-23 and 2026-07-24 are local release candidates until explicitly deployed. These product surfaces are enabled by default; `NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES=0` is reserved for emergency rollback.
- The chosen login identifier is normalized but unverified. No email provider, verification code, magic link, or email-based reset is part of this release.
- Login and registration attempts are protected by server-authoritative digest-only rate limits; plaintext passwords are never stored.
- Local completion is not a production claim. Verify Git, deployment, canonical URLs, cache, database migrations, and live user paths separately.
- Mexico remains excluded until its documented SEGOB authorization and publication gates are complete.
- The product has no commercial purchase, subscription, advertising, paid entitlement, or share-to-reward path. Access benefits come only from valid play, milestones, server-side probability, or the documented pity rule.

## Documentation map

- [Product baseline](docs/PRD.md)
- [Backend and operations](docs/BACKEND.md)
- [Full feature and gap matrix](docs/VEXLE-FULL-FEATURE-PARITY-PRD.md)
- [Competitor UX flow](docs/VEXLE-ORG-UX-FLOW.md)
- [Current release roadmap](docs/IMPLEMENTATION-ROADMAP.md)
- [Current route and indexing structure](docs/SITE-STRUCTURE.md)
- [SEO strategy](docs/SEO-STRATEGY.md)
- [AdSense readiness and external gates](docs/ADSENSE-READINESS.md)
- [Flag catalogue target](docs/FLAG-CATALOG-TARGET-V5.md)
- [Normative component contracts](docs/research/components/)

## Release boundary

Do not infer “deployed” from a green local build or from documentation. A release requires the repository, signed content provenance, real Supabase migrations and permissions, staging canary, provider/cache evidence, production smoke, rollback readiness, and explicit approval described in the backend and roadmap documents.
