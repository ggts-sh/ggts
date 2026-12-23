---
"@ggts-sh/spec": patch
---

Charts whose date texts repeat, such as many series over the same days, parse each date only once or a few times. Before, only the first 256 different dates were remembered. A line chart with 50 series over 1,826 days takes 43 ms instead of 90 ms in Node, and 29 ms instead of 59 ms in Bun.

Migration: none — the same values.
