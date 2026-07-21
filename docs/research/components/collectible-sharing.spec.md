# Increment 49 — Sticker / Trophy Independent Share Assets

- Status: implementation contract
- Rules version: `collectible-share-v1`
- Product surface: private Gallery collection shelf
- Date: 2026-07-19

## 1. Executive summary

Vexle already awards server-verified Pack Stickers and Trophies, but those collectibles cannot be shared as independent assets. Increment 49 adds an explicit Share action for every earned current-version Sticker and Trophy. The browser creates a privacy-safe text summary and a 1080 × 1350 PNG without publishing a profile, uploading the image, or creating a public capability URL.

## 2. Problem statement

The current collection shelf lets a player search, sort, and equip Stickers and see earned Trophies. Sharing is limited to Draw results, Pack pages, Stats, Map, Recall, Replay, Challenge, and Party Recap. A player therefore cannot celebrate the collectible itself without disclosing a result or using an unrelated share surface.

## 3. Goals and success criteria

1. Every server-returned earned Sticker can open its own Share Center.
2. Every server-returned current-version Trophy can open its own Share Center.
3. Each Share Center supports system share when available, text copy with manual fallback, local PNG download, and local preview.
4. Generated PNG files are exactly 1080 × 1350 pixels and use stable, non-secret filenames.
5. Share text and images contain only public Pack/catalog facts and the earned collectible state.
6. The private Gallery, account identity, drawings, scores, timestamps, internal identifiers, reward state, and unlock state are never included.
7. Desktop and 390 × 844 mobile layouts have no document overflow, dialogs stay within the viewport, and interactive targets are at least 44 CSS pixels.

## 4. Non-goals

- No public Profile or public Gallery.
- No persistent collectible share record, signed bearer URL, public share page, view counter, referral, attribution, or analytics payload.
- No OAuth, notification, feed, social graph, commerce, ads, subscription, purchase, premium tier, invite reward, or share reward.
- No legacy Trophy asset when the current Pack content version is incomplete.
- No change to collection award thresholds, Pack access, Growth decisions, Archive Keys, probability, or the 12-step guarantee.

## 5. User stories and acceptance criteria

### 5.1 Share an earned Sticker

As a collector, I can search or sort my Sticker collection, choose any Sticker, and open `Share Sticker`.

Acceptance criteria:

- The trigger exists only for a Sticker returned by `GET /api/v1/collectibles` for the canonical owner.
- The Share Center shows the country, Pack title, flag visual, and whether the Sticker is currently equipped.
- Text format is `I earned the {country} Sticker in {pack} on Vexle.` followed by `Earned through valid Pack play.` and the canonical Pack URL.
- The card contains `Sticker earned`, country, Pack title, the flag, and the valid-play statement.
- It does not contain score, Grade, drawing, award time, Sticker ID, session/account ID, recovery data, or entitlement state.

### 5.2 Share an earned Trophy

As a collector, I can choose any current Trophy and open `Share Trophy`.

Acceptance criteria:

- The trigger exists only for a current-version Trophy returned by `GET /api/v1/collectibles`.
- The server projection includes the public Pack slug and current flag count; the client does not infer ownership from UI state.
- Text format is `I completed the {pack} Trophy on Vexle.` followed by `Earned through valid Pack play.` and the canonical Pack URL.
- The card contains `Pack Trophy complete`, Pack title, current flag count, a bounded catalog flag mosaic, and the valid-play statement.
- It does not contain per-flag scores, progress rows, completion time, Trophy/internal ID, session/account ID, or entitlement state.

### 5.3 Share and fallback actions

- `System share` is rendered only when `navigator.share` exists.
- The client creates a PNG `File` and attaches it only when `navigator.canShare({ files })` accepts it; otherwise it shares the text.
- Cancellation is silent. Any other system-share failure reveals the full safe text in a focused, selected, read-only Textarea.
- `Copy summary` uses the Clipboard API; unavailable or rejected Clipboard access reveals the same manual-copy Textarea.
- `Download 1080 × 1350 PNG` renders locally, downloads through a temporary object URL, and revokes the URL.
- Replacing or unmounting a preview revokes its object URL.

