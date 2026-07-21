# Party Recap & Share — Increment 47 Authoritative Specification

Status: authoritative for local implementation. Product discovery reuses the approved full-parity scope and the user-confirmed constraints: complete competitor parity, sharing retained, all commercial logic removed, and access benefits earned only through valid play. Current product decisions are a participant-private completed recap plus an optional 30-day public capability that requires explicit consent from every match participant; the Host and every participant may revoke public access.

## 1. Executive Summary

### Problem Statement

Party currently ends at a local final-standings card and exposes only the latest round, so players cannot review the whole match or safely share the podium and real artwork with their group.

### Proposed Solution

Add `party-recap-v1`: a server-authoritative, participant-private recap for every completed Draw, Recall and Spy room, plus an explicit all-player consent and Host-publish flow for a revocable, unindexed public recap and a locally rendered 1080×1350 share card.

### Success Criteria

- Every completed room participant can review the podium and every completed round without revealing the recap to outsiders or creating a new session.
- A public recap cannot exist until every completion-roster player explicitly consents to their Party display name and submitted artwork being public; a missing, declined or revoked consent fails closed.
- Public and private projections contain no session/owner/player/result IDs, token digest, drawing timeline, internal entitlement, Growth decision, submission request ID or individual Spy ballot.
- Draw/Recall recap rows reproduce server scores, winners, damage and artwork; Spy recap rows reproduce composite artwork, Spy outcome and aggregate vote result from stored facts.
- Focused tests, full Party tests, full repository tests, typecheck, production build, diff check and 1280×900/390×844 real-browser private→consent→publish→revoke flows pass with no console errors, root overflow or primary control below 44px.

## 2. User Experience & Functionality

### User Personas

- **Participant**: wants to relive a completed Party without making their work public.
- **Privacy-conscious participant**: wants a clear, reversible choice before their name or drawing appears in a share link.
- **Host**: wants to publish one stable group recap after everyone agrees.
- **Group-chat viewer**: wants a readable podium and round highlights without joining the original room.
- **Returning participant**: wants the same recap after refresh while the Party retention window remains valid.

### User Stories

#### Story 1: Review a private completed match

As a participant, I want to open the completed room recap so that I can review standings and each round.

Acceptance criteria:

- Completed room state shows `Review full recap` to every completion-roster participant.
- The private recap contains mode, pool title, completed time, round count, final standings and ordered rounds.
- Draw/Recall rounds show country, winner(s), score, damage and actual submitted drawing; timed-out/non-submitted players show a text placeholder.
- Spy rounds show country, composite four-region artwork, Spy public outcome (`caught` or `escaped`) and aggregate operative-vote count; individual ballots are not included.
- Opening, paging, refreshing and downloading a local card are read-only and never mutate Growth or access.
- Non-participants, deleted owners, invalid revisions, non-completed rooms and expired rooms return the same stable unavailable projection.

#### Story 2: Give or withdraw public-share consent

As a participant, I want to decide whether my Party name and artwork may appear publicly so that sharing is voluntary.

Acceptance criteria:

- Consent defaults to `not-given`; Ready/artwork acknowledgement is not reused as public consent.
- The consent copy names the exact room and says the public link may display the Party name and submitted artwork for up to 30 days.
- An explicit same-origin POST with a UUID `requestId` records `consent`; a second explicit action records `withdraw`.
- Consent/withdraw are idempotent. Withdrawal invalidates any current public recap before returning success.
- The private recap displays only aggregate status (`n of n agreed`) plus the viewer's own state; it never exposes which other participant has not agreed.
- Consent, withdrawal and public-share eligibility do not add Growth steps, change probability/guarantee, grant Pack access or create any collectible.

#### Story 3: Publish or revoke the public recap

As the Host, I want to publish a recap after everyone agrees and revoke it later so that I control group distribution without overriding participant privacy.

Acceptance criteria:

- Only the completion-roster Host can publish, rotate or revoke.
- Publish rechecks completed status, immutable provenance, all-player current consent, retained source data and artwork size before mutation.
- Publish returns a 32-byte secret-derived pseudorandom HMAC capability exactly once; storage uses only a domain-separated SHA-256 digest.
- Repeating the same `requestId` returns the same existing capability only to the same Host session; rotating explicitly revokes the old token before returning a new one.
- Public expiry is the earlier of 30 days after publication and the source Party retention deadline.
- Host revoke or any participant withdrawal immediately makes all current public tokens unavailable.
- No automatic publish, auto-copy, auto-share or publish-on-complete behavior exists.

