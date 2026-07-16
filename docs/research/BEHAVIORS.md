# Vexle Behaviors

## Global scrolling
- Native browser scrolling; no Lenis, Locomotive Scroll, scroll-snap, parallax, or scroll-driven animation detected.
- Header is `position: sticky; top: 0; z-index: 30` from scrollY 0 onward.
- Header appearance does not change between scrollY 0 and scrollY 720: rgba(17,19,24,.94), blur(10px), no shadow.

## Navigation
- Brand and Play link route to `/`; About Us, Privacy, and Terms route to their local pages.
- Hover/focus makes text `#f4f6f8`. Play uses white background and `#171b22` text.
- At <=900px nav links remain in one horizontally scrollable row with hidden scrollbar.

## Drawing canvas
- Pointer-driven: pointerdown stores a history snapshot; pointermove draws or previews a shape; pointerup ends drawing.
- Brush and eraser draw rounded strokes. Eraser draws white.
- Rect and circle are filled shapes; line is stroked. Fill uses a flood-fill tolerance.
- Canvas is 900x540 logical pixels, responsive width, 5:3 aspect ratio (4:3 at <=380px), and `touch-action: none`.
- Undo restores the most recent of up to 25 snapshots. Clear fills white and records history.

## Tools
- Swatch click changes the active color; active swatch gets a white border and 3px green glow.
- Custom color input changes the active color.
- Brush/Fill/Eraser/Rect/Circle/Line are mutually exclusive click states. Active tool becomes `#d8dde5` with dark text.
- Range input changes brush size from 2 to 60 and updates the numeric label.
- Keyboard shortcuts: B brush, F fill, E eraser, R rectangle, C circle, L line, Ctrl/Cmd+Z undo.

## Daily and practice flows
- Daily country is deterministic by local date starting 2026-01-01; reference date yielded Ireland.
- `Reveal & compare` samples both canvases every 12 pixels and converts RGB distance to an integer score 0–100.
- Result copy: >=90 excellent; >=70 close; >=40 recognizable; otherwise “Bold. Wrong, but bold.”
- Daily reveal saves score, country, image, best, and streak to localStorage key `vexle_daily_draw`, then disables daily reveal.
- Practice another chooses a random different flag, clears result/canvas, and allows unlimited reveals.
- Result comparison contains user's image, official flag, score, message, today/best/streak.

## FAQ
- Six native `<details>` disclosures; click-driven and independently openable.
- Closed row is 54px on mobile. Open state rotates the CSS triangle 90deg in 180ms.
- Hover changes border to rgba(88,217,143,.42) and background to rgba(34,40,53,.96), 180ms transition.

## Responsive interaction
- Desktop, tablet, and mobile retain all drawing controls.
- <=900px nav scrolls horizontally.
- <=540px tools become grid-based and actions/results stack.
- Touch input is supported directly on canvas; no hover-only required behavior.
