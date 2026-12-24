---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

On a chart with a stepped color legend, the first hover finds the step of a mark from its own row. It no longer reads all rows. With 30,000 points, the first hover takes about half the time.

`createLegendMarkPreview` in `@ggts-sh/core/interaction` takes the render model as an optional fourth argument.
