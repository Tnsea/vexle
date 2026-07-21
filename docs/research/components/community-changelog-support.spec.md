# Increment 54 — Community, Changelog, and Support

## 1. Executive Summary

Vexle needs a trustworthy, public place where players can understand product changes and find the correct support path. Increment 54 adds an indexable Changelog, a Contact page, a dismissible homepage update notice, and centrally configured community links. The feature remains zero-commercialization: reading updates, opening support, copying a reference, or following a verified community link never counts as play and never changes Growth, unlock probability, pity progress, Archive Keys, Pack access, Stickers, Trophies, rankings, or any other entitlement.

Official social URLs and the support email are operational configuration, not content guessed by the client. An unconfigured or invalid destination fails closed and is not rendered as a clickable link. No outbound action appends the current URL, drawing, result, account identifier, challenge token, or private state.

## 2. Goals

- Publish a canonical, indexable `/changelog/` that records dated features, rule changes, and fixes from a versioned local manifest.
- Publish a canonical, indexable `/contact/` that routes account/data, Growth correction, bug, flag correction, and feature feedback without collecting private data on Vexle servers.
- Show the latest update once on the homepage and remember dismissal by public release version in local browser storage.
- Expose Changelog and Contact from the global footer without adding pressure to the already dense primary navigation.
- Render only syntactically valid, explicitly configured HTTPS community links and a valid configured support email.
- Preserve the current homepage title, description, canonical, robots, H1, favicon, and structured-data ownership.

## 3. Personas and User Stories

- As a returning player, I want a concise notice for a new public release so I can decide whether to read its details.
- As a player affected by a scoring or Growth rule, I want a dated explanation so the game feels predictable and fair.
- As a player with an account, data, or reward correction issue, I want a clear support checklist and a reference I can include in my message.
- As a flag enthusiast, I want a dedicated correction path that asks for a reliable source and avoids silently changing historical results.
- As a community member, I want to know that every social link is officially configured so I do not follow an impersonator.
- As a privacy-conscious guest, I want support and external links to avoid automatically disclosing my drawing, account state, or private capability URLs.

## 4. Functional Requirements

1. A typed Changelog manifest must have one unique, stable release version per entry; a valid ISO date; bounded title and summary; at least one categorized change; and newest-first ordering. Categories are `feature`, `rule`, and `fix`.
2. `/changelog/` must render one H1, human-readable dates, category labels, anchored release headings, and the impact of rule changes. It must have unique metadata, canonical `/changelog/`, index/follow behavior, breadcrumb structured data, and sitemap inclusion.
3. The homepage update notice must derive from the latest manifest entry. Before client storage is checked it must not claim a personalized read state. If `localStorage["vexle:last-read-changelog"]` equals the current release version, the notice stays hidden. Dismissal writes only that public version string; storage failure leaves the game usable. The read link goes to the exact release anchor.
4. The notice must be keyboard accessible, have a visible close label, expose no modal trap, and use a responsive vertical-to-horizontal layout. It must not obscure or delay Daily play.
5. `/contact/` must explain five routes: account/data, Growth or entitlement correction, bug report, flag correction, and feature feedback. It must tell users what evidence is useful and what secrets or private links not to send.
6. A client-generated support reference may use cryptographic randomness when available and a bounded fallback. It is ephemeral, stored nowhere by Vexle, contains no session or account identifier, and can be copied only after explicit user action.
7. The support email comes only from `VEXLE_SUPPORT_EMAIL` and is rendered only after strict address validation. If absent or invalid, the page shows a neutral “channel being verified” state and never invents an address.
8. Discord, YouTube, TikTok, Instagram, and X destinations come only from their dedicated `VEXLE_COMMUNITY_*_URL` variables. Only valid HTTPS URLs are rendered. External links use `target="_blank"` and `rel="noopener noreferrer"`, with no query parameter or referrer payload added by Vexle.
9. The footer must expose Changelog and Contact on every standard page. Private capability routes inherit the same safe internal links without exposing their bearer path to an external destination.
10. Changelog, Contact, notice dismissal, reference creation/copy, mail client opening, and community navigation are read-only product actions. They must never call result, Growth, reward, access, collection, ranking, profile, analytics-business-event, or account mutation services.
11. Desktop and 390px layouts must have no root horizontal overflow. All interactive controls must be at least 44px on the narrow viewport, focus-visible, and usable with keyboard and touch. Reduced-motion users must not receive decorative entrance motion.
12. Automated checks must cover manifest validation, newest-first selection, invalid configuration fail-closed behavior, privacy-safe link construction, homepage storage contract, footer discovery, metadata/canonical/sitemap inclusion, one-H1 ownership, zero-entitlement coupling, type checking, full tests, production build, and diff cleanliness.

## 5. Non-Goals

- Creating, claiming, or verifying social-media accounts or a mailbox.
- A server-side ticketing system, inbox, file upload, CAPTCHA, CRM, moderation console, or service-level agreement.
- Automatically attaching drawings, diagnostics, account data, browser fingerprints, current URLs, private invite tokens, or Replay files.
- Marketing attribution, referral codes, newsletter signup, push notifications, community feeds, Discord login, or commercial offers.
- CMS editing of Changelog entries; this increment uses a reviewed, versioned repository manifest.
- Changing scoring, Grade thresholds, Growth rules, entitlement balances, Daily content, favicon assets, homepage SEO copy, or indexed private pages.
