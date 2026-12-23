---
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

An interactive chart that gets a new width or height is faster. The keys of its rows are read again only at their first use, for example at the next hover. In Svelte, a chart without interaction reads no row keys. In React, a box plot of 100,000 rows with a tooltip takes about 1 ms for each new width instead of 64 ms.

A chart reports equal or changed keys one time for its data, not again for each size. In React, this is now true for all reports to `ondiagnostic`. A Svelte chart without interaction does not report them, as in React.

Migration: none — internal performance improvement.
