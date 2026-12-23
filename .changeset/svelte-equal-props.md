---
"@ggts-sh/svelte": patch
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
---

Keep a Svelte chart when its parent makes equal props again. Before, a prop such as `y={view.y}` built and drew the chart again each time another part of `view` changed, for example the row under the pointer. This applies to the mapping, the settings of geoms, scales, labels, guides, and themes. Rows still draw each time that `data` changes, also when it is the same array. React already did this, and both packages now use one comparison.

Migration: none — internal performance improvement.
