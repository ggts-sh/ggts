---
"@ggts-sh/spec": patch
---

Lint of a chart with dates on x is faster when the dates are not in order. The rule `sparse-temporal-prefix` now looks for a gap after the first date before it sorts the dates. In Bun, lint of 100,000 unsorted dates takes 37 ms instead of 54 ms.

Migration: none — the same advisories.
