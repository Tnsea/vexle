# Increment 64 — Controlled Content Activation Orchestration

Implementation status: local implementation and verification complete on 2026-07-20; real Supabase/provider deployment remains gated.

## 1. Purpose and trust boundary

Increment 64 connects a reviewed repository Content Release to a durable deployment
outbox. It does not let a browser mutate runtime registries, run shell commands, hold an
Ed25519 private key, or claim that production changed merely because a publisher clicked
a button.

The trusted sequence is:

1. repository review produces a current immutable Published release;
2. CI builds that exact source revision and creates an environment-specific Ed25519
   provenance envelope;
3. an authenticated publisher schedules the signed staging or production deployment;
4. a separately authenticated deployment worker atomically claims a due outbox row;
5. the worker invokes the configured provider outside the browser and returns bounded
   deployment, cache-invalidation, and HTTP-smoke evidence; and
6. only a successful production acknowledgement advances the operational active-plan
   pointer. It does not rewrite the Git release manifest or player facts.

The browser receives provenance payload metadata and a SHA-256 envelope digest, never
the signature, worker secret, provider credential, operator/session digest, or private
key. The feature remains outside player Account, results, Growth, rewards, probability,
entitlements, ranking, Gallery, Profile, Party, sharing, analytics, merge, export, and
deletion.

## 2. Feature flags and environment gates

Activation is fail-closed behind server configuration. The immutable rules version is
`content-activation-rules-v1` and exposes only boolean availability, not environment
values:

- `VEXLE_CONTENT_ACTIVATION_ENABLED` enables authenticated read/schedule/cancel;
- `VEXLE_CONTENT_STAGING_ACTIVATION_ENABLED` enables staging plans;
- `VEXLE_CONTENT_PRODUCTION_ACTIVATION_ENABLED` enables production plans;
- `VEXLE_CONTENT_ROLLBACK_ENABLED` enables production rollback plans; and
- `VEXLE_CONTENT_DEPLOYMENT_WORKER_SECRET` must be a high-entropy worker credential
  before claim/ack routes exist.

Malformed, partial, or disabled configuration returns unavailable and creates no plan.
Flags are deployment configuration, not browser-editable database content. Enabling a
flag performs no deployment.

The server has one configured Ed25519 public key and one bounded expected key ID. The
private key stays CI-only under Increment 61. Key generation, HSM/KMS custody, rotation
ceremony, break-glass access, and provider credentials remain production gates.

## 3. Signed release plan

The immutable record version is `content-activation-plan-v1`. A new release plan accepts
strict JSON with exact keys:

- UUID request ID;
- `kind = "release"`;
- `environment = "staging" | "production"`;
- canonical `activateAt` from now through 30 days in the future;
- the exact `content-deployment-provenance-v1` envelope; and
- optional normalized 10–500 character operator note.

The server verifies the Ed25519 signature with the configured public key and requires
the payload to match the current repository Published release ID, digest and snapshot
schema, the selected environment, a 40/64 lowercase hexadecimal source revision, the
configured key ID, a bounded build ID, and canonical build time. Build time cannot be
more than 30 seconds in the future or older than 30 days.

Production additionally requires a succeeded staging plan for the same release,
content digest, source revision, build ID and key ID within the previous seven days.
The production provenance must be independently signed for `environment=production`;
a staging envelope cannot be reused.

The server computes, rather than accepts, the exact cache tag set:

`content-release`, `daily`, `events`, `packs`, `bounties`, `flags`, `grades`.

Only an active operator with the publisher role may create or cancel a browser plan.
The publisher actor must differ from the repository release approver. At most one live
`scheduled | claimed` plan exists per environment. Same request/meaning restores the
first row; request reuse with another meaning, stale revision, a mismatched current
release, or a second live plan returns a stable conflict.

## 4. Lifecycle, deployment outbox, and acknowledgement

The plan lifecycle is append-only:

