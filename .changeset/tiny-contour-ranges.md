---
"@ggts-sh/core": patch
---

Keep contour and 2-D density lines intact when x or y values span less than 0.000001. Segment endpoints now use range-relative precision without coarsening the existing tolerance for large ranges.

Migration: none.
