---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

An interactive chart that gets a new width or height is faster. A row keeps its key for all sizes of the chart, so the chart does not call the key function again. In Svelte, a chart without interaction reads no row keys. In React, a box plot of 100,000 rows with a tooltip takes about 1 ms for each new width instead of 64 ms.

A chart reports equal or changed keys one time for its data, not again for each size. In React, this is now true for all reports to `ondiagnostic`. A Svelte chart without interaction does not report them, as in React.

`resolveSemanticKeysForPlot` in `@ggts-sh/core/interaction` has a new option, `keepPriorKeys`, for another size of the same chart.

Migration: none — internal performance improvement.
