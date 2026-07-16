# Vexle Site Structure

```text
/
├── about/
├── privacy/
├── terms/
├── how-to-play/
│   ├── drawing-tools/
│   └── scoring/
├── flags/
│   ├── [country]/
│   └── patterns/
│       ├── tricolors/
│       ├── nordic-crosses/
│       └── circles-and-discs/
├── build/
├── packs/
│   └── [pack-slug]/
├── events/
│   └── [event-slug]/
├── map/
├── gallery/
├── leaderboard/
├── party/
├── faq/
├── changelog/
└── contact/
```

## Indexing policy

- Index: home, trust pages, useful how-to pages, reviewed flag pages, active/archived packs with unique content.
- Conditional: gallery/share pages only with owner opt-in and sufficient unique context.
- Noindex: account, OAuth callbacks, lobby states, admin, API, search/filter combinations, error and empty result pages.
- Sitemap contains only canonical 200-status indexable pages.

## Internal linking

- Home → How to Play, featured pack/event, About, Privacy, Terms.
- Flag page → playable practice, same pattern family, same region, scoring guide.
- Pattern hub → all reviewed member flags and Build templates.
- Pack/event → included flag pages and game progress.
- Every content page → primary Play CTA within one click.
