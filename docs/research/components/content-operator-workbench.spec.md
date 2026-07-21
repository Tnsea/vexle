# Increment 62 — Authenticated Content Draft Review Workbench

Implementation status: local implementation and acceptance complete on 2026-07-19;
real provider/Supabase staging, production security gates, and deployment remain open.

## 1. Purpose

Increment 61 can scaffold a repository Draft and verify a signed deployment, but
there is still no strong operator identity or database-backed review record. This
increment implements the first complete CMS v2 slice without treating approval as
deployment:

1. a dedicated content-operator OAuth and session domain, separate from every player
   account, anonymous session, recovery profile, and player OAuth cookie;
2. service-role provisioning for bounded operator labels and explicit
   `editor | reviewer | publisher` roles;
3. database-backed import, review, approval, rejection, idempotency, optimistic
   concurrency, and append-only workflow evidence for repository Draft artifacts;
4. a private noindex workbench at `/ops/content/manage/`; and
5. no Publish mutation until scheduled activation, deployment-provider integration,
   and production rollback have their own contracts.

The existing `/ops/content/` remains a public-cookie-invariant, read-only release
report. It does not become an authentication or mutation surface.

## 2. Operator identity and provisioning

### Identity domain

- Operator OAuth uses the configured Supabase Auth Google or Apple provider with
  Authorization Code + PKCE S256 and a ten-minute signed attempt cookie.
- Operator tickets, subject digests, sessions, and cookies use a dedicated
  `VEXLE_CONTENT_OPERATOR_SECRET`. They never reuse `VEXLE_ACCOUNT_SECRET`,
  `vexle_session`, account OAuth tickets, recovery codes, or player identities.
- Only `VEXLE_CONTENT_OAUTH_GOOGLE_ENABLED=1` and/or
  `VEXLE_CONTENT_OAUTH_APPLE_ENABLED=1`, a valid Supabase public Auth endpoint, and a
  valid operator secret make a provider available. Missing configuration fails closed.
- The OAuth callback retains only the selected provider and a keyed subject digest.
  Provider access/refresh tokens, raw subject, email, name, avatar, and profile JSON
  are discarded.
- An identity must already match one active provisioned operator. Unknown, disabled,
  or roleless identities receive the same generic denial and no operator session.

### Provisioning

- `npm run content:operator:provision -- --provider <google|apple> --actor <label>
  --roles <comma-list>` is a service-role command. The raw provider subject is read
  only from `VEXLE_CONTENT_OPERATOR_SUBJECT`; it is not accepted as an argument or
  printed.
- Actor labels use the existing bounded operational-label grammar and are unique.
- Roles are an ordered unique subset of `editor`, `reviewer`, and `publisher`.
- Provisioning is an explicit upsert with an audit timestamp. Removing or disabling
  an operator remains a service-role operation; no operator may grant their own role
  through the browser.

### Operator session

- A successful callback creates a 32-byte random bearer secret; storage receives only
  a domain-separated SHA-256 digest. The HttpOnly cookie is SameSite=Lax, Secure in
  production, fixed to eight hours, and named `vexle_content_operator`.
- Every authenticated API read re-resolves the session, operator active state, and
  current roles. Disabling or changing the operator therefore takes effect without
  trusting stale cookie roles.
- Sign-out is an explicit same-origin POST that revokes the stored session and clears
  the cookie. Workbench GETs never create a session or player record.

## 3. Draft review lifecycle

### Import

An editor imports the exact JSON emitted by `npm run content:draft` together with:

- a UUID `requestId`; and
- the 40- or 64-character lowercase hexadecimal source revision that produced it.

The server strictly validates `content-release-draft-artifact-v1`, all nested release
and six-domain summary fields, exact object keys, the current Published base ID and
digest, Draft state/audit, snapshot digest equality, actor equality with the current
operator, release-ID uniqueness, source revision, and an artifact SHA-256. Unknown
or extra fields, noncanonical times, a stale base, a Published artifact, or an
impersonated preparer fail closed.

Import stores the complete bounded artifact, source revision, artifact digest,
revision `1`, and an append-only `imported` event. It does not edit source registries,
the Git release manifest, the current Published lock, runtime content, or deployment.

### Review transitions

- `draft → review`: only an operator with `editor`, and only when their actor label is
  the stored preparer. The canonical release lifecycle function remains the oracle.
- `review → approved`: only an operator with `reviewer`; the reviewer actor must differ
  from the preparer even if one identity owns both roles.
