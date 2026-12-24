---
"@ggts-sh/core": patch
---

A binned color or fill scale collects the distinct values of its column without a text for each value. A bar chart with a binned fill over 100,000 rows renders in 26 ms instead of 65 ms in Node, and in 20 ms instead of 45 ms in Bun.