#### Story 4: View and share the public recap

As a group-chat viewer, I want a concise public recap and downloadable card so that I can understand the result without joining the room.

Acceptance criteria:

- `/party/recap/:token` is a cookie-invariant public capability shell; GET does not create a session or Party membership.
- The public page shows Vexle branding, mode, pool title, completed date, podium, standings and all sanitized round highlights.
- Public Draw/Recall round artwork includes only consented completion-roster submissions; Spy uses the sanitized composite and aggregate outcome.
- `Share recap` uses Web Share when available, then copy link/text; all failures retain a manual copy fallback.
- The client renders a 1080×1350 PNG containing mode, pool, podium and one winning artwork per Draw/Recall round or one composite per Spy round. The public page may show every sanitized submission.
- Copy, system share and download provide explicit success/failure status and produce no entitlement or reward mutation.

### Non-Goals

- Public discovery, search, sitemap inclusion, indexing, spectator mode or live match access.
- Free-text chat, reactions, comments, mentions, notifications, follower/friend graph or League auto-posting.
- Individual Spy ballots, private role history before match completion, drawing timelines or replay video.
- Editing drawings, scores, names, podium order or per-round facts inside Recap.
- Permanent public galleries, object-storage CDN publication, more than the existing Party retention window or production deployment.
- Winner bonuses, referral rewards, sharing rewards, advertisements, subscriptions, purchases, boosts or commercial multipliers.

## 3. AI System Requirements

### Applicability

No AI system is used. Recap facts are deterministically projected from server-authoritative Party rows, and the PNG card is rendered locally from that sanitized projection.

### Evaluation Strategy

- Recompute final and per-round ordering from frozen stored facts in tests and compare exact results.
- Validate public/private field allowlists and scan serialized payloads for internal identifiers, digests, timelines and entitlement fields.
- Pixel/image tests verify every public artwork belongs to a consented stored submission or Spy region and no draft is selected.

## 4. Technical Specifications

### Architecture Overview

1. A completed participant requests a private recap using the existing HttpOnly Party session and lobby capability.
2. The service loads all retained rounds/submissions/Spy regions and projects `party-recap-v1` with stable public-safe recap keys rather than database IDs.
3. Participant consent mutations are recorded per lobby/player with request receipts; withdraw transactionally revokes active publications.
4. Host publish rechecks all consent and creates a digest-only public capability referencing the completed lobby.
5. Public API resolves the token without session creation, revalidates publication/consent/source retention and emits a sanitized `no-store` projection.
6. Browser UI renders the same projection and creates the 1080×1350 PNG locally; the server never stores the generated card.

### Integration Points

- Private read: `GET /api/v1/party/lobbies/:lobbyId/recap`.
- Participant consent: `POST /api/v1/party/lobbies/:lobbyId/recap/consent` with strict `{ action: "consent" | "withdraw", requestId }`.
- Host publish/rotate/revoke: `POST /api/v1/party/lobbies/:lobbyId/recap/publication` with strict `{ action: "publish" | "rotate" | "revoke", requestId }`.
- Public read: `GET /api/v1/party/recaps/:token`; document: `/party/recap/:token`.
- Database migration: `202607190005_party_recap.sql` after Party migrations `001`–`004`.
- Memory and Supabase adapters must return the same complete-record ordering, consent, receipt, publication and revocation semantics.

### Data Contract

- `party_recap_consents`: `lobby_id`, `player_id`, `status`, `consented_at`, `withdrawn_at`, `updated_at`; one row per completion-roster player.
- `party_recap_publications`: `lobby_id`, `token_digest`, `status`, `published_by_player_id`, `published_at`, `expires_at`, `revoked_at`, `revision`; at most one active publication per lobby.
- Existing Party mutation receipts may be extended with recap actions or a bounded recap receipt table may be added; request replay must never mint a second token.
- Private recap includes viewer-only consent state, aggregate agreed/required counts and Host publication controls.
- Public recap is a strict subset with synthetic stable keys such as `round-1` and `player-1`; it contains no database/canonical owner identifiers.
- Card selection is deterministic: every Draw/Recall round uses all tied first-place submitted artwork up to three, then stable join order; Spy uses the round composite. If the vertical card exceeds ten artwork panels, later rounds remain on the page and the card shows the first nine plus a textual remainder count.