1. `scheduled` — publisher created the plan; revision 1 records `scheduled`.
2. `scheduled → claimed` — the worker may atomically claim only when server time is at
   or after `activateAt`; the claim lease lasts ten minutes and records worker request
   ID, claim ID and lease expiry.
3. `claimed → claimed` — Increment 65 may renew the same current claim for ten minutes
   from server time, increment revision and append `lease_renewed`; reclaim after expiry
   still uses a new claim ID and appends `reclaimed`.
4. `claimed → succeeded` — the same claim supplies exact deployment evidence.
5. `claimed → failed` — the same claim supplies a normalized bounded failure code and
   10–500 character safe summary.
6. `scheduled → cancelled` — a publisher explicitly cancels before claim with a
   10–500 character reason.

Succeeded, failed, and cancelled are terminal. An expired claim may be reclaimed with a
new claim ID while retaining the history; the old claim cannot acknowledge. Failed work
is retried only as a new plan and new signed build decision.

Success evidence requires exact keys and values:

- provider deployment ID and the plan source revision;
- provider completion time no earlier than claim time;
- exact cache tags plus canonical cache-invalidation time;
- environment base URL (`https://vexle.net/` for production; configured HTTPS staging
  origin for staging);
- canonical smoke-check time after deployment/cache acknowledgement; and
- `smokeStatus = "passed"`.

Any missing tag, wrong revision/origin, non-monotonic time, failed smoke, or stale claim
cannot produce success. A production success updates a singleton operational active-plan
pointer in the same transaction. Staging success never changes that pointer. Public
runtime content remains the deployed artifact; the pointer is audit evidence, not a
dynamic content selector.

Every change requires a UUID request ID, exact expected revision, transaction/row lock,
meaning digest, idempotency receipt, and exactly one append-only event. Worker claim/ack
uses a separate bearer secret and never accepts the operator Cookie as authority.

## 5. Rollback as a new signed plan

A rollback never mutates or reactivates an old row. An active publisher selects a
previous succeeded production plan while a different succeeded production plan is the
current active pointer. The server creates a new `kind="rollback"` scheduled plan that:

- records `rollbackOfPlanId` as the current active production plan;
- records `targetPlanId` as an earlier succeeded production plan;
- copies the target release/build/source/provenance facts exactly;
- requires `activateAt` from now through 24 hours; and
- uses a new UUID request, revision, receipt and event history.

The deployment worker still claims and acknowledges the rollback as a new provider
deployment. Success atomically changes the active pointer to the new rollback plan. A
rollback cannot target the active plan, staging, a failed/cancelled plan, an unknown
release, or a plan whose provenance is malformed. Rollback does not edit Content Release
history; subsequent forward deployment is another release plan.

## 6. Persistence and HTTP surface

Supabase uses RLS, no browser grants, and service-role-only RPC:

- `content_activation_plans` stores immutable target/provenance facts, schedule,
  lifecycle, claim lease, bounded success/failure evidence, and revision;
- `content_activation_events` stores the append-only audit trail;
- `content_activation_receipts` stores request meaning and first response; and
- `content_activation_state` stores the singleton successful production active plan.

Browser routes:

- `GET /api/v1/ops/content/activations` — availability, current release, active pointer,
  and newest 50 safe plans;
- `POST /api/v1/ops/content/activations` — schedule a signed staging/production release
  or a rollback target; and
- `POST /api/v1/ops/content/activations/:planId/transitions` — cancel scheduled work.

Worker routes:

- `POST /api/v1/ops/content/activations/worker/claim` — claim the oldest due plan for
  one environment; and
- `POST /api/v1/ops/content/activations/worker/:planId/renew` — extend the exact current
  claim by ten minutes with a new idempotent request and append `lease_renewed`; and
- `POST /api/v1/ops/content/activations/worker/:planId/ack` — succeed or fail the exact
  current claim.

Browser JSON is `private, no-store`, `Vary: Cookie`, no-referrer and noindex. Worker JSON
is `private, no-store`, `Vary: Authorization`, no-referrer and noindex. Responses never
contain provider credentials, worker secret/digest, Ed25519 private key, raw signature,
operator identity digest, player ID, asset raw bytes/object keys, or commands to execute.

