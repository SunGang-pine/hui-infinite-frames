# Hui Infinite Frames

`回` is a small browser-based generative visual instrument for black-and-white nested rectangles. It can run as a static page, adapt to square or rectangular screens, and export stills or short loops.

## Features

- Infinite inward nested-rectangle motion
- Square, screen-fit, wide, and tall aspect modes
- Inward, outward, bidirectional, and static optical motion modes
- High-contrast themes: black/white, inverse, warm paper, red/black, and blue screen
- Presets for dense, deep-well, breathing, scan, and phone viewing styles
- Immersive viewing mode and fullscreen viewing
- Touch gestures on phones:
  - Horizontal swipe adjusts phase
  - Vertical swipe adjusts speed
  - Double tap toggles immersive viewing
- Export current frame as SVG or PNG
- Record a short WebM loop

## Run

Open `index.html` directly, or start a local server:

```bash
python -m http.server 8124 --bind 0.0.0.0
```

Then open:

```text
http://127.0.0.1:8124/
```

For phone testing, open the computer's LAN IP on the same port.

## Test

```bash
npm test
```
