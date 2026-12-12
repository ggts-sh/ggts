---
"@ggts-sh/core": patch
"@ggts-sh/svelte": patch
---

Fix constant `alpha` on point layers so overlapping points accumulate opacity instead of flattening to one alpha layer (#2072). SVG renderers (static, live-patched, and Svelte `<Batch>`) now apply constant point alpha via inherited `fill-opacity` and `stroke-opacity` on `<g class="gg-batch gg-points">` rather than isolating group `opacity`, and Canvas now fills translucent point marks individually instead of merging them into a single path fill or opaque scratch bitmap.

Migration: none.