## 7. Publisher UX and responsive behavior

The existing Cookie-invariant `/ops/content/manage/` HTML shell remains the document
boundary. After authenticated hydration, a publisher sees:

- immutable current Published release/digest and activation availability;
- staging and production cards with active/live/terminal state;
- strict provenance JSON input, activation UTC input, and optional note;
- production prerequisite text identifying the required succeeded staging build;
- a schedule action labelled `Schedule signed deployment`, never a direct Publish claim;
- explicit cancel with a reason before worker claim;
- safe plan history with environment/kind/state/revision, release/digest,
  source/build/key/built-at, provenance digest, schedule, actor, events, cache/smoke
  evidence, and failure summary; and
- rollback selection only for earlier succeeded production plans when the rollback flag
  is enabled.

State is not colour-only. Desktop may use two environment columns; at 390px all fields,
actions, digests and plan evidence are one column, controls are at least 44px, and no
root/Card horizontal overflow is allowed. The UI never renders the raw signature, worker
credential, provider token, shell command, or a false `Published` success before worker
acknowledgement.

## 8. Local acceptance and production gates

Local acceptance requires pure lifecycle/signature/time/rollback tests, Memory
idempotency/concurrency/lease tests, migration/ACL/static route tests, strict browser and
worker HTTP tests, workbench states, full suite, typecheck, Content Release validation,
production build, private/cache headers, 1280px and 390px browser interaction, console
checks, and homepage SEO regression.

Local acceptance completed on 2026-07-20 with the following evidence:

- activation-focused tests passed 6/6, the combined Content Release/provenance/operator/
  asset/activation suite passed 36/36, and the repository suite passed 624/624;
- `npm run typecheck`, `npm run content:validate`, `git diff --check`, and the final
  production build passed; the Increment 64 checkpoint generated 41 static pages and
  contained four activation routes without the temporary QA-session route; Increment 65
  subsequently adds the fifth private renewal route;
- a 1280×720 production-server session rendered equal 402px schedule/rollback cards,
  no document-root overflow, one H1, 44px-minimum controls, and no console warning/error;
- a real 390×844 viewport collapsed those cards into one column, retained all schedule,
  rollback, cancellation, and history states, kept the document root at 375/375px, kept
  controls at least 44px, and produced no console warning/error; the mobile primary-nav
  scroller remained the only intentional inner overflow;
- a publisher cancelled a scheduled QA plan through the rendered form and API, and the
  returned audit state named the actor and normalized cancellation reason;
- unauthenticated browser GET returned only the safe `authenticated:false` configuration
  projection with private/no-store, Cookie Vary, no-referrer, and X-Robots headers; a
  structurally valid worker claim without Bearer authority returned 401 with the same
  privacy headers and Authorization Vary; and
- homepage title, description, `https://vexle.net` canonical, `index, follow`, one H1,
  one JSON-LD block, and `/seo/favicon.svg`/PNG icon links remained intact with no root
  overflow or console warning/error.

Production acceptance remains blocked on real PostgreSQL migration compile/rollback,
RLS/RPC ACL, two-connection scheduling/claim/ack/rollback races, actual CI artifact and
Ed25519 KMS/HSM rotation, worker-secret rotation, provider idempotency/retry semantics,
staging origin and production domain configuration, CDN cache-tag support and purge
evidence, multi-instance scheduler ownership, proxy-log redaction, incident audit export,
long-history retention/P95, production HTTP/browser smoke, on-call rollback drill, and
explicit deployment approval. Mexico remains authorization-blocked regardless of plan
state.

Increment 65 implements the first server-only Vercel consumer for this outbox and the
renewal route above. Its separate provider, cache, smoke and CLI contract is authoritative
in `docs/research/components/vercel-content-deployment-worker.spec.md`; Increment 64's
browser, plan, evidence and production-gate boundaries remain unchanged.
