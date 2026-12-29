---
"@ggts-sh/core": minor
"@ggts-sh/svelte": minor
"@ggts-sh/react": minor
---

Load canvas mark drawers (and `CanvasA11y` in Svelte) on demand when a canvas stratum mounts, keeping them out of SVG-only initial bundles. Add the `@ggts-sh/core/canvas` subpath, the `registerCanvasPainter` / `getCanvasPainter` registry on `@ggts-sh/core/dom`, and the synchronous `registerCanvas()` helper on `@ggts-sh/core/canvas`, `@ggts-sh/svelte/lean`, `@ggts-sh/svelte`, `@ggts-sh/react/lean`, and `@ggts-sh/react`.

Migration: none — additive.
