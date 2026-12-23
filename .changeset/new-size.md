---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A chart that gets a new width or height is faster. The chart keeps its data, statistics, and scales, and repeats only the layout and the marks. In React, a histogram of 100,000 rows takes about 2 ms for each new width instead of 15 ms.

`preparePipeline(spec, options)` in `@ggts-sh/core` does the work that does not depend on the size. It returns a function that builds the chart at one size, as `runPipeline` does. `trainZoomBaseline` no longer takes a width and a height.

A chart that has too many colors now keeps the `palette-exhausted` warning in `model.warnings` after a new size.

Migration: none — internal performance improvement.
