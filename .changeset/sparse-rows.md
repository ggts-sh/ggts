---
"@ggts-sh/spec": patch
---

`validate()` and `lintSpec()` stay fast when inline rows have different fields. 4,000 rows with one own field each took 0.5 s, and 20,000 more than a minute. Now they take about 0.04 s, and data above the byte limit is reported without a table of all its cells. A field can also have a name such as `constructor` or `toString`; before, the check refused it.

Migration: none.
