---
"@ggts-sh/core": patch
"@ggts-sh/compose": patch
"@ggts-sh/svelte": patch
---

The Svelte chart draws its axes, grid, strips, and legends with the SVG text renderer of `@ggts-sh/core`, and shares the interaction configuration and the diagnostics with the other packages. A Svelte chart is about 6 KB smaller after gzip, and an update of its data is about 5% faster. `@ggts-sh/core/svg-live` has a new function, `updateMarkup()`, that changes the elements of an SVG text in place. Positions of this chart furniture now have two decimals, as in `renderToSVGString()`. Each part of the furniture is in a `<g>` element without attributes, and in a circle legend key, the class `gg-legend-key` is now on the group around the circle. Migration: only for CSS or tests that select `circle.gg-legend-key` or that select the furniture as a direct child of the SVG; use `.gg-legend-key circle` and a descendant selector.
