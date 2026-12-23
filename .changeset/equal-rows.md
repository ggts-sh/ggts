---
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Keep the chart when its parent passes equal rows again. In React, `data={rows.filter(…)}` makes a new array with equal rows on each render of the parent. In Svelte, `data={view.rows}` signals again each time another part of `view` changes. Both built and drew the chart again: 32,000 points with a tooltip took 34 to 39 ms, and now take 3 to 4 ms. A row that the parent changed in place still draws in both packages, as before. `onrender` no longer runs for equal rows, because nothing is drawn.

Migration: none — internal performance improvement.
