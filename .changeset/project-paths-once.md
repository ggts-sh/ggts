---
"@ggts-sh/core": patch
---

Lines and other paths are laid out faster with `coordTransform()` and `coordRadial()`: each vertex is projected once, not four times. A line chart with 20,000 rows in 200 series on a `log10` axis takes 8 ms instead of 15 ms in Node, and 100,000 rows take 13 ms instead of 40 ms.
