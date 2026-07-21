# Vexle Competitor Analysis

- Status: strategic snapshot reconciled with the Increment 66 local baseline
- Last reconciled: 2026-07-20
- Detailed observed flow: `docs/VEXLE-ORG-UX-FLOW.md`
- Local implementation and production deployment are separate states; see `docs/IMPLEMENTATION-ROADMAP.md`.

## Competitive set

| Product | Core loop | Strengths | Gap/opportunity for Vexle |
|---|---|---|---|
| `vexle.org` | Daily flag drawing, Build, Packs, events, Party | Closest functional benchmark; strong collection/account roadmap | Keep MVP simpler; differentiate with transparent scoring, learning content and privacy-first anonymous play |
| Worldle | Guess country silhouette with hints | Strong daily habit, practice/streak modes, broad geography content | Vexle owns active creation rather than guessing; target drawing/memory intent |
| Flag Pixel | Guess flags through pixel comparisons | Distinctive visual feedback, local stats | Vexle can explain its score and show side-by-side drawing feedback |
| Draw the Country | Draw country outlines, daily/practice/pick-a-country | Very close drawing-memory behavior and multiple entry modes | Focus on flag design, color/layout tools, Build and themed packs |
| myGeoChallenge | Timed multi-mode geography and multiplayer | Broad modes, ranking, real-time rooms | Vexle should defer breadth until core daily loop and retention are proven |

## Feature comparison

| Capability | Vexle current local | vexle.org | Worldle | Flag Pixel | Draw the Country |
|---|---:|---:|---:|---:|---:|
| Daily shared puzzle | Yes | Yes | Yes | Yes | Yes |
| Freehand drawing | Yes | Yes | No | No | Yes |
| Standard answer comparison | Yes | Yes | Hints | Pixel compare | Outline overlay |
| Practice | Yes | Yes | Yes | Limited | Yes |
| Build/structured construction | Yes | Yes | No | No | No |
| Packs/collection | Yes | Yes | No | No | No |
| Multiplayer | Private Challenge and Party Draw/Recall/Spy implemented locally; production gates remain | Yes | No | No | Planned |
| Optional recovery / gallery / map | Recovery profile, private Gallery, World Map, rankings and sharing implemented locally; production gates remain | Full account/gallery/map | No account core | Local stats | No account core |

## Strategic conclusion

- Defensible wedge: “draw a flag from memory” with a real creative canvas, fast reveal and explainable comparison.
- Current local advantage: no-login core, deterministic server scoring, active Review/Compare, sharing, Replay, Build/Packs, recovery/export/delete, private Gallery/Map, and explicit zero-commercialization boundaries.
- Current live advantage verified on 2026-07-20: the canonical Daily experience plus `/flags` and `/flag-drawing-website`; broader local features require the release gates before they can be claimed live.
- Next product advantage depends on production-hardening the implemented system, not inventing another parallel feature layer: reconcile Git, prove Supabase/provider/staging/rollback, then expand reviewed country learning pages.
- Avoid cloning competitor wording, artwork, badges or proprietary implementations; use observed features only as product references.
