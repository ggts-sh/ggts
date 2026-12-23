---
"@ggts-sh/core": patch
---

`geomQuantile` fits groups of 9 to 150 rows faster. With one timestamp for each second, groups of 150 rows fit more than 10 times faster. For dates and timestamps, the fit also reaches a slightly better line in some groups.

Migration: none.
