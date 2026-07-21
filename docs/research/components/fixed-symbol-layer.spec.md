# Fixed Symbol Layer Specification

## Scope

- Source of truth: `src/lib/flag-symbols.ts`, `src/lib/flag-catalog.ts`, the reviewed `src/lib/flag-assets/` manifest pipeline, and the versioned Portugal/Croatia/Nepal scenes.
- Consumers: canonical Canvas answers and thumbnails, Draw scoring, Recall targets/results, Build work/result previews, Practice Hint and tests.
- Coordinate space: every primitive is authored in a 300×180 virtual flag and scaled by each renderer.

## Product contract

- A fixed symbol is part of the supplied flag construction, not an editable Build region. The player paints only numbered structural regions.
- `role=emblem` may set the position-free Practice Hint `hasEmblem=true`; `role=geometry` never describes itself as an emblem.
- Every compiled primitive has a `scoringGroup` and one scoring role. `structural` participates in the 20% semantic structure component, `key-emblem` in the capped 11% emblem component, and `decorative` is excluded from both the core denominator and semantic score under `spatial-colour-v4`.
- A literal colour or `colorRef=region-N` resolves at compile time. Editable Build colours therefore flow through Canvas, SVG, hit testing and scoring without maintaining a second approximate colour.
- Build supplies the fixed layer before submission but withholds target-only band weights, mirror direction and correct template until feedback may reveal them. This prevents the helper layer from becoming an answer leak.
- Recall never receives hidden country data during its recovery paint stage. The server-provided flag code is used only for the visible flash target and post-submit comparison.
- SVG layers use `pointer-events:none`, are excluded from editable-region counts, and include an accessible description. Build also renders a visible `Fixed symbol` Badge and instruction.

## Supported primitives and geometry

- Primitives: star, ellipse, rectangle, polygon, polyline and structured path. Path commands are normalized absolute `M/L/H/V/C/Q/A/Z`; raw SVG path strings are not accepted.
- Scene nodes: nested `group` and bounded `repeat`; node and primitive transforms support translation, rotation, scale and explicit origins.
- Path paint supports `nonzero | evenodd`, fill or stroke-only output, stroke width, line cap and line join. Scene nodes can carry compiled `clip | mask | valid-mask` stencils; Canvas, SVG, hit testing, bounds and canonical hashing share the same geometry.
- The strict `flag-scene-v2` compiler rejects invalid colour references, non-invertible or non-finite transforms, excessive depth/repeats, semantic ID abuse and scene cycles. Its measured publication limits are 512 expanded symbols, 8,192 aggregate path points and 2,048 segments in one compound path. Shared Canvas, SVG, hit testing, bounds and hashing consume the compiled affine scene.
- Pattern modifiers support horizontal and vertical region weights plus horizontal mirroring of editable base geometry.
- Current fixed-layer models include the original United Kingdom/Kuwait/Chile/Papua New Guinea/Panama/Brazil set; the Canada, India, Argentina, Spain, Ghana, Senegal, Cameroon, Israel, Singapore, Philippines and Dominican Republic models from `World Symbols`; the Burkina Faso, Jordan, Niger, Laos and Myanmar models from `Bands & Stars`; China, United States, Türkiye, Pakistan, Morocco, Algeria, South Africa and South Korea from `Curves & Constellations`; and Portugal, Croatia and Nepal from `Heraldry & Shapes`.
- Portugal uses the Portuguese Presidency SVG only as an import source: normalized structured paths, source/content SHA-256, source URL, licence note and review date are frozen in the local manifest, while runtime remote/raw SVG is forbidden. Croatia's main shield and five crown shields are an official-law-derived scene. Mexico remains excluded because the `SEGOB-2019-069-037-A` authorization gate is unsatisfied.
- Nepal's Schedule 1 construction and versioned `validMask` are part of the canonical model. The same mask now constrains visible SVG/Canvas output, drawing hit tests, Fill/shapes, the service-side core denominator, Replay, PNG/video and public sharing; pixels outside it stay transparent, non-interactive and unscored.

## Version and compatibility

- The scoring change is isolated as `spatial-colour-v4` / `score-breakdown-v3`; saved older rows keep their score and breakdown and are excluded from current-algorithm comparisons.
- Current published models use `flag-model-v3`, `flag-scene-v2` and a literal 89-entry SHA-256 manifest over the normalized 300×180 base, optional `validMask`, template identity, editable colours/weights/mirror state and compiled scene layers. The 86-entry `flag-model-v2` and 78-entry `flag-model-v1` manifests remain frozen and available for exact historical resolution.
- Draw results, Recall rounds, Classic Build runs, Archive unlocks and Pack score writes preserve the model pair; Pack sessions also preserve their independent content version. Active null, partial or unknown provenance returns a stable 409 instead of silently substituting the current model. Completed legacy records remain readable but label the rendered answer `Current reference · original revision unavailable`.
- Existing `pack-content-v2` Packs, Sticker/Trophy records and the versioned 16-flag Daily rotation remain unchanged. `World Symbols`, `Bands & Stars`, `Curves & Constellations` and `Heraldry & Shapes` each start independently at `pack-content-v1`, bringing the current Open Pack count to five; `open-heraldry-and-shapes` freezes `pt, hr, np` in that order. Recall and Build continue to consume the immutable 19-ID `flag-template-set-v1`; same-colour and repeated editable regions use a temporary compatibility mapping rather than redefining published template semantics.
- `modelDetail=complete` means the current gameplay model contains the material construction needed by the product. It does not claim heraldic, manufacturing or official artwork pixel equivalence.

## Verification

- Every one of the 89 current canonical models must score 100 under the current algorithm and match its published `flag-model-v3` SHA-256 source; historical v2 and v1 provenance must continue to resolve against their frozen 86-entry and 78-entry manifests.
- Tests cover all four weight plans, structural/key/decorative omission, same-colour flooding, monotonic displacement, tiny-symbol adaptive coverage, deterministic one-to-one matching, region colour references, nested transforms/repeats, structured curves/arcs, even-odd holes, strokes, stencils, `validMask`, strict scene validation, non-editable SVG symbols and the visible Build helper.
- Desktop and 390px browser acceptance must confirm symbol rendering, no root overflow, readable helper text and no console errors.
