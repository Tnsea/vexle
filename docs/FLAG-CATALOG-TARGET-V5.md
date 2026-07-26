# Flag Catalog Target V5

**Status:** Production registry; deployed and live-verified on 2026-07-26 in application release `5723c3d` (PR #20)
**Reviewed:** 2026-07-24
**Catalog:** `flag-catalog-target-v5`
**Current model:** 120 entries in `flag-model-v7`
**Content release:** `content-release-2026-07-24-01`

Target V5 adds ten direct, indexable country-guide candidates while preserving
the immutable 110-entry `flag-model-v6` history:

- Bahrain — `/flags/bahrain`
- North Macedonia — `/flags/north-macedonia`
- Rwanda — `/flags/rwanda`
- Namibia — `/flags/namibia`
- Malawi — `/flags/malawi`
- Burundi — `/flags/burundi`
- Djibouti — `/flags/djibouti`
- Guinea-Bissau — `/flags/guinea-bissau`
- Central African Republic — `/flags/central-african-republic`
- São Tomé and Príncipe — `/flags/sao-tome-and-principe`

Each candidate has a complete structured drawing scene, literal SHA-256
`flag-model-v7` provenance, 1,200–1,500 words of reviewed editorial content,
a page-specific `how to draw the {country} flag` intent in the title,
description, H1, one H2, and two to three prose sentences, unique metadata,
visible FAQs, related-guide links, a self-canonical slug, sitemap membership,
and at least one first-party source.

The source set uses Bahrain's Legislation and Legal Opinion Commission, the
President of North Macedonia, the Government of Rwanda, Namibia's Office of
the Attorney-General, the Malawi High Commission, Burundi's Ministry of
Foreign Affairs, the President of Djibouti, the President of Guinea-Bissau,
the Government of the Central African Republic, and the President of São Tomé
and Príncipe. The CIA World Factbook remains a secondary institutional
reference rather than the construction authority.

Mexico remains absent and fail-closed under the existing SEGOB authorization
gate. PR #20 passed the required CI and Vercel Preview gates before application
release `5723c3d` reached Vercel Production. Live smoke then verified all ten
new routes at HTTP 200, the Germany how-to Title/H1/canonical, exactly 120
unique country-guide sitemap URLs, and `/flags/mexico` at HTTP 404.
