---
"@ggts-sh/core": patch
---

A chart that maps a date column to `color` or `fill` finds the time of each mark by a walk along the column, not with a text key for each row. A scatter chart with 100,000 different timestamps as colors takes 56 to 80 ms instead of 69 to 107 ms in Node, and 54 to 59 ms instead of 91 to 103 ms in Bun.
