---
"@ggts-sh/core": minor
"@ggts-sh/cli": minor
---

Add `--id-prefix PREFIX` to `ggts render` (and `ggts check`) so rendered SVGs namespace their clip-path, gradient, filter, and strip-clip ids instead of colliding when multiple charts share one HTML document.

The flag forwards `{ idPrefix }` to `sceneToSVGString`, matching `renderToSVGString(..., { idPrefix })`. Omitted or empty, ids stay `gg-*` and output stays byte-identical.

Migration: none — additive
