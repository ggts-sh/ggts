---
"@ggts-sh/core": patch
---

Layers that read the same columns share more work: color values, bins of binned axes, legend filters, and groups. A chart with 3 layers of 100,000 rows and two binned axes takes 43 ms instead of 64 ms.
