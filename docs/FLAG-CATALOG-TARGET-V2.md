# Vexle 91-target flag catalog v2

- Status: local development baseline; not a production-deployment claim
- Catalog: `flag-catalog-target-v2`
- Public models: 90 in `flag-model-v4`
- Pending legal target: Mexico (`mx`) remains the 91st target and fail-closed
- Template registry: `flag-template-set-v2` contains 20 definitions
- Frozen gameplay templates: Recall and Build remain on the 19 IDs in `flag-template-set-v1`

## Greece addition

`gr` adds the Hellenic Republic's blue-and-white national flag. The model uses
`canton-stripes-9`: nine equal alternating horizontal bands, a blue square
canton spanning the upper five bands, and a white cross that reaches the four
canton edges. The first-party design source is the [Presidency of the Hellenic
Republic](https://www.presidency.gr/en/presidency/the-flag/).

The shared Draw viewport remains 300×180. In that normalized model each stripe
is 20 pixels high, the canton is 100×100, and both cross arms are 20 pixels
thick. Country learning copy must distinguish this scoring viewport from
official physical proportions.

## Compatibility boundary

- `flag-model-v1` (78), `flag-model-v2` (86), and `flag-model-v3` (89) remain
  immutable literal SHA-256 manifests and resolve with `flag-template-set-v1`.
- `flag-model-v4` is a new 90-entry literal manifest and records
  `flag-template-set-v2` in canonical sources.
- Random Practice and Party World v1 use the frozen 89 codes from the v3
  manifest. Daily, Packs, Bounties, Recall, and Build keep their existing
  explicit v1 pools.
- Greece is available only through an explicit Practice request such as
  `GET /api/v1/puzzles/practice?code=gr` until a future pool version is
  intentionally published.

## Mexico authorization gate

`mx` must not enter the public catalog, model manifest, sitemap, country guide,
Pack, random Practice, Daily, Party, Bounty, Recall, Build, Replay fallback, or
share surface until the documented SEGOB authorization and asset-review gates
are satisfied. No part of this increment changes that requirement.
