# Vexle Testing and Quality Process

Status: active repository policy

Last reviewed: 2026-07-20

## Quality gates

Every pull request and every push to `main` runs the same required `ci-required` check on Node.js 22. The check uses locked dependencies and the in-memory database adapter, with no production credentials.

The required order is intentional:

1. `npm ci` installs exactly `package-lock.json`.
2. `npm run typecheck` rejects TypeScript contract drift.
3. `npm run build` verifies the production Next.js graph and creates the `.next` artifact required by API integration tests.
4. `npm test` runs every `tests/*.test.ts` suite, including unit, API, persistence, privacy, SEO, and UI-source contracts present in the branch.
5. `npm run security:audit` rejects high or critical production dependency vulnerabilities.
6. `git diff --check` and `git diff --exit-code` reject whitespace errors and tests or generators that modify tracked source files.

Run the complete local gate with:

```bash
npm ci
VEXLE_USE_MEMORY_DB=1 NEXT_TELEMETRY_DISABLED=1 npm run verify
npm run security:audit
git diff --check
```

## Development test selection

- Pure domain or server logic: run the nearest `tests/<domain>.test.ts`, then `npm run test:unit` when shared backend behavior changed.
- Route handlers, cookies, CSRF, persistence, or HTTP response policy: run `npm run build` before `npm run test:api`.
- UI or SEO changes: add a focused source/render contract test, run `npm run verify`, and manually check the affected responsive and keyboard states.
- Dependency or framework changes: use a clean `npm ci`, run the full gate, and inspect the production build route summary.
- Bug fixes: add a regression test that fails before the fix and passes after it.

Targeted commands are for iteration only. `npm run verify` remains the pre-PR authority.

## Test design rules

- Use Node's `node:test` runner and deterministic fixtures.
- Default to the in-memory adapter; tests must not call production Supabase, Vercel, analytics, OAuth, email, or other live services.
- Freeze or inject time, randomness, IDs, and external responses when they affect assertions.
- Keep tests owner/session isolated and safe for parallel execution.
- Write temporary artifacts only below an OS temporary directory and remove them in teardown. Tests must never rewrite repository source files.
- Assert public response shape, privacy/cache headers, and failure behavior in addition to the happy path.
- Do not hide flaky tests with retries. Fix determinism or mark the PR blocked with an owner and follow-up issue.
- Update tests and normative docs in the same pull request when a frozen product contract intentionally changes.

## Pull request and failure workflow

1. Keep each pull request scoped and complete the repository PR template.
2. Wait for `ci-required`; do not merge a red or pending check.
3. Classify failures as regression, intentional contract change, environment failure, or flaky test.
4. For intentional contract changes, update implementation, tests, fixtures, and release/content locks together.
5. For environment failures, rerun only after documenting the transient cause; repeated failures require a fix.
6. Merge with squash after all conversations are resolved. Revert the squash commit if post-merge monitoring finds a regression.

## Main branch protection

The intended `main` policy is stored in `.github/branch-protection.json`:

- changes arrive through pull requests;
- the branch must be current with `main` and pass `ci-required`;
- administrators follow the same rules;
- force pushes and deletion are blocked;
- conversation resolution and linear history are required;
- approval count is `0` while the repository has one maintainer; raise it to `1` when a second active reviewer is available.

GitHub currently returns HTTP 403 for protection on this private repository because the account plan does not include private-repository branch protection. Do not make the repository public as a workaround. After upgrading the account to GitHub Pro or moving the repository to a plan that supports protection, apply the reviewed policy with:

```bash
gh api \
  --method PUT \
  repos/Tnsea/vexle/branches/main/protection \
  --input .github/branch-protection.json
```

Then verify it with:

```bash
gh api repos/Tnsea/vexle/branches/main/protection
```

The required status context can be selected only after the `CI` workflow has completed at least once.
