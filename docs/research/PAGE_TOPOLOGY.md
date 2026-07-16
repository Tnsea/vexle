# Vexle Page Topology

## Target
- URL: `https://www.vexle.pro/`
- Desktop reference: `docs/design-references/vexle.pro/home-desktop-1440.png`
- Tablet reference: `docs/design-references/vexle.pro/home-tablet-768.png`
- Mobile reference: `docs/design-references/vexle.pro/home-mobile-390.png`
- Overall interaction model: sticky navigation + pointer-driven canvas + click-driven tools/results/FAQ.

## Visual order and layers
1. `SiteHeader`: sticky at viewport top, z-index 30, translucent dark surface with 10px backdrop blur.
2. `main.app-shell`: centered max-width 1320px with hidden keyword H1, centered one-line intro, game board, then FAQ.
3. `FlagGame`: centered panel. At >=1100px it becomes a two-column layout (canvas left, tools/actions right); below 1100px it is one column.
4. `FaqSection`: six native disclosure rows below the game, max-width 1080px.
5. `SiteFooter`: flex-wrapped directory badges centered below the main content.

## Component dependency tree
```text
HomePage
├── SiteHeader
├── main.app-shell
│   ├── SEO H1 (visually hidden)
│   ├── IntroHeader
│   ├── FlagGame
│   │   ├── PromptCard
│   │   ├── DrawingCanvas
│   │   ├── DrawingTools
│   │   ├── ActionRow
│   │   └── ResultPanel
│   └── FaqSection
└── SiteFooter
```

## Responsive topology
- Desktop 1440: main 1320px; game 1220px; game grid is flexible canvas + 330px tools; results are comparison area + 300px score.
- Tablet 768: main 736px; game is one column; result canvases remain two columns.
- Mobile 390: main 372px; game has 12px padding; 346px content; palette/tools are four columns; actions stack; result canvases stack.
- Extra-small <=380: canvas changes from 5:3 to 4:3; tool buttons become two columns; custom color and size controls become one column.

## Out-of-page items
- Browser-extension overlays visible in the captured Chrome screenshots (`导出外链`, editor widgets) are not part of the target website and must not be cloned.
- Third-party analytics and advertising scripts are excluded from the local clone.
