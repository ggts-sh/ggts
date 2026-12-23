---
"@ggts-sh/core": patch
---

A brush over many marks is faster. Each move of the brush sorted all selected marks, and now reads them in an order that exists already. With 16,000 selected points, one rectangle query takes about 0.6 ms instead of 3 ms.

Migration: none — internal performance improvement.
