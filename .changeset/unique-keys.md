---
"@ggts-sh/core": patch
---

Remove duplicate rows with `stat: "unique"` faster. Two different rows whose text contains a unit separator character are no longer treated as equal.
