---
"@ggts-sh/core": patch
"@ggts-sh/react": patch
---

Legend hover, selections, and brushes are fast on curves that summarize many rows, such as density curves, fit lines, and violins. Each vertex searched the complete list of rows again. With four density curves over 16,000 rows, setting a selection takes about 4 ms in React instead of 0.7 s.

Migration: none.
