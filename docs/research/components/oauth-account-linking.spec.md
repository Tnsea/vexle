# Increment 56 — OAuth Account Linking

> **Current product override — 2026-07-20:** the player Account UI uses one first-party “username or email” identifier plus password. Google and Apple controls and routes are retired from the player surface; no mail service, verification code, magic link, or email reset exists. Credentials use a unique normalized identifier plus a salted versioned scrypt hash, and login/register abuse limits store only HMAC bucket digests. Returning sign-in reuses `account-merge-v2`. The OAuth statements below document retained historical compatibility, not the current player experience or a core-release gate.

## 1. Executive Summary

**Problem Statement:** Vexle can merge anonymous play into an optional recovery profile, but Google and Apple sign-in are still hard-coded as unavailable. Players therefore cannot use an independently verified identity to reconnect on another browser, and the future operator CMS has no reusable strong-identity boundary.

**Proposed Solution:** Add explicit Google and Apple OAuth through Supabase Auth PKCE, bind only an HMAC subject digest to the existing Vexle account, and require a visible `account-merge-v2` review before cross-browser data is merged. OAuth tokens, provider email, display name, avatar, and raw subject never enter Vexle account storage.

**Success Criteria:**

- A configured provider starts with a 256-bit PKCE verifier, S256 challenge, signed single-use attempt, exact callback, ten-minute expiry, and no open redirect; unconfigured providers fail closed without rendering a false sign-in control.
- A valid callback discards access/refresh tokens after extracting and validating the selected provider identity, stores no raw provider subject, email, name, avatar, or token, and exposes only provider label plus Vexle data summaries.
- First-time identity linking and existing-account linking require an explicit confirmation; an identity already bound to another account produces an `account-merge-v2` source/destination/combined/conflict preview before confirmation.
- Callback replay, mismatched browser session/provider/attempt, expired ticket, review drift, duplicate identity, linked-account conflict, and cross-origin mutation are rejected by automated tests.
- OAuth start, review, confirm, sign-out, account export/delete, existing recovery flows, 390px layout, private headers, zero-entitlement rules, typecheck, production build, and full regression pass locally.

## 2. User Experience & Functionality

**User Personas:**

- Anonymous player: has local Daily, Practice, Pack, Growth, Gallery, or social history and wants an easier recovery method.
- Returning OAuth player: signs in on a new browser and wants to inspect the destination before combining local play.
- Recovery-profile player: wants to add Google or Apple without changing their public Ranking name or losing the recovery code.
- Privacy-conscious player: wants provider identity separated from public profile, gameplay, sharing, analytics, and rewards.

**User Stories:**

- As an anonymous player, I want to connect Google or Apple only after a clear confirmation so that a redirect cannot silently move my local data.
- As a returning player, I want to compare local and saved totals plus conflicts before merging so that I understand which Daily/Archive results win.
- As a connected player, I want to see only the provider name and disconnect this browser without publishing my email or deleting my canonical data.
- As a recovery-profile player, I want OAuth to be an additional sign-in method so that existing recovery, devices, Ranking name, Profile consent, and deletion controls continue to work.

**Acceptance Criteria:**

- Account exposes Google and Apple controls only when each provider is explicitly enabled and Supabase Auth has a valid public URL/key configuration. Provider availability is server projected; the browser never receives a service-role key.
- Start is a same-site top-level GET that creates a short-lived HttpOnly SameSite=Lax attempt cookie containing a signed attempt ID, source raw-session binding, provider, PKCE verifier, issued time, and expiry. Authorization uses only the exact Vexle callback URL.
- Callback requires the same raw-session cookie, attempt query, provider, signature, and live expiry, then exchanges one authorization code with the matching verifier. It validates a provider identity in the returned Supabase user and immediately drops the session/token response.
- Callback creates a separate short-lived HttpOnly review ticket with only provider, HMAC subject digest, source session, issued time, and expiry; attempt/code/verifier/token are not copied into it.
- Account loads a provider-labelled review. New identity + anonymous browser shows current local data as the retained account; new identity + existing recovery account shows an additive link. Existing identity + unlinked browser shows source, destination, combined totals, conflict counts, the current `account-merge-v2` rules, and ten-minute expiry.
- Confirm is same-origin JSON POST and requires the live review cookie plus exact review digest. If any summary changed after display, confirm returns a refresh-required conflict rather than applying a stale preview.
- A new identity is atomically bound to the current account. If no account exists, Vexle creates the account in place and returns one newly generated recovery code once; it does not lower or reroll any result, Growth step, reward, key, Pack, Sticker, Trophy, Profile, Ranking, Friend, League, Party, or Activity fact.
- An existing identity on an unlinked browser prepares and commits the established merge token in the confirmation transaction boundary. A browser linked to a different account cannot silently merge two connected accounts and receives a conflict.
- Account view lists `Google` and/or `Apple`, never provider email/name/avatar/raw ID. Public Ranking/Profile names remain separately consented. Export lists provider labels only; account deletion cascades identity digests.
- Sign out clears the current Vexle browser cookie and all OAuth attempt/review cookies. If the browser is a revocable non-primary account session it is also revoked; primary recovery ownership and canonical account data are not deleted.
- OAuth routes and `/account/` are private/no-store/no-referrer, absent from sitemap and analytics token paths. No OAuth state, code, token, verifier, review ticket, subject digest, raw session, or recovery code is placed in a page URL, log, analytics event, share, Profile, Activity, or Changelog payload.

**Non-Goals:**

