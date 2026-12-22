---
"@ggts-sh/core": patch
---

Keep the source rows of `count` and `summary` marks on a `log10` or `sqrt` x scale. Marks whose x value does not survive the transform round trip had no source rows in inspection, selection, and legend focus, and each one scanned its whole group on the first hover.

Migration: none — bug fix; no public API changes.
