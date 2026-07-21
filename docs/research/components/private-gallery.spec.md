# Private Gallery and Collectibles Specification

## Overview
- Route: `/gallery/` (`noindex, nofollow`).
- APIs: `GET /api/v1/gallery`, private thumbnail and drawing image endpoints, `GET /api/v1/collectibles`, and Sticker equip mutation.
- Gallery is private by default and never exposes a public gallery/profile URL.
- Increment 32 adds reversible per-result visibility and an owner-verified, selected-item ZIP export. Both are private presentation/data-portability actions: they do not delete a result, publish a Gallery, revoke an existing signed result share, or change any gameplay fact or entitlement.

## Saved-item rules
- Daily and Archive keep their authoritative saved result per UTC date.
- Practice keeps the latest drawing per flag.
- Pack Draw keeps the latest drawing per `(pack, flag)`.
- Party is excluded. Recall and Build do not contain a freehand drawing and therefore are not represented as Gallery artwork.
- Server filters cover mode, country, Pack, minimum/maximum score, and creation date range.

## Reversible visibility
- A nullable `results.gallery_hidden_at` timestamp belongs to the saved Draw result. `null` means visible; a non-null server timestamp means hidden. It is not a deletion marker and never changes Stats, World Map, Sticker/Trophy state, Growth, Pack access, Archive Keys, ranking eligibility, result ownership, or signed shares.
- Latest-item deduplication runs across visible and hidden rows before the requested visibility is applied. Hiding the latest Practice or Pack result therefore leaves that logical Gallery slot absent from the visible view; an older drawing must never reappear as a privacy bypass.
- The hidden view shows a result only while that row remains the latest item for its Gallery slot. A later Practice or Pack drawing starts visible and supersedes the older hidden row, matching the existing latest-only Gallery contract. Historical rows remain in account export but are not turned into a new all-history Gallery.
- `GET /api/v1/gallery?visibility=visible|hidden` defaults to `visible`. Visibility is part of the signed cursor query hash, so a cursor cannot cross visible/hidden views. A monotonic canonical-owner Gallery revision is also signed into the cursor and checked atomically; any result or visibility change makes an old cursor fail with `409 STALE_GALLERY_CURSOR` instead of drifting totals or skipping rows. The response identifies the active visibility and returns global latest-slot visible/hidden counts for the tab labels.
- `PATCH /api/v1/gallery/items/:resultId` accepts exactly `{ "hidden": boolean }`, derives the canonical owner from the HttpOnly session, and records server time. It is idempotent. An unknown or other-owner result returns the same `404 GALLERY_ITEM_NOT_FOUND`; malformed IDs/bodies fail closed. The mutation requires the full scheme/host/port same origin and returns `private, no-store` with `Vary: Cookie`.
- Hide and restore refresh the active filter/view from a new snapshot and clear stale selection. Restore is offered only from the hidden view; hide is offered only from the visible view. Both remain keyboard reachable and announce success/failure through a polite live region.
- Hiding does not revoke a previously issued 30-day result link. A user may still open or actively share an owned hidden result; the action shares only that result and never the Gallery.

## Selected-item ZIP export
- Batch export is an explicit selection workflow, not “export the current page automatically” and not a replacement for the full account JSON export. The UI allows selecting 1–24 currently loaded cards in either visibility view, selecting/clearing the loaded set, and downloading only those IDs.
- `POST /api/v1/gallery/export` accepts exactly `{ "resultIds": number[] }`. IDs must be unique positive safe integers; the array length is 1–24. The server resolves the canonical owner and verifies every requested row before producing any bytes. A missing or other-owner item fails the entire request with the same `404 GALLERY_EXPORT_NOT_FOUND`; partial archives are forbidden.
- The mutation requires the full scheme/host/port same origin. Success uses `application/zip`, `Content-Disposition: attachment`, `X-Content-Type-Options: nosniff`, `Cache-Control: private, no-store`, and `Vary: Cookie`. Errors keep the same private cache boundary.
- The archive uses stored ZIP entries with CRC32 and contains one original PNG per selected result plus `manifest.json`. File names are generated server-side as ordered ASCII names and never contain a session/account/result ID or user-controlled path. The manifest rules version is `gallery-export-v1` and may contain only file name, country/flag code, mode, score/Grade, Daily/Archive date, Pack title, completion timestamp, and hidden state.
- Each original PNG may not exceed 3 MiB and the selected originals plus manifest may not exceed 48 MiB uncompressed. A service-role-only database RPC validates canonical ownership, completeness and decoded byte bounds before returning any base64 payload to Node. An oversized selection fails atomically with `413 GALLERY_EXPORT_TOO_LARGE`; no partial file is sent. ZIP creation never writes an object-store/public URL or persists a server-side archive.
- Export generation, download, cancellation, or retry does not create a share, analytics identity, gameplay event, Growth step, probability change, guarantee progress, Archive Key, Pack grant, Sticker, or Trophy.

