---
"@ggts-sh/core": patch
---

Draw a loess smooth with its confidence band 5 to 7 times faster for groups of 150 to 300 rows. The exact statistic for the degrees of freedom computed a symmetric product twice and out of memory order. A chart with 20 groups of 300 rows took 782 ms, and now takes 124 ms. The results are equal to the last bit.

Migration: none — internal performance improvement.
