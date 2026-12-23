---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

An interactive chart that gets a new width or height is faster. While the chart shows the same rows, their keys stay as they are, and the chart does not call the key function again. In Svelte, a chart without interaction reads no row keys. In React, a box plot of 100,000 rows with a tooltip takes about 1 ms for each new width instead of 64 ms.

A chart reports equal or changed keys one time, not again for each size. In React, this is now true for all reports to `ondiagnostic`. A Svelte chart without interaction does not report them, as in React.

`@ggts-sh/core/interaction` has a new function, `sameSourceRows`. It tells whether two sizes of one chart show the same rows.

Migration: none — internal performance improvement.