- Using provider email/name/avatar as Display Name, auto-publishing a Profile, auto-enabling Ranking, discovering friends by contacts, requesting social graph scopes, or sending marketing email.
- Storing or refreshing Supabase access/refresh tokens, calling Google/Apple APIs after callback, password login, magic links, passkeys, organization SSO, or administrator role assignment.
- Automatically merging two already-connected Vexle accounts, transferring ownership based on matching email, or bypassing current merge conflicts and account lifecycle rules.
- Turning OAuth login, linking, review, confirmation, sign-out, export, or deletion into a Growth/reward/entitlement input.
- Claiming production OAuth readiness without provider credentials, callback allowlists, legal copy, staging callback, token-replay, account-deletion, and real Supabase migration evidence.

## 3. AI System Requirements (If Applicable)

No AI system participates in identity matching, merge decisions, provider selection, authorization, or account mutation. Provider identity is matched only by a deterministic HMAC digest of the verified Supabase Auth subject and explicit human confirmation.

## 4. Technical Specifications

**Architecture Overview:**

- `oauth-account.ts` owns strict provider configuration, PKCE generation, signed attempt/review tickets, callback URL construction, token-exchange validation, subject HMAC, review canonical digest, and bounded errors.
- Start route: raw Vexle session → signed PKCE attempt cookie → Supabase `/auth/v1/authorize` redirect.
- Callback route: exact attempt/session validation → `/auth/v1/token?grant_type=pkce` exchange → provider identity validation → signed review cookie → `/account/?oauth=review`.
- Review route: validate review cookie → project new-link, additive-link, already-linked, merge, or conflict state from the account database → return private preview and digest.
- Confirm route: same-origin validation → recompute and compare preview digest → atomically link/create or prepare+commit existing `account-merge-v2` → clear review cookie → return updated Account state and optional one-time recovery code.
- Sign-out route: revoke the current non-primary link when possible, clear Vexle/OAuth cookies, and return to a fresh anonymous browser without deleting canonical data.

**Integration Points:**

- Supabase Auth Google/Apple providers via public project URL and publishable/anon key; service-role key remains confined to the existing database adapter.
- Existing `accounts`, `account_sessions`, `account_merge_tokens`, `account_merge_audits`, `get_account_data_summary_v2`, `get_account_combined_summary_v2`, `get_account_merge_conflicts_v2`, and `commit_account_merge_v2` rules.
- New service-role-only `account_oauth_identities` table and RPCs for identity lookup/list/link plus account-ID merge preparation. RLS is enabled; `anon` and `authenticated` receive no direct table or function access.
- Existing Account Center, export/delete/device lifecycle, recovery code, Public Profile, Activity, Social Safety, Stats, Gallery, Growth, Packs, Archive, Challenge, League, and Party canonical-owner behavior.

**Security & Privacy:**

- PKCE verifier is at least 43 URL-safe characters; attempt and review tickets use independent context-bound HMAC messages with timing-safe verification and canonical UTC expiry. Cookies are HttpOnly, Secure in production, path-scoped, SameSite=Lax, and short-lived.
- Production requires HTTPS Supabase URL, valid publishable/anon key, explicit per-provider enable flag, at least 32-character account secret, and exact public site origin. Development may use localhost but never relaxes ticket/session/provider checks.
- Token exchange uses `cache: no-store`, bounded response size/time semantics where supported, strict JSON shape, matching selected provider identity, and never logs response bodies. Access token, refresh token, ID token, authorization code, PKCE verifier, provider metadata, email, name, and avatar are discarded.
- Database stores only provider enum, HMAC subject digest, account ID, and timestamps. Subject HMAC uses the existing server-only account secret with an OAuth-specific domain separator.
- OAuth review/confirm reads and writes no public-content, analytics, share, result, or entitlement surface beyond the already reviewed account merge transaction. Every merge remains auditable under `account-merge-v2`.

## 5. Risks & Roadmap

**Phased Rollout:**

- MVP / Increment 56: Google/Apple PKCE start/callback, privacy-minimal identity binding, explicit review/confirm, one-time recovery fallback, sign-out, Memory/Supabase contracts, Account UI, export/delete integration, tests, and local desktop/mobile validation.
- v1.1: real Supabase staging migration, Google/Apple console configuration, callback allowlists, provider consent/legal review, dual-browser callback tests, session-revocation audit, production secrets, and HTTP smoke.
- v2.0: explicit provider unlink with last-method protection, re-authentication for destructive actions, passkeys, administrator roles for authenticated CMS, signed deployment identity, and security-event notifications.

**Technical Risks:**

- Provider configuration drift can make a UI control appear before the dashboard provider is ready; explicit enable flags and callback smoke remain required.
- Supabase Auth response shape or PKCE endpoint behavior can change; isolate exchange parsing, fail closed, and test against a real staging project before deployment.
- Existing recovery accounts use their canonical primary browser as owner, so clearing the browser cookie is not equivalent to rotating all previously copied bearer cookies. Strong global sign-out and destructive-action re-authentication remain v1.1/v2 security work.
- Concurrent first link can race across providers or browsers; identity uniqueness and atomic RPCs must choose one account and return a deterministic conflict without orphaning a second binding.
- A stale review can hide newly created conflicts; confirm recomputes a canonical digest and requires the user to refresh whenever the preview changed.
- OAuth availability proves configured code paths, not production compliance. Provider terms, privacy disclosure, age requirements, deletion callbacks, incident response, and real Supabase evidence remain release gates.
