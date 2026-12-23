---
"@ggts-sh/core": patch
---

Draw correct lines with `geomQuantile` for groups of more than 150 rows when x is far from 0. With dates or timestamps, the line could have a completely wrong slope, and with years such as 2000 to 2010 it was visibly too steep. Other lines move by less than the eye can see: the fit now reaches the exact minimum, and was up to 0.4% above it.

Migration: none.
