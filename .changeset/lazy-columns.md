---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
---

Render charts from rows with many fields faster. The pipeline now builds the column of a field at its first read, so fields that the chart does not use cost almost nothing, also in facets. `ColumnTable` has a new method `row(index, field?)`.

If you call `runPipeline` with your own rows and change them in place afterwards, `model.row()` can show the changed values. Data in columns already worked like this.

Migration: none — additive.
