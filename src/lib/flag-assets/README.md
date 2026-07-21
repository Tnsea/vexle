# Local structured flag assets

This directory is the only intended runtime entry point for complex local emblem
artwork. It never fetches source URLs and never accepts SVG markup or raw `d`
strings. Source intake, geometry review, repository registration, release review,
runtime adoption, and publication are separate gates.

## Registration flow

1. Upload the authoritative PNG or restricted static SVG through the private content
   intake workbench, record its byte-level SHA-256 and licence evidence, then obtain
   independent visual/licence approval.
2. Normalize the approved source offline into one strict
   `flag-path-asset-geometry-v1` JSON candidate. Geometry uses a fixed 300×180
   coordinate space and absolute structured `M/L/H/V/C/Q/A/Z` segments only.
3. Split artwork into ordered layers with explicit fill/stroke, fill rule, transform,
   role, scoring role, and semantic `scoringGroup`. Visual micro-layers must share a
   meaningful group instead of each receiving equal scoring weight.
4. In `/ops/content/manage/`, select the exact approved intake revision and prepare
   the candidate. A different reviewer compares the source and structured previews
   and explicitly checks geometry and licence before approval.
5. Download the approved `content-asset-registration-bundle-v1`. The bundle contains
   a complete `flag-path-asset-v1`, an independently matching manifest row, exact
   source identity, and a canonical artifact digest.
6. In a trusted repository checkout, validate without writes:

   ```sh
   npm run content:asset:apply -- --bundle <file>
   ```

   After code review, repeat with `--apply`. Browser routes never write Git.
7. Run `npm run content:validate`, the test suite, and `npm run content:draft`.
   Only a real reviewed-assets snapshot change can create a Content Release Draft.
   Registration approval does not update the Published lock or deploy anything.
8. Adopt the asset explicitly through `registeredFlagPathAssetScene`; registration
   does not change `flagCatalog` and does not bypass publication gates. Mexico remains
   excluded until its separate authorization requirement is satisfied.

## Repository registry

- `manifest-data.json` is the independent literal evidence manifest.
- `asset-modules.json` maps each asset ID to one deterministic local module/export.
- `reviewed-assets.ts` is the generated static import registry used by the runtime.
- `registered/` contains modules produced by the trusted apply command.
- Existing hand-authored reviewed modules remain valid entries in the same registry.

The loader rejects duplicate asset IDs, duplicate `(flagCode, revision)` pairs,
missing modules, manifest/asset identity drift, source/licence drift, digest drift,
or invalid compiler geometry. A newer revision for the same flag is appended only
when its revision is greater than every existing revision; historical modules and
manifest evidence are retained. Runtime adoption of the newer revision remains an
explicit reviewed code change.

The asset schema accepts up to 512 authored paths so an official source can be
represented without silently dropping layers. Activation is still accepted only when
`validateFixedSymbols` accepts the complete expanded scene. `flag-scene-v2` uses the
measured reviewed limits of 512 expanded symbols, 8,192 aggregate path points, and
2,048 segments in one compound path. Separate-colour fill/stroke layers each consume
an expanded symbol and repeat their path segments. Stress tests pin all three limits;
the 166-layer official Portugal emblem remains below them. A future source above a
limit must publish another compiler/model version rather than bypass validation or
replace official geometry with an unreviewed approximation. Historical flag-model-v1
and flag-model-v2 hashes continue to identify `flag-scene-v1`.

The manifest contains only assets whose official source, exact source digest, license
evidence, normalized content digest, and local geometry review are all literal. Do not
add placeholder coats of arms.
