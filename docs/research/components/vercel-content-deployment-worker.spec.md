# Increment 65 — Vercel Content Deployment Worker

Implementation status: contract frozen; local implementation and acceptance completed on
2026-07-20. No real provider call or deployment has been performed.

## 1. Purpose and provider boundary

Increment 65 supplies the server-only execution process that consumes Increment 64's
signed activation outbox. The production site returned `server: Vercel` on 2026-07-20,
and the repository has no existing deployment workflow, so this increment binds the
first production adapter to Vercel rather than inventing a provider-neutral success.

The worker is not a browser route, player feature, reward, entitlement, commercial
surface, or replacement for release review. It can act only after a Publisher has
scheduled a valid signed plan and the activation API has issued a due claim. It never
receives an Ed25519 private key, operator Cookie, Supabase service key, player identity,
or browser input.

The authoritative provider calls are:

- `GET /v7/deployments` to recover an existing plan-bound deployment after process or
  network failure;
- `POST /v13/deployments` to create one deployment from the exact signed Git SHA;
- `GET /v13/deployments/:id?withGitRepoInfo=true` to verify provider state and Git SHA;
  and
- `POST /v1/edge-cache/invalidate-by-tags` to invalidate the exact seven activation
  tags.

The Vercel API origin is fixed to `https://api.vercel.com`. Configuration cannot redirect
the bearer token to another host.

## 2. Fail-closed configuration

One worker process handles one explicit `staging` or `production` environment. Startup
requires all of the following:

- HTTPS control-plane origin (`http://localhost` is allowed only outside production);
- the independent activation Worker bearer secret;
- Vercel token, project ID, project name, GitHub numeric repository ID, Git ref, and
  optional exact Vercel team ID;
- exact HTTPS staging origin for Staging; Production remains `https://vexle.net/`;
- bounded request, polling, deployment, smoke, and idle intervals; and
- a deployment timeout long enough for real builds but renewed inside the activation
  claim lease.

Values with whitespace, credentials in URLs, query/fragment/path injection, unsafe
identifiers, invalid origins, or timeouts outside the frozen bounds fail before any
network call. Secrets are accepted only from environment variables and are never
printed, persisted, included in provider metadata, or returned to the browser.

## 3. Claim and lease renewal

Each iteration generates independent UUIDs and posts a strict claim for one environment.
An idle response performs no provider call. A claimed plan must be
`content-activation-plan-v1`, remain `claimed`, match the requested environment, contain
the exact current claim ID, expose a canonical unexpired lease, and carry a 40- or
64-character lowercase hexadecimal source revision.

Increment 65 adds `lease_renewed` as an append-only worker event and
`POST /api/v1/ops/content/activations/worker/:planId/renew`. Renewal requires the current
claim ID, exact revision and a new request UUID; it extends the same claim ten minutes
from server time, increments revision, keeps state `claimed`, and is idempotent by
request meaning. The Worker renews before the remaining lease reaches the safety window.
An expired, replaced, terminal, mismatched or stale claim cannot renew or acknowledge.

## 4. Provider idempotency and crash recovery

Before creating a deployment, the Worker lists recent deployments for the configured
project and exact source SHA. A deployment belongs to the plan only when its bounded
metadata contains all three exact fields:

- `vexleActivationPlanId`;
- `vexleActivationBuildId`; and
- `vexleActivationRulesVersion = content-deployment-worker-v1`.

Zero matches allow one `forceNew=1` create. One match is resumed whether it is queued,
building, ready or terminal. More than one match is ambiguous and fails closed without
creating another deployment. Creation supplies the configured GitHub repository/ref,
the plan's exact source SHA, the project name, environment target and only the bounded
metadata above. A lost create response is followed by the same recovery lookup before
the plan may be failed.

The Worker accepts only Vercel deployment IDs, safe hostnames and these states:
`QUEUED`, `INITIALIZING`, `BUILDING`, `READY`, `ERROR`, `CANCELED`, `BLOCKED`.
`READY` is not sufficient until the detailed deployment response reports the exact Git
SHA, configured project, expected target and plan metadata. Provider errors become one
bounded safe activation failure; they do not automatically create a second plan or
retry a terminal activation.

