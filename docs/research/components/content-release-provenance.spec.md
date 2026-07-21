# Increment 61 — Content Release Draft & Deployment Provenance

## 1. Purpose

Increment 55 established the immutable `content-release-v1` lock. This increment
closes the documented v1.1 repository-workflow gap without creating a production
administrator session or write API:

1. scaffold a deterministic Draft artifact only when the working content snapshot
   intentionally differs from the current Published lock;
2. include reviewed source and license references for every registered local Flag
   path asset in the canonical content snapshot;
3. create and verify Ed25519-signed deployment provenance binding the Published
   release to one source revision, build identity, and deployment environment; and
4. expose only content-safe status and commands on the existing noindex read-only
   operations page.

The release SHA-256 remains an integrity identifier. Only the Ed25519 envelope is a
cryptographic signature.

## 2. User flow

### Content editor

1. Change one or more authoritative content registries.
2. Run `npm run content:validate`; unreviewed drift must fail.
3. Run `npm run content:draft -- --id <release-id> --actor <actor> --created-at <UTC>`.
4. Review the emitted JSON artifact and commit an intentional lifecycle record.

The Draft command refuses a clean snapshot, a duplicate release ID, a timestamp
before the current Published release, malformed identifiers, and any invalid content
domain. It writes no repository file, database row, cookie, entitlement, or player
record; stdout is the reviewable scaffold.

### Build signer

1. Validate the current Published content lock.
2. Run `npm run content:provenance:create` with explicit environment, build ID,
   source revision, key ID, and a CI-only PKCS8 Ed25519 private key.
3. Store the resulting JSON envelope with the deployment artifact.

### Deployment verifier

1. Obtain the signed envelope and the independently configured SPKI Ed25519 public
   key.
2. Run `npm run content:deploy:verify` with the exact expected environment, build ID,
   and source revision.
3. Deploy only when the signature, current release ID, content digest, snapshot
   schema, key ID, build identity, source revision, and environment all match.

Preview, staging, and production are distinct values. A valid staging envelope must
not authorize production.

## 3. Data contracts

### Draft artifact

`content-release-draft-artifact-v1` contains:

- the current Published base release ID and digest;
- the newly computed snapshot digest;
- the complete frozen Draft lifecycle record;
- six content-domain summaries for human review.

No Draft is emitted when the new digest equals the Published digest.

### Reviewed Flag asset reference

Every entry registered in `FLAG_PATH_ASSET_MANIFEST_V1` must have exactly one local
asset object that passes the existing strict geometry, source, license, digest, and
review checks. The canonical Flag domain records:

- asset ID, flag code, revision, and normalized content SHA-256;
- authoritative HTTPS source URL, publisher, retrieval date, and source SHA-256;
- license name plus SPDX ID or HTTPS evidence URL and bounded notice;
- reviewer and review date.

An unregistered asset, a manifest entry without a local asset, missing license
evidence, URL credential, non-HTTPS reference, digest mismatch, duplicate asset ID,
or duplicate flag/asset registration fails content validation.

### Deployment provenance

`content-deployment-provenance-v1` signs the canonical JSON payload with Ed25519.
The payload contains:

- Published release ID, content digest, and snapshot schema version;
- `preview | staging | production` environment;
- 40- or 64-character lowercase hexadecimal source revision;
- bounded opaque build ID and non-secret key ID;
- canonical UTC build timestamp.

The envelope contains only the payload, algorithm `ed25519`, and a base64url
signature. Private key bytes are never serialized or logged. Verification requires
an independently supplied public key and exact expected environment/build/revision.

## 4. Acceptance criteria

- Source/license references are part of the canonical snapshot and therefore change
  the release digest when reviewed metadata changes.
- The release manifest preserves the previous Published record and appends a new
  fully reviewed Published record for the v1.1 snapshot; history is never rewritten.
- Draft scaffolding succeeds for a synthetic intentional diff and fails for the
  current clean Published snapshot.
- Ed25519 round-trip verification succeeds with the matching public key and fails for
  payload tampering, signature tampering, wrong key, wrong environment, wrong build,
  wrong revision, stale release, or content drift.
- CLI failures are non-zero and errors never include private key material.
- `/ops/content/` remains read-only, cookie-invariant, noindex/nofollow/nocache,
  absent from sitemap and analytics, and contains no form, input, button, player data,
  environment secret, private key, or signed envelope.
- Viewing the page or running any gate creates no session and changes no Growth,
  rewards, grants, results, rankings, profile, account, or database state.

## 5. Non-goals and remaining gates

- No authenticated CMS, database Drafts, role provisioning, asset upload, scheduled
  activation, feature flags, cache invalidation, or production rollback orchestration.
- No Mexico publication authorization, new Flag model, Grade change, Daily answer
  change, 500-image scoring set, monetization, or player reward.
- The signed envelope attests the reviewed content release and declared build
  identity. It is not an SBOM, transparency-log entry, reproducible-build proof, or
  substitute for Supabase migration, multi-instance, HTTP/SEO, capacity, and browser
  smoke gates.
- Production key generation, custody, rotation, deployment-provider integration, and
  approval remain external operational responsibilities.
