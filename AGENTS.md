# Vexle project instructions

## Project

- Vexle is a Next.js browser game for drawing flags from memory, comparing results, and progressing through free play.
- The product keeps sharing, but has no purchases, subscriptions, ads, paid unlocks, or share-to-reward paths.
- Mexico remains fail-closed until the documented SEGOB authorization gate is satisfied.

## Run and verify

- Install: `npm ci`
- Local development without Supabase: `VEXLE_USE_MEMORY_DB=1 npm run dev`
- Production build: `npm run build`; serve it with `npm run start`
- Required local gate: `npm run verify` (typecheck, content validation, documentation links, tests, production build, and diff check). CI additionally runs `npm run security:audit`.

## Stack and layout

- Next.js 16 App Router, React 19, TypeScript, Tailwind CSS 4, daisyUI 5, Zod, Sharp, and Supabase adapters.
- `src/app` contains pages and Route Handlers; `src/components` contains UI; `src/lib` contains domain contracts; `src/server` contains server-only services and stores.
- `supabase/migrations` contains append-only production migrations; `tests` mirrors domain, API, persistence, UI, privacy, SEO, and release boundaries.
- Use daisyUI semantic components for new HTML/JSX and preserve the existing warm editorial visual system.

## Sources of truth

- Current product baseline: `docs/PRD.md`
- Current backend and operations contract: `docs/BACKEND.md`
- Full local feature/status matrix: `docs/VEXLE-FULL-FEATURE-PARITY-PRD.md`
- Per-increment normative contracts: `docs/research/components/*.spec.md`
- Remaining release gates: `docs/IMPLEMENTATION-ROADMAP.md`
- Treat planning PRDs as targets unless their header explicitly says implemented or live verified.

## Safety and workflow

- The worktree contains broad user-owned changes. Never use `git clean`, destructive reset, checkout-overwrite, or pull/rebase over it.
- Inspect `git status` and compare `HEAD`, `origin/main`, local runtime, and production separately; local tests do not prove deployment.
- Do not deploy, migrate production, rotate credentials, register Mexico, or clean artifacts without explicit authorization and the documented gates.
- Keep private routes no-store/noindex, secrets server-only, and player/account data isolated from content-operator workflows.
- Use `apply_patch` for intentional file edits and `rg`/`rg --files` for discovery.

## Current direction

- Local and production now share the Increment 67 advanced-product baseline: Daily Draw, Practice, Recall, Build, Packs, Events, Bounties, Growth, Archive, Map, Gallery, Stats, Party, Challenges, social surfaces, 120 reviewed country-guide entrances, 120 direct country slugs, password accounts, and the homepage Daily Top 100. Application release `5723c3d` from PR #20 was deployed and live-verified on 2026-07-26 with all 120 guide canonicals, the 120-URL country sitemap, and the page-specific `how to draw the {country} flag` metadata contract. Advanced surfaces are enabled by default; `NEXT_PUBLIC_VEXLE_ADVANCED_SURFACES=0` is an emergency rollback only.
- Each player account uses one username-or-email login identifier plus a password. The identifier is unverified; do not add email delivery, verification codes, magic links, or password-by-email recovery unless the product direction changes explicitly.
- Next safe work is remote/worktree reconciliation followed by real Supabase migrations, secrets, staging, smoke, rollback, and authorization gates.
