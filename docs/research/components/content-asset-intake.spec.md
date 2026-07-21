# Increment 63 — Reviewed Content Asset Intake

Implementation status: locally implemented and accepted on 2026-07-19; not deployed.

## 1. Purpose and boundary

Increment 63 adds the first private object-storage slice to the authenticated content
workbench. An editor can upload one bounded flag source/reference file with its source
and licence evidence; an independent reviewer can inspect a server-generated safe
preview, approve it, or reject it with a reason.

Approval is evidence that the intake record passed visual and licence review. It does
not add the asset to `src/lib/flag-assets/manifest.ts`, change a Content Release Draft,
unlock Mexico, modify the current Published lock, activate runtime content, invoke a
deployment, or create a public URL. There is no raw-file download or Publish control.

This slice remains wholly outside player Account, results, Growth, rewards, probability,
entitlements, ranking, Gallery, Profile, Party, sharing, analytics, merge, export, and
deletion.

## 2. Accepted intake contract

### Metadata

Every upload requires strict JSON with exact keys:

- a UUID request ID;
- `purpose = "flag-source-reference"`;
- a lowercase two-letter flag code, including a legally blocked target such as `mx`;
- a trimmed 3–80 character internal title;
- a trimmed filename of at most 120 characters with no path separator or control byte;
- exactly `image/png` with `.png` or `image/svg+xml` with `.svg`;
- base64 file content;
- an authoritative HTTPS source URL without credentials;
- a trimmed publisher of at most 160 characters;
- a real `YYYY-MM-DD` retrieval date no later than the server UTC date;
- a trimmed licence name of at most 160 characters;
- optional SPDX ID, HTTPS licence/evidence URL, and a notice of at most 1,000
  characters; at least SPDX or evidence URL is required.

Unknown keys, Unicode/path-confusable filenames, MIME/extension mismatch, invalid
base64, zero bytes, or raw content above 1 MiB fail before persistence. The server,
not the browser, computes the lowercase SHA-256 source digest.

### Binary and preview validation

- PNG must have the canonical eight-byte signature and decode as one non-animated PNG.
- SVG must be valid UTF-8, contain one SVG root, and stay within the supported static
  subset. DOCTYPE/entity, processing stylesheets, script, style, foreignObject,
  iframe/object/embed/image/use/link, event handlers, href/xlink, CSS URL/import,
  data/file/http references, NUL, and control bytes are rejected before Sharp/librsvg.
- Decoded dimensions must be finite integers from 16 through 4,096 pixels, with no more
  than 16 million pixels and one page/frame.
- The only browser-visible representation is a server-rasterized PNG preview fitted
  inside 960×576 without enlargement. Its digest and byte size are recorded separately.
  The raw SVG is never served to a browser by this increment.

## 3. Asset lifecycle

The immutable workflow version is `content-asset-intake-v1`:

1. `draft` — an editor uploaded the validated source and preview; revision 1 appends
   `uploaded` with the uploader actor.
2. `draft → review` — only the same uploader with the editor role can append
   `submitted`.
3. `review → approved` — only a reviewer whose actor differs from the uploader can
   append `approved`; both `visualChecked` and `licenseChecked` must be true.
4. `review | approved → rejected` — a reviewer appends `rejected` with a normalized
   10–500 character reason.

Rejected is terminal. Approved has no activation transition. Every mutation requires
a UUID request ID, exact expected revision, same-origin request, active operator session,
current role, transaction/row lock, immutable previous evidence, and exactly one new
append-only event. Replaying the same request and meaning returns the first record;
reusing the ID for another meaning or sending a stale revision returns a stable conflict.

## 4. Private storage and API

The default Supabase bucket is `vexle-content-intake`; it is private, service-role-only,
limited to the two accepted MIME types, and has no public/authenticated policy. A
deployment may override the name with a bounded `VEXLE_CONTENT_ASSET_BUCKET` only when
an equivalent private bucket is provisioned.

Database metadata uses RLS and no browser grants:

