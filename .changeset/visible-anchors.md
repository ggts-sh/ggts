---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

A selection or a legend focus on lines, areas, and bars no longer computes a ring for each mark, because these marks never show one. For 100,000 line points with half of them selected, this step takes 6 ms instead of 26 ms in Node, and 14 ms instead of 62 ms in Bun.
