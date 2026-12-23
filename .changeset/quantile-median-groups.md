---
"@ggts-sh/core": patch
---

Quantile lines and rolling medians compute faster. Quantile lines for 1,000 groups of 100 rows take about 0.4 s instead of 1.3 s, and a median over a window of 10,000 rows takes about half the time. If two or more quantile lines fit a group equally well, which happens with rounded data, the chart can now show another one of them.

A quantile line whose slope is smaller than the smallest number no longer stops the page.
