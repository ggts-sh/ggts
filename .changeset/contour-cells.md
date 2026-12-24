---
"@ggts-sh/core": patch
---

`geom_contour` on scattered points no longer slows down with the square of the points: 5,000 points take 10 ms instead of 1 s in Node. The lines are the same.
