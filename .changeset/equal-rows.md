---
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Keep the chart when its parent passes equal rows again. In React, `data={rows.filter(…)}` makes a new array with equal rows on each render of the parent. In Svelte, `data={view.rows}` signals again each time another part of `view` changes. Both built and drew the chart again: 32,000 points with a tooltip took 34 to 39 ms, and now take 3 to 4 ms. A row that the parent changed in place still draws in both packages, as before. `onrender` no longer runs for equal rows, because nothing is drawn. An equal `layers` prop of a Svelte chart also keeps the chart.

A Svelte server render copies the rows once instead of 6 or 7 times: 32,000 rows took 52 to 84 ms, and now take 29 to 35 ms.

Migration: none — internal performance improvement.
