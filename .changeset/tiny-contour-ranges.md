---
"@ggts-sh/core": patch
---

Keep contour and 2-D density lines intact when x or y values span less than 0.000001. Segment endpoints now use range-relative precision for ranges below 0.0001 while preserving existing precision for larger ranges.

Migration: none.
