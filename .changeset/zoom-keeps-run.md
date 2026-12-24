---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

The first zoom step takes about half the time, and a zoom reset shows the chart without a new run. Before, the first step computed the statistics and scales of the unzoomed chart again, and the reset did the same. In `svelte`, a chart with an active legend filter repeated this work for each zoom step.

`prepareZoomPipeline(spec, options)` in `@ggts-sh/core` prepares an unzoomed plot and all zooms into it.
