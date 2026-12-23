---
"@ggts-sh/core": patch
---

A legend hover no longer compares the keys of an entry with themselves. For an entry with 100,000 rows, each of these comparisons took about 16 ms.
