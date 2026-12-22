---
"@ggts-sh/core": patch
---

Make hover in `x` and `y` mode faster when a chart has marks without a value on that axis, such as reference lines, rectangles, and error bars. The search no longer lists these marks, because they can never match. The result of each query is the same.

Migration: none.
