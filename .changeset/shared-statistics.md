---
"@ggts-sh/core": patch
---

Layers that need the same statistic compute it one time in each render, for example a white line under a colored `GeomSmooth`, or error bars with mean points. Two loess layers with 10 groups of 300 rows take 119 ms instead of 267 ms.