- `content_asset_intakes` stores the full validated workflow and internal object keys;
- `content_asset_intake_events` stores append-only lifecycle facts; and
- `content_asset_intake_receipts` stores request meaning and the first result.

The upload path validates identity and content before object write, uses unique internal
keys, commits metadata with a second session/role check, and best-effort deletes objects
if the database commit fails. No incomplete row is projected. Orphan-object expiry and
bucket lifecycle remain an operational production gate.

Routes:

- `GET /api/v1/ops/content/assets` — newest 50 records for an authenticated operator;
- `POST /api/v1/ops/content/assets` — bounded editor intake;
- `GET /api/v1/ops/content/assets/:assetId/preview` — authenticated raster preview;
- `POST /api/v1/ops/content/assets/:assetId/transitions` — submit, approve, reject.

JSON success/error responses are `private, no-store`, `Vary: Cookie`, no-referrer and
noindex. Preview responses add `Content-Type: image/png`, `nosniff`, a restrictive CSP,
and the same privacy headers. Responses never expose storage bucket/key, raw object,
provider token, subject/session digest, service key, private key, player ID, deployment
envelope, or a reusable public capability.

## 5. Workbench UX and accessibility

- The existing Cookie-invariant `/ops/content/manage/` client shell remains unchanged
  as the HTML boundary; authenticated hydration additionally loads asset intake data.
- Editors see a grouped fieldset with native file input, flag code, title, source,
  publisher, retrieval date, and licence evidence. The selected raw SVG is not locally
  injected into DOM. Upload has one explicit busy/success/error state.
- Asset Cards show state as text plus badge, safe PNG preview, filename/MIME/dimensions,
  raw and preview digests, source/licence evidence, uploader, revision, and append-only
  history. Object keys and raw bytes are absent.
- The uploader can submit. A different reviewer can approve only after explicitly
  checking both visual and licence confirmations, or reject with a bounded reason.
- Desktop uses a two-column preview/evidence Card where space permits. At 390px all
  fields and actions form one column, digests wrap, the preview stays contained, and
  interactive targets are at least 44px. State is never colour-only.
- Approved Cards state that repository registration, release approval, activation and
  deployment are separate unavailable gates. No Upload result can affect public SEO.

## 6. Required evidence and remaining production gates

Local acceptance requires validator/preview/lifecycle tests, Memory idempotency and
concurrency tests, migration/ACL and route-boundary tests, workbench component states,
full test suite, typecheck, Content Release validation, production build, public/private
HTTP header checks, 1280px and 390px browser interaction, console checks, and homepage
SEO regression.

Recorded local evidence:

- focused asset tests: 7/7; related content-operator/release tests: 30/30;
- complete repository suite: 618/618; TypeScript and Content Release validation pass;
- optimized Next.js build: 41 static pages, including all private asset routes;
- unauthenticated asset collection: 401 with private/no-store, Cookie Vary, no-referrer
  and noindex; authenticated preview: inline PNG with private/no-store, CSP sandbox,
  nosniff and digest ETag; raw asset path: 404;
- 1280×720 and 390×844 browser flow: editor upload → submit → independent reviewer
  checks → approve. Document, main and asset Card have zero horizontal overflow; visible
  controls are at least 44px; the private PNG preview loads and stays contained; no raw
  download or Publish action exists; browser logs are empty; and
- homepage title, description, canonical, `index, follow`, unique H1, one JSON-LD,
  favicon and content layout remain at the pre-increment baseline.

Production acceptance remains blocked on real bucket lifecycle rules, malware/content
scanning policy, large-file abuse/rate-limit evidence, orphan cleanup, service-key and
operator-secret rotation, migration compile/rollback, Storage/RLS/RPC ACL, two-connection
concurrency, retention/deletion policy, proxy-log redaction, incident audit export,
real provider provisioning, production HTTP/browser smoke, and explicit deployment
approval. Scheduled activation, feature flags, cache invalidation, deployment invocation,
production rollback, key custody, and Mexico authorization remain later contracts.