- `review | approved → rejected`: only a reviewer. A normalized 10–500 character reason
  is required and stored only in the private workflow event.
- `approved → published` is deliberately unavailable in Increment 62. A publisher
  role is projected for future activation work but grants no publish endpoint yet.

Every mutation requires a UUID request ID, exact expected revision, same-origin
request, bounded strict JSON, a transaction/row lock, and one append-only event.
Replaying the same request and meaning returns the first result; reusing a request ID
for different meaning or using a stale revision returns a stable conflict. Terminal
Rejected records are immutable.

## 4. API and workbench UX

### Routes

- `GET /api/v1/ops/content/oauth/:provider` — starts operator OAuth; no player session.
- `GET /api/v1/ops/content/oauth/callback` — exchanges the code and creates a session
  only for a provisioned active operator.
- `POST /api/v1/ops/content/signout` — revokes the current operator session.
- `GET /api/v1/ops/content/workbench` — availability when signed out; bounded operator
  projection and newest 50 workflow records when signed in.
- `POST /api/v1/ops/content/releases` — authenticated editor import.
- `POST /api/v1/ops/content/releases/:releaseId/transitions` — submit, approve, reject.

Every success and error is `private, no-store`, `Vary: Cookie`, no-referrer, and
noindex. Error text does not distinguish unknown operator, disabled operator, stale
identity, or malformed stored subject. API responses never return subject/session
digests, raw OAuth data, provider tokens, database service keys, player identifiers,
private signing keys, or deployment envelopes.

### Workbench

- `/ops/content/manage/` is a cookie-invariant client shell with a unique H1,
  no canonical, no sitemap, no Analytics, and private/no-store/no-referrer/noindex
  response headers. Personalized operator data loads only from the private API.
- Signed-out state shows only configured provider buttons and a generic access notice.
- Signed-in state shows the bounded actor label, role badges, current Published base,
  import form, and newest 50 release workflow records.
- Editors paste the repository artifact and source revision; the UI never fabricates
  or edits artifact fields. Review actions use explicit buttons and visible state.
- Reviewers see source revision, artifact digest, six summaries, preparer, timestamps,
  private workflow history, and a reason field for rejection. Approve is absent for
  the preparer and absent without reviewer role.
- Publisher role is displayed with an explicit “activation not connected” notice;
  there is no Publish button.
- Desktop uses grouped Cards; 390px uses one column, wrapping digests and full-width
  controls at least 44px. Status is not conveyed by colour alone.

## 5. Storage, security, and remaining gates

- `content_operators`, `content_operator_sessions`, `content_release_workflows`,
  `content_release_workflow_events`, and `content_release_workflow_receipts` use RLS,
  no browser grants, and service-role-only functions. OAuth lookup/session creation and
  every workflow mutation are transactionally validated in the database.
- Operational tables contain no player foreign key and are excluded from player
  merge, export, deletion, Growth, ranking, Gallery, Profile, Party, and analytics.
- Memory storage follows the same identity, concurrency, idempotency, and lifecycle
  contract for deterministic local tests; it is not production evidence.
- This increment does not add WYSIWYG content editing, asset upload/transformation,
  scheduled activation, feature flags, cache invalidation, deployment invocation,
  production rollback, key custody, or Mexico authorization.
- Required local evidence: pure validators/lifecycle, Memory service, route/header and
  migration contracts, unauthenticated and authenticated component states, full test
  suite, typecheck, content validation, production build, 1280px/390px browser checks,
  console checks, and homepage SEO regression.
- Recorded local evidence: focused workbench 7/7 and full suite 611/611 passed;
  typecheck and the six-domain content release validation passed; the production build
  emitted 41 static pages. HTTP checks proved `/ops/content/` remains `public,
  no-store`, `/ops/content/manage/` and every operator API are `private, no-store`, the
  shell is Cookie-invariant, and the homepage SEO contract is unchanged. Browser checks
  covered signed-out and authenticated review/approve flows at 1280×900 and 390×844,
  with no document/main horizontal overflow, controls at least 44px, and zero console
  warnings/errors. These results prove the local slice only, not staging or production.
- Required production evidence remains: real provider approval, operator provisioning
  ceremony, secret rotation, Supabase migration compile/rollback, RLS/RPC ACL with two
  connections, session revocation, concurrent review/approve/reject, audit retention,
  proxy-log redaction, HTTP/browser smoke, and explicit deployment approval.
