# Flag Catalog Target V3

**Status:** Historical 100-entry production milestone, live-verified on 2026-07-22 at commit `8302d4f`; superseded by Target V5
**Catalog:** `flag-catalog-target-v3`
**Current model:** 100 entries in `flag-model-v5`
**Reviewed:** 2026-07-22

V3 preserves the immutable 90-entry `flag-model-v4` manifest and adds ten
complete, directly playable country models:

- Vietnam (`vn`)
- Somalia (`so`)
- Cuba (`cu`)
- Togo (`tg`)
- Maldives (`mv`)
- Honduras (`hn`)
- Suriname (`sr`)
- Democratic Republic of the Congo (`cd`)
- Timor-Leste (`tl`)
- Seychelles (`sc`)

Every entry has a matching published country-guide module, a direct
`/flags/{country-slug}` canonical, sitemap eligibility, a complete fixed-scene
or template model, and a literal SHA-256 pair in `FLAG_MODEL_V5_MANIFEST`.
The content release is locked by `content-release-2026-07-22-01`.

The original 16-country Daily rotation and frozen Practice and Pack pools are
unchanged. Existing v1-v4 result provenance remains resolvable and is never
rewritten as v5. Mexico remains excluded from the catalog, country-guide
registry, sitemap, Daily surfaces, and public gameplay until the documented
SEGOB authorization gate is satisfied.

Production commit `2e3c333` remains the separately verified 90-guide historical
baseline. Target V3 itself was deployed at `8302d4f`; the current production
catalogue and live evidence are recorded by Target V5 and
`docs/IMPLEMENTATION-ROADMAP.md`.
