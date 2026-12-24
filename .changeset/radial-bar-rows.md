---
"@ggts-sh/core": patch
---

A radial bar chart, histogram, `unique` column, or box plot now reports the source rows and values of the bar under the pointer. Before, each bar after the first could report the rows of another bar, so the tooltip, the selection, and the legend focus were wrong. The first hover on such a chart is also faster: about 0.08 s instead of 1 s for 20,000 bars.