### 5.4 Dialog behavior

- Use a native `<dialog>` with daisyUI Modal, Card, Button, and Textarea primitives.
- Opening resets prior status/manual copy and scrolls the modal box to the top.
- Escape, explicit Close, and backdrop activation close the dialog.
- Native dialog close restores focus to the invoking Share button.
- Multiple Trophy dialogs use unique accessible title and description IDs.

## 6. Authoritative data flow

```mermaid
flowchart LR
  DB["Canonical Pack progress and Trophy state"] --> SERVICE["getCollectibles"]
  SERVICE --> API["Private no-store collectible projection"]
  API --> SHELF["Private Gallery collection shelf"]
  SHELF --> SAFE["Privacy-safe collectible share item"]
  SAFE --> TEXT["Local text / Clipboard / system share"]
  SAFE --> PNG["Local 1080 × 1350 canvas PNG"]
```

`getCollectibles` remains the ownership authority. A Sticker is projected only when a canonical Pack progress row has `sticker_earned_at`. A Trophy is projected only when `hasPackTrophy(owner, pack, currentContentVersion)` is true. Client rendering cannot create either projection.

## 7. API and privacy contract

`GET /api/v1/collectibles` and the equip response use `Cache-Control: private, no-store`, `Vary: Cookie`, and `Referrer-Policy: no-referrer`.

The Trophy projection is:

```ts
interface TrophyCollectible {
  packKey: string;
  packSlug: string;
  packTitle: string;
  flagCount: number;
}
```

All four fields are public catalog facts; their presence in this private response means only that the canonical owner earned the current-version Trophy. No new endpoint, cookie, database table, RPC, migration, token, or storage object is introduced.

## 8. Account lifecycle and zero-entitlement boundary

Collection ownership continues to follow the existing canonical recovery-profile merge, export, and delete paths. Independent sharing is a read-only client action and adds no account data. Opening, closing, copying, sharing, previewing, downloading, cancelling, or failing an action performs no entitlement mutation and cannot grant Growth steps, alter probability or guarantee counters, create Archive Keys, unlock Packs, or award/equip Stickers or Trophies.

## 9. Failure and edge cases

- Empty collection: no share triggers; existing earn-first guidance remains.
- Search with no match: show a collection-specific empty result without hiding the equipped control.
- Unsupported flag catalog entry: card rendering fails with a visible error and no partial download.
- Unsupported canvas or PNG encoding: visible error; safe text copy remains available.
- System share cancellation: no success/error announcement and no manual fallback.
- System share rejection: show manual fallback; never retry automatically.
- Changed current Pack version: a legacy Trophy is not returned and therefore cannot be shared as current.
- Account merge/delete between page load and action: no server write occurs; refresh is the ownership revalidation boundary, consistent with other local aggregate shares.

## 10. Verification gates

1. Pure tests: rules version, dimensions, filenames, text, canonical URLs, privacy token exclusions, safe projections.
2. Service/API tests: canonical owner isolation, current-version Trophy projection, public catalog fields, private headers, and no entitlement writes.
3. Component tests: all-Sticker and all-Trophy triggers, unique dialog labelling, system/copy/download/manual fallback, object URL cleanup, modal reset, no commercial terms.
4. Full automated test suite, TypeScript, production build, and `git diff --check`.
5. Real browser at 1280 × 900 and 390 × 844: open Sticker and Trophy Share Centers, copy, PNG preview/download, Escape/backdrop/Close/focus return, ≥44px controls, zero document/modal overflow, zero console warning/error.
6. SEO regression: homepage title, description, robots, canonical, Open Graph, structured data, H1 count, and visible content layout remain unchanged.

## 11. Open questions

None for Increment 49. A future public Profile or collectible feed requires a separate privacy, revocation, moderation, indexing, and abuse contract.