### Security & Privacy

- Existing Party invite token is never a public recap token; recap publication uses an independent 32-byte secret-derived pseudorandom HMAC capability and domain-separated digest.
- Private success/error responses use `private, no-store`, `Vary: Cookie`, `Referrer-Policy: no-referrer` and no analytics.
- Public JSON and document use `no-store`, `no-referrer`, `X-Robots-Tag: noindex, nofollow, noarchive, nosnippet`, no canonical, no sitemap and no analytics; the document body is identical with and without Cookie.
- Public GET never creates a session, refreshes Party heartbeat, changes retention, records view counts or performs a reward mutation.
- All mutations require existing participant session, exact same-origin, `application/json`, bounded body, strict keys and UUID request ID.
- Source room completion, retention, flag/model provenance, player roster, submitted artwork and all consent are revalidated on every public read; any failure closes the recap without partial data.
- Individual consent withdrawal and Host revoke are atomic with active-publication invalidation. Deletion of a participant or lobby cascades consent/publication removal; account merge does not merge two distinct Party player identities inside one completed recap.
- Account export may include the viewer's consent/publication status and timestamps, but never token/digest, other players' consent state or public-view telemetry.

## 5. Risks & Roadmap

### Phased Rollout

- **MVP / local**: private complete recap, explicit consent/withdraw, Host publish/revoke, sanitized public page, copy/system share, local static card, Memory DB and migration contract.
- **v1.1 / staging**: real PostgreSQL migration/rollback, two-connection consent/publish/withdraw races, source-retention cleanup, token rotation, RLS/RPC ACL and capacity profiling with maximum 10×6 artwork rows.
- **v2.0 / production**: production HTTP/SEO/browser smoke, abuse monitoring without token logging, optional private object storage only if payload limits fail, and explicit deployment approval.

### Technical Risks

- **Large recap payloads**: up to 60 PNG submissions can exceed browser/server budgets. Enforce existing per-image limits, total response ceiling, no timelines, lazy round expansion and staging RSS/P95 gates; if exceeded, move only consented images to private expiring object storage.
- **Consent race**: publish concurrent with withdraw could expose artwork. Lock lobby, completion roster, consent rows and publication in stable order; withdraw wins by revoking active publication in the same transaction.
- **Token leakage**: capability could appear in referrers, analytics or logs. Use no-referrer/no analytics, query-free relative links, route log redaction and digest-at-rest.
- **Stale or tampered facts**: recap may disagree with final standings. Recompute/validate provenance, placements and completion constraints; fail closed rather than repairing on read.
- **Spy privacy regression**: public output could expose ballots or pre-result roles. Use a dedicated recap projector that reads only resolved Spy outcome and aggregate votes; tests forbid ballot fields.
- **Mobile memory pressure during PNG generation**: card render may fail. Limit selected panels, release object URLs/canvases, show progress/cancel and preserve copy-link fallback.

### Release Gates

- Unit/service/API/UI/migration tests cover three modes, ties, timeouts, all-consent, missing/withdrawn consent, publish/retry/rotate/revoke, expiration, outsider, deletion, merge, no-entitlement and field allowlists.
- Real browser covers private recap, all participants consent, Host publish, outsider public view, copy/share/download fallback, participant withdrawal and closed public view at 1280×900 and 390×844 with keyboard/focus checks.
- Real Supabase runs `001`→`005` forward/rollback, actual function compilation, RLS/RPC ACL, digest-at-rest, concurrent publish/withdraw/rotate, cleanup, payload/RSS/P95 and multi-instance reads.
- Public page remains noindex/no canonical/no sitemap/no analytics; homepage and public `/party` title, description, canonical, robots, unique H1, JSON-LD, favicon and content layout remain unchanged.
- No deployment occurs without separate explicit approval.
