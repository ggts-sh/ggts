---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
"@ggts-sh/svelte": patch
---

Resolve data keys and legend keys faster on data with many fields: only the necessary field of each row is read. `model.row(index, field)` now accepts a field name and gives a row with only that field.