## 5. Cache invalidation and smoke evidence

After exact provider readiness, the Worker invalidates, in order and as one request:

`content-release`, `daily`, `events`, `packs`, `bounties`, `flags`, `grades`.

Vercel's cache API supports `production | preview`; therefore Production maps to
`production` and Staging maps to `preview`. A non-200 response, wrong response shape, or
request timeout cannot be acknowledged as success.

The Worker then requests the exact configured environment root with redirects disabled,
`Cache-Control: no-cache`, a bounded timeout and a bounded HTML body. Smoke requires 200,
`text/html`, the Vexle title marker, exactly the expected final URL and no response body
overflow. Propagation-safe retries stay inside a bounded smoke window and renew the
claim when needed.

Only after provider, cache and smoke all pass does the Worker acknowledge:

- Vercel deployment ID;
- exact signed source revision;
- provider-ready observation time;
- the frozen seven tags and invalidation completion time;
- exact environment origin and smoke completion time; and
- `smokeStatus = passed`.

Times are generated by the Worker in monotonic phase order and still revalidated by the
activation service. Any pre-success failure is acknowledged with a stable uppercase code
and 10–500 character non-secret summary while the claim is still owned.

## 6. CLI, observability, and privacy

`npm run content:deployment:worker -- --environment staging|production [--loop]` runs a
single claim or a bounded polling loop. SIGINT/SIGTERM stop after the current safe step;
they never fabricate success. Logs are one-line JSON containing rules version,
environment, result phase, plan ID and provider deployment ID when known. Logs exclude
authorization headers, tokens, raw provider bodies, signed envelopes, claim IDs, source
repository credentials, Cookie values and Supabase configuration.

The Worker applies response-byte ceilings before JSON/HTML parsing, request deadlines,
redirect rejection, fixed provider origin, encoded path/query values, strict schemas and
safe error mapping. It sends no analytics and changes no player/account/share/growth or
commercial state.

## 7. Local acceptance and remaining production gates

Local acceptance requires configuration rejection tests, claim/idle behavior, exact
Vercel request construction, recovery-before-create, ambiguous recovery rejection,
queued/building polling, lease renewal, exact-SHA/project/target verification, provider
terminal failures, cache-tag order/target, smoke retries/body bounds, success/failure
acknowledgement, secret-redaction/static-boundary tests, typecheck, the full suite,
Content Release validation and production build.

Local acceptance completed on 2026-07-20 with the following evidence:

- Worker protocol tests passed 13/13 and the combined activation/Worker suite passed
  19/19. Coverage includes idle claims, exact Staging and Production targets, exact Git
  SHA and metadata, create-response recovery, ambiguous recovery, queued/building polling,
  lease renewal, provider mismatch/terminal state, exact cache scope, smoke retry, redirect
  rejection, body bounds, success/failure acknowledgement and secret-safe failure output.
- The repository suite passed 637/637 and `npm run typecheck`,
  `npm run content:validate`, `git diff --check`, and `npm run build` all passed. The
  content lock remained
  `sha256:4f3127dece41e581130e5e308de76aa80962e06e8bfba7238dc8bfcedc389d21`.
- The production build generated the same 41 static pages and included the private
  Worker renewal route. Increment 65 changes no page, metadata, sitemap, player service,
  share surface, reward, entitlement, probability or commercial code.
- The implementation consists of the fixed-origin Vercel adapter, bounded CLI,
  configuration contract, activation lease renewal across Memory/Supabase stores and
  the service-role migration contract. Tests use injected fetch/runtime doubles and make
  no Vercel, Supabase, Staging or Production mutation.

Local mocks prove protocol behavior only. Production remains gated on a least-privilege
Vercel token and team/project/repository IDs, real Staging alias, real Supabase migration
compile/rollback, RLS/RPC grants, two-worker renew/reclaim races, Vercel rate limits and
deployment quotas, real cache-tag attachment and invalidation evidence, proxy/log
redaction, secret rotation, staging smoke, production canary, incident rollback drill and
explicit deployment approval. No real provider call or deployment is authorized by this
local increment.
