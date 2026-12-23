---
"@ggts-sh/spec": patch
"@ggts-sh/compose": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

`GGPlot` copies the rows of a chart one time instead of two times. Layers that use the same rows share one copy, and rows that are equal to the drawn rows are compared but not copied. In Node, the copy for five layers that share 100,000 rows takes 8 ms instead of 139 ms.

The experimental function `samePlot` is gone from `@ggts-sh/compose`. Give the drawn plot to `assemblePortableSpec` as `drawn`, and compare the result with `sameValue`.