## Stable pagination
- The first request defaults to 12 items. Clients may request 1–24 items with `limit`; additional pages use the opaque `cursor` returned in `pagination.nextCursor`.
- The cursor is HMAC signed, tied to the canonical session, normalized filter set, visibility and page size, and contains a fixed first-page snapshot plus the last `(createdAt, id)` boundary. Tampered, cross-account, cross-filter, cross-visibility or page-size reuse returns `400 INVALID_GALLERY_CURSOR`.
- Ordering is always `created_at DESC, id DESC`. Every later page keeps the first page's `snapshotAt`, so a new drawing saved during browsing appears after a refresh and cannot shift or duplicate items in the current traversal.
- Latest-item deduplication and all filters run in the database before the cursor boundary and page limit. Gallery list queries return metadata only; they do not select or transfer the original base64 PNG column.
- The response includes `pageSize`, current-page `returned`, full filtered `total`, `hasMore`, `nextCursor`, and `snapshotAt`. Country filter options come from the complete deduplicated snapshot rather than only the visible page, so changing other filters cannot accidentally erase the country choices.

## Private images and sharing
- Gallery JSON returns same-session thumbnail and full-image URLs, never base64 artwork.
- Cards load `/api/v1/gallery/items/:resultId/thumbnail`, an on-demand 480×288 WebP generated from the owned 900×540 PNG. The full PNG endpoint is requested only after the user opens the artwork dialog.
- Both image endpoints verify result ownership against the canonical HttpOnly session and use `private, no-store`; another session receives the same 404 as an unknown result.
- Opening a card uses a keyboard-trapping HTML `dialog`.
- `Share result` reuses the existing 30-day signed result link. Only the selected result becomes accessible; the Gallery remains private.

## Sticker and Trophy shelf
- Stickers come only from server Pack progress with `sticker_earned_at`; an unearned ID is rejected even if the client sends it directly.
- The shelf supports search and sort by newest, country, or Pack, and equips at most one Sticker.
- Current-content-version Pack Trophies are listed beside the Sticker shelf.
- The equipped Sticker appears on World Map, public Daily ranking rows, and signed result share copy/page.
- Account export includes the equipped `(packKey, flagCode)` preference. Recovery merge keeps the destination choice; if none exists it inherits the source choice after Pack progress merges.

## Responsive and accessibility
- Gallery cards render three columns, then two, then one. Filters render six columns, then two, then one.
- The paging footer announces `Showing x of y`, uses a labelled `Load more` control, exposes loading state with a spinner, appends without duplicate IDs, and announces the number of newly loaded drawings through a polite live region.
- Changing or resetting any filter starts a fresh snapshot and discards the old cursor. Query and load-more controls cannot issue overlapping requests.
- Thumbnails declare 480×288 intrinsic dimensions and use lazy loading to prevent layout shift and avoid loading off-screen originals.
- Filter, Sticker, modal, share, and close controls are at least 44px on touch layouts.
- Visible/Hidden uses a labelled daisyUI tablist; selected state is conveyed by `aria-selected` and text/count, not colour alone. Each export checkbox has a result-specific accessible name, and the bulk toolbar announces its selected count.
- At 560px and below the visibility tabs remain horizontally contained, the bulk toolbar stacks, card selection/actions stay at least 44px, and export progress/error text does not create page-level horizontal overflow.
- At 560px and below, pagination stacks vertically and the Load more button occupies the available row width without causing horizontal overflow.
- Cards provide drawing alt text and score/country button names. Notices use polite live regions.

## Deferred work
- Thumbnails are currently generated on demand and are never written to public storage. A future private object-storage/background pipeline may cache derivatives after retention, deletion, authorization, and failure-recovery rules are specified.
- Streaming exports larger than the bounded 24-item/48 MiB Gallery archive remain deferred. Full account JSON export keeps its existing separate lifecycle.
- Public Gallery/Profile URLs, bulk sharing, bulk hide/delete, background ZIP persistence, public thumbnails, and share-to-unlock remain out of scope.

## Account lifecycle and release gates
- Recovery merge moves the result row and its `gallery_hidden_at` value with the existing canonical result rules. A conflicting Daily/Archive source row is deleted exactly as before, so the destination result and its visibility win. Practice/Pack latest selection is recomputed from the merged canonical timeline.
- Account export retains the result visibility timestamp with the underlying result. Anonymous deletion and full profile deletion remove the result, visibility, and drawing together. Device revocation does not delete canonical results.
- Memory and Supabase adapters must agree on dedupe-before-visibility, cursor binding, ownership, idempotent mutation, export ordering, no-partial failure, and account merge/export/delete behavior.
- Focused tests cover visibility filtering/counts, older-row non-resurrection, hidden cursor isolation, owner/404 and same-origin mutation boundaries, superseding results, ZIP headers/CRC/manifest/ordering, duplicate/oversized/foreign selections, account merge/export/delete, UI selection, and zero-entitlement side effects.
- Required release evidence remains 1280×720 and 390×844 real-browser states, keyboard/reader flow, no root overflow or console errors, full tests/typecheck/build/diff, homepage SEO/favicon baseline, `/gallery/` `noindex, nofollow` and sitemap exclusion, plus real Supabase migration/RPC/RLS/rollback/concurrency/capacity verification. Local Memory DB evidence is not a production substitute.
