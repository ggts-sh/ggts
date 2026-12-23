---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Update charts with row keys (`identity` or `key`) faster when the pointer is not on the chart. The index for pointer queries is now built at the first pointer query, not when the keys are read.
