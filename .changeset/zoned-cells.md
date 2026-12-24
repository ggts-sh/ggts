---
"@ggts-sh/spec": patch
---

Charts with local times in a named `timezone` are drawn two to three times faster: a line with 10,000 rows takes 5 ms instead of 15 ms in Node. Lint of labels at the ends of bars writes the key of each facet value once: `validate` with lint takes half the time for 100,000 rows.
