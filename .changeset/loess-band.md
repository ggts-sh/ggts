---
"@ggts-sh/core": patch
---

Loess lines with a confidence band compute faster: a group of 300 rows takes about 20% less time at the default span and about 30% less at a span of 0.3. `reconcileKeys` no longer sorts the valid keys.
