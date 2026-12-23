---
"@ggts-sh/core": minor
"@ggts-sh/react": minor
"@ggts-sh/svelte": minor
---

Resolve data keys and legend keys faster on data with many fields: only the necessary field of each row is read. `model.row(index, field)` now accepts a field name and gives a row with only that field.

Migration: none — additive.
