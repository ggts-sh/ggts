---
"@ggts-sh/core": patch
---

Make density curves and violins faster. A chart with 5 groups of 1,000 rows is about 4 times faster, and a chart with one group of 50,000 rows about 2 times. The density values are equal to the earlier ones within 1e-12 of the peak.
