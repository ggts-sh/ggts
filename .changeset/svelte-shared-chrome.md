---
"@ggts-sh/core": minor
"@ggts-sh/compose": minor
"@ggts-sh/svelte": minor
---

The Svelte chart draws its axes, grid, strips, and legends with the SVG text renderer of `@ggts-sh/core`, and shares the interaction configuration and the diagnostics with the other packages. A Svelte chart is about 6 KB smaller after gzip, and an update of its data is about 5% faster. `@ggts-sh/core/svg-live` has a new function, `updateMarkup()`, that changes the elements of an SVG text in place. Positions of this chart furniture now have two decimals, as in `renderToSVGString()`. Each part of the furniture is in a `<g>` element without attributes, and in a circle legend key, the class `gg-legend-key` is now on the group around the circle.

New exports: `sceneChromeSVG()` from `@ggts-sh/core` and `COMPOSITION_DIAGNOSTIC_CATALOG` from `@ggts-sh/compose`.

Migration: <https://ggts.sh/guide/upgrading#selectors-for-axes-and-legends-in-svelte>
